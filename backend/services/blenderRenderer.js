const fs = require('fs');
const path = require('path');
const { execFile, fork } = require('child_process');
const { promisify } = require('util');
const { createTempDir, cleanupTempDir } = require('./storage');
const { naturalSortFrames } = require('./imageProcessor');

const execFileAsync = promisify(execFile);

const ALLOWED_MODEL_EXTS = new Set(['.glb', '.gltf', '.obj', '.fbx']);
const RENDER_SCRIPT = path.resolve(__dirname, '..', 'scripts', 'render_360.py');
const WORKER_SCRIPT = path.resolve(__dirname, '..', 'workers', 'blenderWorker.js');

const CATEGORY_TO_PRESET = {
  clothing: 'clothing',
  apparel: 'clothing',
  streetwear: 'clothing',
  outerwear: 'clothing',
  shoes: 'shoes',
  footwear: 'shoes',
  sneakers: 'shoes',
  watches: 'accessories',
  accessories: 'accessories',
  jewelry: 'accessories',
  bags: 'accessories',
  phones: 'electronics',
  laptops: 'electronics',
  headphones: 'electronics',
  electronics: 'electronics',
  furniture: 'furniture',
};

function mapCategoryToPreset(category = '') {
  const key = String(category || '').trim().toLowerCase();
  return CATEGORY_TO_PRESET[key] || 'other';
}

function pathExistsSync(p) {
  if (!p) return false;
  try {
    if (fs.existsSync(p)) return true;
    fs.lstatSync(p);
    return true;
  } catch {
    return false;
  }
}

function resolveBlenderBinary() {
  if (process.env.BLENDER_PATH && pathExistsSync(process.env.BLENDER_PATH)) {
    return process.env.BLENDER_PATH;
  }
  if (process.platform === 'win32' && process.env.LOCALAPPDATA) {
    const winAppsLauncher = path.join(
      process.env.LOCALAPPDATA,
      'Microsoft',
      'WindowsApps',
      'blender-launcher.exe'
    );
    if (pathExistsSync(winAppsLauncher)) {
      return winAppsLauncher;
    }
  }
  return 'blender';
}

async function checkBlenderAvailable() {
  const bin = resolveBlenderBinary();
  if (path.basename(bin).toLowerCase() === 'blender-launcher.exe' && pathExistsSync(bin)) {
    return { available: true, mode: 'local', binary: bin };
  }
  try {
    await execFileAsync(bin, ['--version'], { timeout: 4000 });
    return { available: true, mode: 'local', binary: bin };
  } catch {
    if (process.env.BLENDER_RENDER_WEBHOOK) {
      return { available: true, mode: 'webhook', binary: null };
    }
    return { available: false, mode: 'none', binary: null };
  }
}

function validateModelAsset(buffer, filename) {
  const ext = path.extname(filename || '').toLowerCase();
  if (!ALLOWED_MODEL_EXTS.has(ext)) {
    throw new Error(`Unsupported 3D model format "${ext}". Allowed: GLB, GLTF, OBJ, FBX`);
  }
  if (!Buffer.isBuffer(buffer) || buffer.length < 16) {
    throw new Error('3D model file is empty or corrupted');
  }
  if (ext === '.glb') {
    const magic = buffer.slice(0, 4).toString('ascii');
    if (magic !== 'glTF') {
      throw new Error('Invalid GLB file header (missing glTF binary signature)');
    }
  } else if (ext === '.gltf') {
    try {
      const parsed = JSON.parse(buffer.toString('utf8'));
      if (!parsed.asset) throw new Error('Missing glTF asset header');
    } catch {
      throw new Error('Invalid GLTF JSON structure');
    }
  }
  return { format: ext.slice(1) };
}

