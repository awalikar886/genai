const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');
const sharp = require('sharp');
const AdmZip = require('adm-zip');

const execFileAsync = promisify(execFile);

const {
  naturalSortFrames,
  validateImageBuffer,
  extractZipFramesSafely,
  processFrameSequence,
} = require('../services/imageProcessor');
const { checkFfmpegAvailable, extractFramesFromVideo } = require('../services/videoProcessor');
const { validateModelAsset } = require('../services/blenderRenderer');
const { MeshyProvider, getProvider, isAllowedAssetUrl } = require('../services/ai3dProvider');
const {
  LocalStorageProvider,
  createTempDir,
  cleanupTempDir,
  removeMediaDirectory,
} = require('../services/storage');
const { validateMediaQuality, publishMediaAtomically } = require('../services/mediaValidator');
const { ProductMedia, Product } = require('../models');

async function makeTestPng(r, g, b, labelOffset = 0, size = 240) {
  const svg = `<svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${size}" height="${size}" fill="rgb(${r},${g},${b})"/>
    <rect x="${20 + (labelOffset % 120)}" y="${30 + ((labelOffset * 7) % 100)}" width="60" height="60" fill="#f3ede3"/>
  </svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

test('LocalStorageProvider implements upload, download, exists, getPublicUrl, getSignedUrl, delete', async () => {
  const storage = new LocalStorageProvider();
  const key = `media/unit_storage/test_${Date.now()}.txt`;
  const payload = Buffer.from('archive-360-payload');

  const up = await storage.upload(key, payload, 'text/plain');
  assert.equal(up.objectKey, key);
  assert.equal(await storage.exists(key), true);

  const dl = await storage.download(key);
  assert.equal(dl.toString('utf8'), 'archive-360-payload');

  const pubUrl = storage.getPublicUrl(key);
  assert.ok(pubUrl.startsWith('/uploads/'));

  const signed = await storage.getSignedUrl(key, 600);
  assert.ok(signed.includes('exp=') && signed.includes('sig='));

  await storage.delete(key);
  assert.equal(await storage.exists(key), false);
});

test('naturalSortFrames orders numeric filenames sequentially', () => {
  const sorted = naturalSortFrames([
    { filename: 'frame_10.jpg' },
    { filename: 'frame_2.jpg' },
    { filename: 'frame_1.jpg' },
    { filename: 'frame_36.jpg' },
  ]);
  assert.deepEqual(
    sorted.map(x => x.filename),
    ['frame_1.jpg', 'frame_2.jpg', 'frame_10.jpg', 'frame_36.jpg']
  );
});

test('validateImageBuffer rejects corrupted files and accepts valid PNG', async () => {
  const valid = await makeTestPng(120, 84, 59, 10);
  const meta = await validateImageBuffer(valid, 'ok.png');
  assert.equal(meta.width, 240);

  await assert.rejects(() => validateImageBuffer(Buffer.from('not-an-image-at-all-1234567890'), 'bad.jpg'));
});

test('extractZipFramesSafely extracts sorted frames and blocks path traversal', async () => {
  const f1 = await makeTestPng(20, 20, 20, 0);
  const f2 = await makeTestPng(80, 60, 40, 40);

  const validZip = new AdmZip();
  validZip.addFile('spin_10.png', f2);
  validZip.addFile('spin_2.png', f1);
  const extracted = extractZipFramesSafely(validZip.toBuffer());
  assert.equal(extracted.length, 2);
  assert.equal(extracted[0].filename, 'spin_2.png');

  const evilZip = new AdmZip();
  evilZip.addFile('evil.png', f1);
  evilZip.getEntries()[0].entryName = '../../evil.png';
  assert.throws(() => extractZipFramesSafely(evilZip.toBuffer()), /Unsafe path/);
});

test('processFrameSequence processes 12-frame sequence, stores objectKeys, and detects duplicates', async () => {
  const frames = [];
  const dupImg = await makeTestPng(40, 40, 40, 5);
  for (let i = 0; i < 12; i++) {
    frames.push({
      filename: `frame_${i + 1}.png`,
      buffer: i <= 1 ? dupImg : await makeTestPng(30 + i * 15, 50, 90, i * 19),
    });
  }

  const prodId = 'test_prod_unit';
  const mediaId = `test_media_${Date.now()}`;
  const res = await processFrameSequence({
    productId: prodId,
    mediaId,
    files: frames,
    config: { width: 400, height: 400, quality: 80, background: '#080808' },
  });

  assert.equal(res.frames.length, 12);
  assert.ok(res.frames[0].objectKey.endsWith('.webp'));
  assert.ok(res.frames[0].thumbKey.endsWith('.webp'));
  assert.ok(res.duplicateCount >= 1);
  await removeMediaDirectory(prodId, mediaId);
});

test('FFmpeg turntable video extraction supports rotation segment trimming', async t => {
  const ff = await checkFfmpegAvailable();
  if (!ff.available) {
    t.skip('FFmpeg binary not installed on test host');
    return;
  }

  const tmp = createTempDir('test_vid');
  const mp4Path = path.join(tmp, 'turntable.mp4');
  try {
    await execFileAsync(ff.ffmpeg, [
      '-y',
      '-f',
      'lavfi',
      '-i',
      'testsrc=duration=3:size=320x320:rate=12',
      '-pix_fmt',
      'yuv420p',
      mp4Path,
    ]);
    const buf = await fs.promises.readFile(mp4Path);
    const { frames, videoMeta } = await extractFramesFromVideo(buf, 12, { startSec: 0.5, endSec: 2.5 });
    assert.ok(frames.length >= 10 && frames.length <= 12, `Expected ~12 frames, got ${frames.length}`);
    assert.equal(videoMeta.segmentStartSec, 0.5);
    assert.equal(videoMeta.segmentEndSec, 2.5);
  } finally {
    await cleanupTempDir(tmp);
  }
});

test('MeshyProvider supports both image-to-3d and multi-image-to-3d endpoints', async () => {
  const prevKey = process.env.MESHY_API_KEY;
  const prevFetch = global.fetch;
  process.env.MESHY_API_KEY = 'msy_test_unit_key_123456';

  const calls = [];
  global.fetch = async (url, init = {}) => {
    calls.push({ url, method: init.method || 'GET', body: init.body ? JSON.parse(init.body) : null });
    if (String(url) === 'https://api.meshy.ai/openapi/v1/image-to-3d' && init.method === 'POST') {
      return new Response(JSON.stringify({ result: 'task_single_1' }), { status: 200 });
    }
    if (String(url).includes('/openapi/v1/image-to-3d/task_single_1')) {
      return new Response(JSON.stringify({ id: 'task_single_1', status: 'SUCCEEDED', progress: 100, model_urls: { glb: 'https://assets.meshy.ai/models/single.glb' } }), { status: 200 });
    }
    if (String(url) === 'https://api.meshy.ai/openapi/v1/multi-image-to-3d' && init.method === 'POST') {
      return new Response(JSON.stringify({ result: 'task_abc_123' }), { status: 200 });
    }
    if (String(url).includes('/multi-image-to-3d/task_abc_123') && init.method !== 'DELETE') {
      return new Response(
        JSON.stringify({
          id: 'task_abc_123',
          status: 'SUCCEEDED',
          progress: 100,
          model_urls: { glb: 'https://assets.meshy.ai/models/mock.glb' },
          credit_cost: 15,
        }),
        { status: 200 }
      );
    }
    if (String(url) === 'https://assets.meshy.ai/models/mock.glb') {
      return new Response(Buffer.from('glTF_mock_binary_model_payload_12345'), { status: 200 });
    }
    if (init.method === 'DELETE') {
      return new Response('{}', { status: 200 });
    }
    return new Response('{}', { status: 404 });
  };

  try {
    const provider = new MeshyProvider();
    const img = await makeTestPng(50, 80, 110, 12);

    // 1. Single-image calls https://api.meshy.ai/openapi/v1/image-to-3d
    const singleTask = await provider.generateFromImages([{ viewAngle: 'primary', mimeType: 'image/png', buffer: img }]);
    assert.equal(singleTask.endpoint, 'https://api.meshy.ai/openapi/v1/image-to-3d');
    assert.equal(singleTask.mode, 'ai_single');
    const singleStatus = await provider.getTaskStatus(singleTask.providerTaskId, singleTask.mode);
    assert.equal(singleStatus.status, 'SUCCEEDED');

    // 2. Multi-image calls https://api.meshy.ai/openapi/v1/multi-image-to-3d
    const task = await provider.generateFromImages([
      { viewAngle: 'front', mimeType: 'image/png', buffer: img },
      { viewAngle: 'back', mimeType: 'image/png', buffer: img },
    ]);
    assert.equal(task.providerTaskId, 'task_abc_123');
    assert.equal(task.mode, 'ai_multiview');

    const status = await provider.getTaskStatus('task_abc_123', 'ai_multiview');
    assert.equal(status.status, 'SUCCEEDED');
    assert.equal(status.costMetadata.creditCost, 15);

    const glb = await provider.downloadModel(status.modelUrl);
    assert.equal(glb.slice(0, 4).toString('ascii'), 'glTF');

    const cancelled = await provider.cancelTask('task_abc_123', 'ai_multiview');
    assert.equal(cancelled.ok, true);
    assert.ok(calls.length >= 4);
  } finally {
    global.fetch = prevFetch;
    if (prevKey === undefined) delete process.env.MESHY_API_KEY;
    else process.env.MESHY_API_KEY = prevKey;
  }
});

test('3D model validation and AI provider SSRF protections work properly', () => {
  assert.throws(() => validateModelAsset(Buffer.from('bad_glb_header_123456'), 'chair.glb'), /Invalid GLB/);
  assert.equal(isAllowedAssetUrl('https://assets.meshy.ai/models/sample.glb'), true);
  assert.equal(isAllowedAssetUrl('http://127.0.0.1/secret.glb'), false);
  assert.equal(isAllowedAssetUrl('https://evil.example.com/model.glb'), false);
  assert.equal(getProvider('meshy').name, 'meshy');
});

test('End-to-end HTTP Media Studio API, quality validation, versioning, and atomic publishing', async () => {
  const { app, connect } = require('../server');
  await connect();
  const server = app.listen(0);
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}/api`;

  try {
    const loginRes = await fetch(`${base}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'admin@shop.com', password: 'admin123' }),
    });
    const loginData = await loginRes.json();
    assert.ok(loginData.token, 'Admin login failed');
    const token = loginData.token;

    const prods = await (await fetch(`${base}/products`)).json();
    assert.ok(prods.length > 0);
    const prodId = prods[0]._id;

    // Upload v1 12-frame sequence
    const fd1 = new FormData();
    fd1.append('productId', prodId);
    fd1.append('variantId', 'Obsidian');
    fd1.append('desiredFrames', '12');
    fd1.append('width', '400');
    fd1.append('height', '400');
    for (let i = 0; i < 12; i++) {
      const png = await makeTestPng(20 + i * 18, 50, 80, i * 23);
      fd1.append('frames', new Blob([png], { type: 'image/png' }), `frame_${i + 1}.png`);
    }

    const up1 = await (
      await fetch(`${base}/product-media/upload`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}` },
        body: fd1,
      })
    ).json();
    const mediaId1 = up1.media._id;

    for (let i = 0; i < 30; i++) {
      const j = await (await fetch(`${base}/product-media/jobs/${up1.job.jobId}`, { headers: { authorization: `Bearer ${token}` } })).json();
      if (j.status === 'completed' || j.status === 'failed') break;
      await new Promise(r => setTimeout(r, 250));
    }

    // Quality validation passes on v1 and publishes atomically
    const doc1 = await ProductMedia.findById(mediaId1);
    const qc1 = await validateMediaQuality(doc1, { expectedFrames: 12 });
    assert.equal(qc1.valid, true);
    await publishMediaAtomically(doc1, null, 'Published v1');

    // Failing validation on incomplete v2 must preserve v1 as ready/published
    const badDoc = await ProductMedia.create({
      productId: prodId,
      variantId: 'Obsidian',
      version: 2,
      mediaType: '360_spin',
      sourceType: 'ai_multiview',
      status: 'processing',
      frames: doc1.frames.slice(0, 4), // incomplete compared to expected 36
    });
    const badQc = await validateMediaQuality(badDoc, { expectedFrames: 36 });
    assert.equal(badQc.valid, false);
    assert.ok(badQc.issues[0].includes('Incomplete frame sequence'));

    const stillPublished = await ProductMedia.findById(mediaId1);
    assert.equal(stillPublished.status, 'ready');
    await ProductMedia.findByIdAndDelete(badDoc._id);

    // Public storefront endpoint returns published v1
    const pubMedia = await (await fetch(`${base}/products/${prodId}/media`)).json();
    assert.ok(pubMedia.media.some(m => m._id === mediaId1 && m.frames.length === 12));

    // Delete guard on published media returns 409; force=true deletes cleanly
    const delBlocked = await fetch(`${base}/product-media/${mediaId1}`, {
      method: 'DELETE',
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(delBlocked.status, 409);

    const delOk = await fetch(`${base}/product-media/${mediaId1}?force=true`, {
      method: 'DELETE',
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(delOk.status, 200);
  } finally {
    server.close();
  }
});
