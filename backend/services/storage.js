const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

const UPLOADS_ROOT = process.env.VERCEL
  ? path.join(os.tmpdir(), 'the-hox-uploads')
  : path.resolve(__dirname, '..', 'uploads');
const MEDIA_ROOT = path.join(UPLOADS_ROOT, 'media');
const TEMP_ROOT = path.join(UPLOADS_ROOT, 'tmp');

for (const dir of [UPLOADS_ROOT, MEDIA_ROOT, TEMP_ROOT]) {
  fs.mkdirSync(dir, { recursive: true });
}

function sanitizeSegment(seg) {
  return String(seg || '')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/\.{2,}/g, '_');
}

function normalizeKey(key) {
  const clean = String(key || '')
    .replace(/\\/g, '/')
    .replace(/^\/+/, '');
  if (!clean || clean.includes('..') || clean.includes('\0') || /^[a-zA-Z]:/.test(clean)) {
    throw new Error(`Unsafe storage object key: ${key}`);
  }
  return clean;
}

function resolveSafePath(objectKey) {
  const clean = normalizeKey(objectKey);
  const full = path.resolve(UPLOADS_ROOT, clean);
  if (!full.startsWith(UPLOADS_ROOT + path.sep) && full !== UPLOADS_ROOT) {
    throw new Error('Unsafe storage path detected');
  }
  return full;
}

/**
 * Provider-independent StorageProvider base interface.
 */
class StorageProvider {
  async upload(objectKey, buffer, contentType, options = {}) {
    throw new Error('upload() not implemented');
  }
  async download(objectKey) {
    throw new Error('download() not implemented');
  }
  async delete(objectKey) {
    throw new Error('delete() not implemented');
  }
  async exists(objectKey) {
    throw new Error('exists() not implemented');
  }
  getPublicUrl(objectKey) {
    throw new Error('getPublicUrl() not implemented');
  }
  async getSignedUrl(objectKey, expiresInSeconds = 3600) {
    throw new Error('getSignedUrl() not implemented');
  }
}

class LocalStorageProvider extends StorageProvider {
  constructor() {
    super();
    this.name = 'local';
  }

  async upload(objectKey, buffer, contentType = 'application/octet-stream', options = {}) {
    const key = normalizeKey(objectKey);
    const dest = resolveSafePath(key);
    await fs.promises.mkdir(path.dirname(dest), { recursive: true });
    await fs.promises.writeFile(dest, buffer);
    return {
      objectKey: key,
      url: this.getPublicUrl(key),
      contentType,
      size: buffer.length,
    };
  }

  async download(objectKey) {
    const dest = resolveSafePath(objectKey);
    return fs.promises.readFile(dest);
  }

  async delete(objectKey) {
    const dest = resolveSafePath(objectKey);
    await fs.promises.rm(dest, { recursive: true, force: true }).catch(() => {});
  }

  async exists(objectKey) {
    try {
      const dest = resolveSafePath(objectKey);
      const st = await fs.promises.stat(dest);
      return st.isFile() && st.size > 0;
    } catch {
      return false;
    }
  }

  getPublicUrl(objectKey) {
    const key = normalizeKey(objectKey);
    return `/uploads/${key}`;
  }

  async getSignedUrl(objectKey, expiresInSeconds = 3600) {
    const key = normalizeKey(objectKey);
    const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
    const secret = process.env.JWT_SECRET || 'dev_secret';
    const sig = crypto.createHmac('sha256', secret).update(`${key}:${exp}`).digest('hex').slice(0, 24);
    return `/uploads/${key}?exp=${exp}&sig=${sig}`;
  }
}

class R2StorageProvider extends StorageProvider {
  constructor() {
    super();
    this.name = 'r2';
    this._client = null;
  }

