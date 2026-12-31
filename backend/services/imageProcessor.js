const path = require('path');
const getSharp = () => require('sharp');
const AdmZip = require('adm-zip');
const { getStorageProvider, sanitizeSegment } = require('./storage');

const ALLOWED_IMAGE_FORMATS = new Set(['jpeg', 'png', 'webp', 'avif', 'tiff']);
const ALLOWED_IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const MAX_FRAME_COUNT = 120;
const MIN_DIMENSION = 120;
const MAX_DIMENSION = 8000;
const MAX_ZIP_ENTRIES = 180;
const MAX_ZIP_UNCOMPRESSED_BYTES = 250 * 1024 * 1024;
const MAX_COMPRESSION_RATIO = 100;

function naturalSortFrames(items) {
  return [...items].sort((a, b) =>
    String(a.filename || a).localeCompare(String(b.filename || b), undefined, {
      numeric: true,
      sensitivity: 'base',
    })
  );
}

async function validateImageBuffer(buffer, filename = 'frame') {
  if (!Buffer.isBuffer(buffer) || buffer.length < 32) {
    throw new Error(`Invalid or empty image file: ${filename}`);
  }
  let meta;
  try {
    meta = await getSharp()(buffer, { failOn: 'error' }).metadata();
  } catch {
    throw new Error(`Corrupt or unsupported image data in "${filename}"`);
  }
  if (!meta.format || !ALLOWED_IMAGE_FORMATS.has(meta.format)) {
    throw new Error(`Unsupported image format "${meta.format || 'unknown'}" in "${filename}"`);
  }
  if (!meta.width || !meta.height || meta.width < MIN_DIMENSION || meta.height < MIN_DIMENSION) {
    throw new Error(
      `Image "${filename}" (${meta.width || 0}x${meta.height || 0}) is below minimum ${MIN_DIMENSION}x${MIN_DIMENSION}px`
    );
  }
  if (meta.width > MAX_DIMENSION || meta.height > MAX_DIMENSION) {
    throw new Error(
      `Image "${filename}" (${meta.width}x${meta.height}) exceeds maximum ${MAX_DIMENSION}x${MAX_DIMENSION}px`
    );
  }
  return meta;
}

function extractZipFramesSafely(zipBuffer) {
  let zip;
  try {
    zip = new AdmZip(zipBuffer);
  } catch {
    throw new Error('Invalid or corrupted ZIP archive');
  }

  const entries = zip.getEntries();
  if (entries.length > MAX_ZIP_ENTRIES) {
    throw new Error(`ZIP archive exceeds maximum allowed entry count (${MAX_ZIP_ENTRIES})`);
  }

  let totalUncompressed = 0;
  const extracted = [];

  for (const entry of entries) {
    const rawName = entry.entryName || '';
    if (entry.isDirectory) continue;

    const normalized = rawName.replace(/\\/g, '/');
    if (
      normalized.startsWith('/') ||
      normalized.includes('..') ||
      normalized.includes('\0') ||
      /^[a-zA-Z]:/.test(normalized)
    ) {
      throw new Error(`Unsafe path in ZIP archive: ${rawName}`);
    }

    const base = path.posix.basename(normalized);
    if (normalized.includes('__MACOSX') || base.startsWith('.')) continue;

    const ext = path.extname(base).toLowerCase();
    if (!ALLOWED_IMAGE_EXTS.has(ext)) continue;

    const declaredSize = entry.header?.size || 0;
    const compressedSize = Math.max(1, entry.header?.compressedSize || 1);
    if (declaredSize > 30 * 1024 * 1024) {
      throw new Error(`ZIP entry "${base}" exceeds 30MB limit`);
    }
    if (declaredSize / compressedSize > MAX_COMPRESSION_RATIO && declaredSize > 1024 * 1024) {
      throw new Error(`Suspicious compression ratio detected in ZIP entry "${base}"`);
    }

    const data = entry.getData();
    totalUncompressed += data.length;
    if (totalUncompressed > MAX_ZIP_UNCOMPRESSED_BYTES) {
      throw new Error('ZIP uncompressed size exceeds 250MB safety limit');
    }

    extracted.push({ filename: base, buffer: data });
  }

  if (!extracted.length) {
    throw new Error('ZIP archive contained no valid JPG, PNG, or WebP frame images');
  }
  if (extracted.length > MAX_FRAME_COUNT) {
    throw new Error(`Extracted frame count (${extracted.length}) exceeds maximum (${MAX_FRAME_COUNT})`);
  }

  return naturalSortFrames(extracted);
}

async function computePerceptualHash(buffer) {
  const { data } = await getSharp()(buffer)
    .greyscale()
    .resize(9, 8, { fit: 'fill' })
    .raw()
    .toBuffer({ resolveWithObject: true });

  let bits = '';
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const left = data[y * 9 + x];
      const right = data[y * 9 + x + 1];
      bits += left > right ? '1' : '0';
    }
  }
  return bits;
}

