const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');

const execFileAsync = promisify(execFile);

async function waitForLauncherCompletion(outDir, timeoutMs) {
  const metaPath = path.join(outDir, 'meta.json');
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (fs.existsSync(metaPath)) {
      try {
        return JSON.parse(await fs.promises.readFile(metaPath, 'utf8'));
      } catch {}
    }
    await new Promise(r => setTimeout(r, 500));
  }
  throw new Error('Blender launcher worker timed out waiting for meta.json output');
}

/**
 * Isolated background worker process invoked via child_process.fork() so heavy
 * Blender rendering jobs run out-of-process with explicit timeouts and memory limits.
 */
process.on('message', async msg => {
  try {
    const {
      blenderBin,
      renderScript,
      modelPath,
      outDir,
      desiredFrames,
      width,
      height,
      direction,
      background,
      preset,
      timeoutMs = 240000,
    } = msg;

    const isLauncher = path.basename(blenderBin || '').toLowerCase() === 'blender-launcher.exe';

    const { stdout } = await execFileAsync(
      blenderBin,
      [
        '--background',
        '--python',
        renderScript,
        '--',
        '--input',
        modelPath,
        '--output',
        outDir,
        '--frames',
        String(desiredFrames),
        '--width',
        String(width),
        '--height',
        String(height),
        '--direction',
        direction,
        '--background',
        background,
        '--preset',
        preset || 'other',
      ],
      { timeout: timeoutMs, maxBuffer: 10 * 1024 * 1024 }
    );

    let boundingBox = null;
    if (isLauncher) {
      boundingBox = await waitForLauncherCompletion(outDir, timeoutMs);
    } else {
      const metaLine = stdout.split(/\r?\n/).find(l => l.startsWith('BLENDER_META:'));
      if (metaLine) {
        try {
          boundingBox = JSON.parse(metaLine.slice('BLENDER_META:'.length));
        } catch {}
      } else if (fs.existsSync(path.join(outDir, 'meta.json'))) {
        try {
          boundingBox = JSON.parse(await fs.promises.readFile(path.join(outDir, 'meta.json'), 'utf8'));
        } catch {}
      }
    }

    const names = (await fs.promises.readdir(outDir)).filter(n => n.endsWith('.png'));
    if (!names.length) {
      throw new Error('Blender completed without outputting frame images');
    }

    process.send({ ok: true, names, boundingBox });
  } catch (err) {
    process.send({ ok: false, error: err.message || 'Blender worker failed' });
  }
});