  _getClient() {
    if (this._client) return this._client;
    const { S3Client } = require('@aws-sdk/client-s3');
    const endpoint =
      process.env.R2_ENDPOINT ||
      process.env.S3_ENDPOINT ||
      (process.env.R2_ACCOUNT_ID ? `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com` : '');

    if (!endpoint || !(process.env.R2_BUCKET || process.env.S3_BUCKET)) {
      throw new Error('Cloudflare R2 configured without R2_BUCKET / R2_ENDPOINT');
    }

    this._client = new S3Client({
      region: process.env.R2_REGION || process.env.S3_REGION || 'auto',
      endpoint,
      credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID || process.env.S3_ACCESS_KEY_ID || '',
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY || process.env.S3_SECRET_ACCESS_KEY || '',
      },
    });
    return this._client;
  }

  _bucket() {
    return process.env.R2_BUCKET || process.env.S3_BUCKET;
  }

  async upload(objectKey, buffer, contentType = 'application/octet-stream', options = {}) {
    const key = normalizeKey(objectKey);
    const client = this._getClient();
    const bucket = this._bucket();
    const cacheControl = options.cacheControl || 'public, max-age=31536000, immutable';

    // Use multipart upload automatically for assets > 5MB
    if (buffer.length > 5 * 1024 * 1024) {
      const {
        CreateMultipartUploadCommand,
        UploadPartCommand,
        CompleteMultipartUploadCommand,
        AbortMultipartUploadCommand,
      } = require('@aws-sdk/client-s3');

      const init = await client.send(
        new CreateMultipartUploadCommand({
          Bucket: bucket,
          Key: key,
          ContentType: contentType,
          CacheControl: cacheControl,
        })
      );

      const partSize = 5 * 1024 * 1024;
      const parts = [];
      try {
        for (let offset = 0, partNum = 1; offset < buffer.length; offset += partSize, partNum++) {
          const chunk = buffer.slice(offset, offset + partSize);
          const up = await client.send(
            new UploadPartCommand({
              Bucket: bucket,
              Key: key,
              UploadId: init.UploadId,
              PartNumber: partNum,
              Body: chunk,
            })
          );
          parts.push({ ETag: up.ETag, PartNumber: partNum });
        }
        await client.send(
          new CompleteMultipartUploadCommand({
            Bucket: bucket,
            Key: key,
            UploadId: init.UploadId,
            MultipartUpload: { Parts: parts },
          })
        );
      } catch (err) {
        await client
          .send(new AbortMultipartUploadCommand({ Bucket: bucket, Key: key, UploadId: init.UploadId }))
          .catch(() => {});
        throw err;
      }
    } else {
      const { PutObjectCommand } = require('@aws-sdk/client-s3');
      await client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: buffer,
          ContentType: contentType,
          CacheControl: cacheControl,
        })
      );
    }

    return {
      objectKey: key,
      url: this.getPublicUrl(key),
      contentType,
      size: buffer.length,
    };
  }

  async download(objectKey) {
    const key = normalizeKey(objectKey);
    const { GetObjectCommand } = require('@aws-sdk/client-s3');
    const res = await this._getClient().send(new GetObjectCommand({ Bucket: this._bucket(), Key: key }));
    const chunks = [];
    for await (const chunk of res.Body) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  }

  async delete(objectKey) {
    const key = normalizeKey(objectKey);
    const { DeleteObjectCommand } = require('@aws-sdk/client-s3');
    await this._getClient().send(new DeleteObjectCommand({ Bucket: this._bucket(), Key: key }));
  }

  async exists(objectKey) {
    try {
      const key = normalizeKey(objectKey);
      const { HeadObjectCommand } = require('@aws-sdk/client-s3');
      const head = await this._getClient().send(new HeadObjectCommand({ Bucket: this._bucket(), Key: key }));
      return (head.ContentLength ?? 1) > 0;
    } catch {
      return false;
    }
  }

  getPublicUrl(objectKey) {
    const key = normalizeKey(objectKey);
    const base = (process.env.R2_PUBLIC_BASE_URL || process.env.S3_PUBLIC_BASE_URL || '').replace(/\/+$/, '');
    return base ? `${base}/${key}` : `/api/product-media/object/${encodeURIComponent(key)}`;
  }

  async getSignedUrl(objectKey, expiresInSeconds = 3600) {
    const key = normalizeKey(objectKey);
    const { GetObjectCommand } = require('@aws-sdk/client-s3');
    const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
    return getSignedUrl(this._getClient(), new GetObjectCommand({ Bucket: this._bucket(), Key: key }), {
      expiresIn: expiresInSeconds,
    });
  }
}

function isR2Configured() {
  return Boolean(
    (process.env.R2_BUCKET || process.env.S3_BUCKET) &&
      (process.env.R2_ACCESS_KEY_ID || process.env.S3_ACCESS_KEY_ID) &&
      (process.env.R2_SECRET_ACCESS_KEY || process.env.S3_SECRET_ACCESS_KEY) &&
      (process.env.R2_ENDPOINT || process.env.S3_ENDPOINT || process.env.R2_ACCOUNT_ID)
  );
}

function getStorageProvider() {
  const pref = (process.env.STORAGE_PROVIDER || 'auto').toLowerCase();
  if ((pref === 'r2' || pref === 's3') && isR2Configured()) {
    return new R2StorageProvider();
  }
  if (pref === 'local') {
    return new LocalStorageProvider();
  }
  // Priority 1: Existing compatible local storage when configured or default; Priority 2: Cloudflare R2 fallback if local disabled
  return pref === 'r2_fallback' && isR2Configured() ? new R2StorageProvider() : new LocalStorageProvider();
}

function getProviderName() {
  return getStorageProvider().name;
}

// Backward-compatible wrapper returning URL while supporting object keys
async function putObject(relPath, buffer, contentType = 'application/octet-stream') {
  const provider = getStorageProvider();
  const res = await provider.upload(relPath, buffer, contentType);
  return res.url;
}

async function removeMediaDirectory(productId, mediaId) {
  const prefix = `media/${sanitizeSegment(productId)}/${sanitizeSegment(mediaId)}`;
  const provider = getStorageProvider();
  if (provider.name === 'local') {
    const dir = path.join(MEDIA_ROOT, sanitizeSegment(productId), sanitizeSegment(mediaId));
    if (!dir.startsWith(MEDIA_ROOT + path.sep)) return;
    await fs.promises.rm(dir, { recursive: true, force: true }).catch(() => {});
  } else {
    // Best-effort delete for object storage keys under prefix
    const { ListObjectsV2Command } = require('@aws-sdk/client-s3');
    try {
      const list = await provider._getClient().send(
        new ListObjectsV2Command({ Bucket: provider._bucket(), Prefix: prefix + '/' })
      );
      for (const obj of list.Contents || []) {
        await provider.delete(obj.Key).catch(() => {});
      }
    } catch {}
  }
}

function createTempDir(prefix = 'job') {
  const dir = path.join(TEMP_ROOT, `${sanitizeSegment(prefix)}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

async function cleanupTempDir(dir) {
  if (!dir) return;
  const resolved = path.resolve(dir);
  if (!resolved.startsWith(TEMP_ROOT + path.sep)) return;
  await fs.promises.rm(resolved, { recursive: true, force: true }).catch(() => {});
}

module.exports = {
  UPLOADS_ROOT,
  MEDIA_ROOT,
  TEMP_ROOT,
  StorageProvider,
  LocalStorageProvider,
  R2StorageProvider,
  sanitizeSegment,
  normalizeKey,
  resolveSafePath,
  getStorageProvider,
  getProviderName,
  isR2Configured,
  putObject,
  removeMediaDirectory,
  createTempDir,
  cleanupTempDir,
};