function hammingDistance(a, b) {
  if (!a || !b || a.length !== b.length) return 64;
  let dist = 0;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) dist++;
  }
  return dist;
}

function parseBackgroundOption(bg) {
  if (!bg || bg === 'transparent') return { r: 0, g: 0, b: 0, alpha: 0 };
  const hex = String(bg).trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(hex)) {
    return {
      r: parseInt(hex.slice(0, 2), 16),
      g: parseInt(hex.slice(2, 4), 16),
      b: parseInt(hex.slice(4, 6), 16),
      alpha: 1,
    };
  }
  return { r: 8, g: 8, b: 8, alpha: 1 };
}

async function processFrameSequence({
  productId,
  mediaId,
  files,
  config = {},
  onProgress,
}) {
  if (!Array.isArray(files) || !files.length) {
    throw new Error('At least one frame image is required');
  }
  if (files.length > MAX_FRAME_COUNT) {
    throw new Error(`Frame count (${files.length}) exceeds maximum (${MAX_FRAME_COUNT})`);
  }

  const storage = getStorageProvider();
  const width = Math.min(2400, Math.max(300, Number(config.width) || 1200));
  const height = Math.min(2400, Math.max(300, Number(config.height) || 1200));
  const quality = Math.min(98, Math.max(50, Number(config.quality) || 86));
  const bg = parseBackgroundOption(config.background || 'transparent');
  const shouldFlatten = config.background && config.background !== 'transparent';

  const baseRel = `media/${sanitizeSegment(productId)}/${sanitizeSegment(mediaId)}`;
  const processedFrames = [];
  const seenHashes = [];
  let duplicateCount = 0;

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const meta = await validateImageBuffer(file.buffer, file.filename);

    const hash = await computePerceptualHash(file.buffer);
    let duplicateOf = null;
    for (const prev of seenHashes) {
      if (hammingDistance(hash, prev.hash) <= 2) {
        duplicateOf = prev.index;
        duplicateCount++;
        break;
      }
    }
    seenHashes.push({ index: i, hash });

    const pad = String(i + 1).padStart(4, '0');
    const origExt = meta.format === 'jpeg' ? 'jpg' : meta.format;

    const origRes = await storage.upload(
      `${baseRel}/orig/frame_${pad}.${origExt}`,
      file.buffer,
      `image/${meta.format}`
    );

    const makeResized = (w, h) => {
      let pipeline = getSharp()(file.buffer).rotate().resize(w, h, {
        fit: 'contain',
        background: bg,
      });
      if (shouldFlatten) {
        pipeline = pipeline.flatten({ background: bg });
      }
      return pipeline;
    };

    const webpBuf = await makeResized(width, height).webp({ quality }).toBuffer();
    const webpRes = await storage.upload(`${baseRel}/webp/frame_${pad}.webp`, webpBuf, 'image/webp');

    let avifRes = null;
    try {
      const avifBuf = await makeResized(width, height).avif({ quality: Math.max(45, quality - 12) }).toBuffer();
      avifRes = await storage.upload(`${baseRel}/avif/frame_${pad}.avif`, avifBuf, 'image/avif');
    } catch {
      avifRes = null;
    }

    const medW = Math.min(720, width);
    const medH = Math.min(720, height);
    const medBuf = await makeResized(medW, medH).webp({ quality: Math.max(60, quality - 6) }).toBuffer();
    const medRes = await storage.upload(`${baseRel}/med/frame_${pad}.webp`, medBuf, 'image/webp');

    const thumbBuf = await makeResized(240, 240).webp({ quality: 76 }).toBuffer();
    const thumbRes = await storage.upload(`${baseRel}/thumb/frame_${pad}.webp`, thumbBuf, 'image/webp');

    processedFrames.push({
      index: i,
      objectKey: webpRes.objectKey,
      originalKey: origRes.objectKey,
      avifKey: avifRes?.objectKey || null,
      mediumKey: medRes.objectKey,
      thumbKey: thumbRes.objectKey,
      originalUrl: origRes.url,
      url: webpRes.url,
      avifUrl: avifRes?.url || null,
      mediumUrl: medRes.url,
      thumbUrl: thumbRes.url,
      width,
      height,
      hash,
      duplicateOf,
    });

    if (typeof onProgress === 'function') {
      await onProgress(Math.round(((i + 1) / files.length) * 100));
    }
  }

  return {
    frames: processedFrames,
    thumbnail: processedFrames[0]?.thumbUrl || processedFrames[0]?.url || '',
    thumbnailKey: processedFrames[0]?.thumbKey || processedFrames[0]?.objectKey || '',
    duplicateCount,
  };
}

module.exports = {
  ALLOWED_IMAGE_EXTS,
  MAX_FRAME_COUNT,
  naturalSortFrames,
  validateImageBuffer,
  extractZipFramesSafely,
  processFrameSequence,
};