function runIsolatedBlenderWorker(payload) {
  return new Promise((resolve, reject) => {
    const child = fork(WORKER_SCRIPT, [], {
      execArgv: ['--max-old-space-size=512'],
    });
    const timer = setTimeout(() => {
      child.kill('SIGTERM');
      reject(new Error('Blender rendering worker exceeded timeout limit'));
    }, (payload.timeoutMs || 240000) + 5000);

    child.on('message', msg => {
      clearTimeout(timer);
      child.kill();
      if (msg.ok) resolve(msg);
      else reject(new Error(msg.error || 'Blender worker failed'));
    });

    child.on('error', err => {
      clearTimeout(timer);
      reject(err);
    });

    child.on('exit', code => {
      clearTimeout(timer);
      if (code && code !== 0) {
        reject(new Error(`Blender worker exited unexpectedly with code ${code}`));
      }
    });

    child.send(payload);
  });
}

async function renderModelTo360Frames(modelBuffer, filename, config = {}, category = '') {
  const { format } = validateModelAsset(modelBuffer, filename);
  const check = await checkBlenderAvailable();

  if (!check.available) {
    throw new Error(
      'Blender is not installed on this server and BLENDER_RENDER_WEBHOOK is not configured. Install Blender 3.6+/4.x (and set BLENDER_PATH) or configure a remote Blender worker.'
    );
  }

  const desiredFrames = Math.min(72, Math.max(8, Number(config.desiredFrames) || 36));
  const width = Math.min(2048, Math.max(400, Number(config.width) || 1200));
  const height = Math.min(2048, Math.max(400, Number(config.height) || 1200));
  const direction = config.rotationDirection === 'ccw' ? 'ccw' : 'cw';
  const background = config.background || 'transparent';
  const preset = config.renderPreset || mapCategoryToPreset(category);

  if (check.mode === 'webhook') {
    const form = new FormData();
    form.append('model', new Blob([modelBuffer]), filename || `model.${format}`);
    form.append('frames', String(desiredFrames));
    form.append('width', String(width));
    form.append('height', String(height));
    form.append('direction', direction);
    form.append('background', background);
    form.append('preset', preset);

    const headers = {};
    if (process.env.BLENDER_WEBHOOK_SECRET) {
      headers['x-render-secret'] = process.env.BLENDER_WEBHOOK_SECRET;
    }

    const resp = await fetch(process.env.BLENDER_RENDER_WEBHOOK, {
      method: 'POST',
      headers,
      body: form,
    });
    if (!resp.ok) {
      throw new Error(`Remote Blender worker returned HTTP ${resp.status}`);
    }
    const payload = await resp.json();
    if (!Array.isArray(payload.frames) || !payload.frames.length) {
      throw new Error('Remote Blender worker returned no frames');
    }
    return {
      frames: payload.frames.map((b64, i) => ({
        filename: `frame_${String(i + 1).padStart(4, '0')}.png`,
        buffer: Buffer.from(b64, 'base64'),
      })),
      boundingBox: payload.boundingBox || null,
    };
  }

  const workDir = createTempDir('blender');
  const modelPath = path.join(workDir, `input.${format}`);
  const outDir = path.join(workDir, 'frames');
  fs.mkdirSync(outDir, { recursive: true });

  try {
    await fs.promises.writeFile(modelPath, modelBuffer);
    const result = await runIsolatedBlenderWorker({
      blenderBin: check.binary,
      renderScript: RENDER_SCRIPT,
      modelPath,
      outDir,
      desiredFrames,
      width,
      height,
      direction,
      background,
      preset,
      timeoutMs: Number(process.env.BLENDER_TIMEOUT_MS) || 240000,
    });

    const sorted = naturalSortFrames(result.names);
    const frames = [];
    for (const n of sorted) {
      frames.push({
        filename: n,
        buffer: await fs.promises.readFile(path.join(outDir, n)),
      });
    }

    return { frames, boundingBox: result.boundingBox };
  } finally {
    await cleanupTempDir(workDir);
  }
}

module.exports = {
  ALLOWED_MODEL_EXTS,
  CATEGORY_TO_PRESET,
  mapCategoryToPreset,
  checkBlenderAvailable,
  validateModelAsset,
  renderModelTo360Frames,
};
