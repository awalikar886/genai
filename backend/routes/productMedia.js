const path = require('path');
const router = require('express').Router();
const multer = require('multer');
const rateLimit = require('express-rate-limit');
const { Product, ProductMedia, MediaJob } = require('../models');
const { wrap, fail, auth, admin } = require('../middleware');
const {
  ALLOWED_IMAGE_EXTS,
  naturalSortFrames,
  validateImageBuffer,
  extractZipFramesSafely,
} = require('../services/imageProcessor');
const { checkFfmpegAvailable } = require('../services/videoProcessor');
const { checkBlenderAvailable, validateModelAsset } = require('../services/blenderRenderer');
const { getProvider } = require('../services/ai3dProvider');
const { enqueueMediaJob } = require('../services/jobQueue');
const { getStorageProvider, getProviderName, removeMediaDirectory } = require('../services/storage');
const { validateMediaQuality, publishMediaAtomically } = require('../services/mediaValidator');

const mediaLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 80,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many media requests, please slow down.' },
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 120 * 1024 * 1024,
    files: 120,
  },
});

function parseConfig(body = {}) {
  const desiredFrames = Math.min(120, Math.max(8, Number(body.desiredFrames || body.frameCount || 36)));
  const quality = Math.min(98, Math.max(50, Number(body.quality || 86)));
  const width = Math.min(2400, Math.max(300, Number(body.width || 1200)));
  const height = Math.min(2400, Math.max(300, Number(body.height || 1200)));
  const startFrame = Math.max(0, Number(body.startFrame || 0));
  const rotationDirection = body.rotationDirection === 'ccw' ? 'ccw' : 'cw';
  const background = String(body.background || 'transparent').trim();
  const startSec = Math.max(0, Number(body.startSec || 0));
  const endSec = Math.max(0, Number(body.endSec || 0));
  const coverageDegrees = Math.min(360, Math.max(45, Number(body.coverageDegrees || 360)));
  const renderPreset = String(body.renderPreset || 'auto').trim().toLowerCase();
  return {
    desiredFrames,
    quality,
    width,
    height,
    startFrame,
    rotationDirection,
    background,
    startSec,
    endSec,
    coverageDegrees,
    renderPreset,
  };
}

async function ensureProduct(productId) {
  const p = await Product.findById(productId).catch(() => null);
  if (!p) throw fail(404, 'Product not found');
  return p;
}

async function nextMediaVersion(productId, variantId) {
  const latest = await ProductMedia.findOne({ productId, variantId }).sort({ version: -1 }).select('version').lean();
  return (latest?.version || 0) + 1;
}

router.use(mediaLimiter);

// Dashboard stats & runtime capabilities
router.get(
  '/stats',
  auth,
  admin,
  wrap(async (req, res) => {
    const [totalProducts, readyProductIds, processingJobs, successfulJobs, failedJobs, totalMediaSets, ffmpeg, blender] =
      await Promise.all([
        Product.countDocuments(),
        ProductMedia.distinct('productId', { status: 'ready', mediaType: '360_spin' }),
        MediaJob.countDocuments({ status: { $in: ['queued', 'processing'] } }),
        MediaJob.countDocuments({ status: 'completed' }),
        MediaJob.countDocuments({ status: 'failed' }),
        ProductMedia.countDocuments({ status: { $ne: 'archived' } }),
        checkFfmpegAvailable(),
        checkBlenderAvailable(),
      ]);

    const meshy = getProvider('meshy');

    res.json({
      totalProducts,
      with360: readyProductIds.length,
      without360: Math.max(0, totalProducts - readyProductIds.length),
      processingJobs,
      successfulJobs,
      failedJobs,
      totalMediaSets,
      capabilities: {
        sharp: true,
        ffmpeg: ffmpeg.available,
        blender: blender.available,
        blenderMode: blender.mode,
        meshyConfigured: meshy.isConfigured(),
        storageProvider: getProviderName(),
      },
    });
  })
);

// Centralized Media Library with Search & Filtering
router.get(
  '/library',
  auth,
  admin,
  wrap(async (req, res) => {
    const { q, category, brand, status, sourceType } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (sourceType) filter.sourceType = sourceType;

    const prodFilter = {};
    if (category) prodFilter.category = category;
    if (brand) prodFilter.brand = new RegExp(brand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    if (q) {
      const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      prodFilter.$or = [{ name: rx }, { sku: rx }, { brand: rx }, { category: rx }];
    }

    if (Object.keys(prodFilter).length) {
      const matchedIds = await Product.find(prodFilter).distinct('_id');
      filter.productId = { $in: matchedIds };
    }

    const items = await ProductMedia.find(filter)
      .populate('productId', 'name sku brand category image price')
      .populate('createdBy', 'name email')
      .populate('approvedBy', 'name email')
      .sort({ createdAt: -1 })
      .limit(120);

    res.json(items);
  })
);

// Jobs listing
router.get(
  '/jobs',
  auth,
  admin,
  wrap(async (req, res) => {
    const jobs = await MediaJob.find()
      .populate('productId', 'name category sku')
      .sort({ createdAt: -1 })
      .limit(80);
    res.json(jobs);
  })
);

router.get(
  '/jobs/:jobId',
  auth,
  admin,
  wrap(async (req, res) => {
    const job = await MediaJob.findOne({ jobId: req.params.jobId }).populate('mediaId');
    if (!job) throw fail(404, 'Media job not found');
    res.json(job);
  })
);

router.post(
  '/jobs/:jobId/cancel',
  auth,
  admin,
  wrap(async (req, res) => {
    const job = await MediaJob.findOne({ jobId: req.params.jobId });
    if (!job) throw fail(404, 'Media job not found');
    if (['completed', 'failed', 'cancelled'].includes(job.status)) {
      throw fail(400, `Cannot cancel a job that is already ${job.status}`);
    }
    job.status = 'cancelled';
    job.completedAt = new Date();
    job.error = 'Cancelled by administrator';
    await job.save();
    if (job.mediaId) {
      await ProductMedia.findByIdAndUpdate(job.mediaId, {
        status: 'failed',
        processingStatus: 'failed',
        publicationStatus: 'failed',
        errorDetails: 'Cancelled by administrator',
      });
    }
    res.json(job);
  })
);

router.post(
  '/jobs/:jobId/retry',
  auth,
  admin,
  wrap(async (req, res) => {
    const oldJob = await MediaJob.findOne({ jobId: req.params.jobId });
    if (!oldJob) throw fail(404, 'Media job not found');
    if (oldJob.status !== 'failed') throw fail(400, 'Only failed jobs can be retried');

    const media = await ProductMedia.findById(oldJob.mediaId);
    if (!media) throw fail(404, 'Associated media set no longer exists');

    const storage = getStorageProvider();
    const files = [];

    for (const f of media.frames || []) {
      const key = f.originalKey || (f.originalUrl?.startsWith('/uploads/') ? f.originalUrl.replace(/^\/uploads\//, '') : null);
      if (key && (await storage.exists(key))) {
        files.push({ filename: path.posix.basename(key), buffer: await storage.download(key) });
      }
    }

    if (files.length) {
      const nextJob = await enqueueMediaJob({
        productId: media.productId,
        mediaId: media._id,
        userId: req.user._id,
        jobType: 'image_optimization',
        transient: { files },
      });
      media.generationJobId = nextJob.jobId;
      media.status = 'queued';
      media.processingStatus = 'queued';
      await media.save();
      return res.status(202).json({ job: nextJob, media });
    }

    const vKey =
      media.videoObjectKey ||
      (media.videoUrl?.startsWith('/uploads/') ? media.videoUrl.replace(/^\/uploads\//, '') : null);
    if (vKey && (await storage.exists(vKey))) {
      const videoBuffer = await storage.download(vKey);
      const nextJob = await enqueueMediaJob({
        productId: media.productId,
        mediaId: media._id,
        userId: req.user._id,
        jobType: 'video_extraction',
        transient: { videoBuffer },
      });
      media.generationJobId = nextJob.jobId;
      media.status = 'queued';
      media.processingStatus = 'queued';
      await media.save();
      return res.status(202).json({ job: nextJob, media });
    }

    throw fail(400, 'Original upload objects are not recoverable for retry; please re-upload the source asset.');
  })
);

// 1. Manual 360° Upload (Multi-image sequence OR ZIP archive)
router.post(
  '/upload',
  auth,
  admin,
  upload.fields([
    { name: 'frames', maxCount: 120 },
    { name: 'archive', maxCount: 1 },
  ]),
  wrap(async (req, res) => {
    const { productId, variantId = 'default', variantName = 'Default' } = req.body;
    await ensureProduct(productId);
    const config = parseConfig(req.body);

    const frameFiles = req.files?.frames || [];
    const archiveFile = req.files?.archive?.[0];

    if (!frameFiles.length && !archiveFile) {
      throw fail(400, 'Upload either multiple JPG/PNG/WebP images or a ZIP archive');
    }

    if (archiveFile) {
      const ext = path.extname(archiveFile.originalname || '').toLowerCase();
      if (ext !== '.zip') throw fail(400, 'Archive field must be a .zip file');
      extractZipFramesSafely(archiveFile.buffer);
    } else {
      for (const f of frameFiles) {
        const ext = path.extname(f.originalname || '').toLowerCase();
        if (!ALLOWED_IMAGE_EXTS.has(ext)) {
          throw fail(400, `Unsupported image extension in "${f.originalname}". Use JPG, PNG, or WebP.`);
        }
        await validateImageBuffer(f.buffer, f.originalname);
      }
    }

    const vId = String(variantId || 'default').trim();
    const version = await nextMediaVersion(productId, vId);

    const media = await ProductMedia.create({
      productId,
      variantId: vId,
      variantName: String(variantName || 'Default').trim(),
      version,
      mediaType: '360_spin',
      sourceType: archiveFile ? 'manual_zip' : 'manual_images',
      status: 'queued',
      processingStatus: 'queued',
      publicationStatus: 'draft',
      config,
      createdBy: req.user._id,
      history: [
        {
          action: 'uploaded',
          by: req.user._id,
          note: `v${version}: ${archiveFile ? archiveFile.originalname : `${frameFiles.length} frames`}`,
        },
      ],
    });

    const sortedFrames = naturalSortFrames(
      frameFiles.map(f => ({ filename: f.originalname, buffer: f.buffer }))
    );

    const job = await enqueueMediaJob({
      productId,
      mediaId: media._id,
      userId: req.user._id,
      jobType: archiveFile ? 'zip_processing' : 'manual_images',
      dedupeKey: `manual_${productId}_${vId}_${Date.now()}`,
      transient: archiveFile ? { zipBuffer: archiveFile.buffer } : { files: sortedFrames },
    });

    media.generationJobId = job.jobId;
    await media.save();

    res.status(202).json({ media, job });
  })
);

// 2. Turntable Video Upload (FFmpeg frame extraction)
router.post(
  '/video',
  auth,
  admin,
  upload.single('video'),
  wrap(async (req, res) => {
    const { productId, variantId = 'default', variantName = 'Default' } = req.body;
    await ensureProduct(productId);
    if (!req.file) throw fail(400, 'Please upload an MP4/MOV/WebM turntable video');

    const ext = path.extname(req.file.originalname || '').toLowerCase();
    if (!['.mp4', '.mov', '.webm'].includes(ext)) {
      throw fail(400, 'Unsupported video format. Upload MP4, MOV, or WebM.');
    }

    const ffmpegCheck = await checkFfmpegAvailable();
    if (!ffmpegCheck.available) {
      throw fail(503, 'FFmpeg is not installed on the server. Install FFmpeg to process turntable videos.');
    }

    const vId = String(variantId || 'default').trim();
    const version = await nextMediaVersion(productId, vId);
    const config = parseConfig(req.body);

    const media = await ProductMedia.create({
      productId,
      variantId: vId,
      variantName: String(variantName || 'Default').trim(),
      version,
      mediaType: '360_spin',
      sourceType: 'manual_video',
      status: 'queued',
      processingStatus: 'queued',
      publicationStatus: 'draft',
      config,
      createdBy: req.user._id,
      history: [{ action: 'video_uploaded', by: req.user._id, note: `v${version}: ${req.file.originalname}` }],
    });

    const job = await enqueueMediaJob({
      productId,
      mediaId: media._id,
      userId: req.user._id,
      jobType: 'video_extraction',
      transient: { videoBuffer: req.file.buffer },
    });

    media.generationJobId = job.jobId;
    await media.save();
    res.status(202).json({ media, job });
  })
);

// 3. Direct 3D Model Upload (GLB/GLTF/OBJ/FBX -> Blender render pipeline)
router.post(
  '/model',
  auth,
  admin,
  upload.single('model'),
  wrap(async (req, res) => {
    const { productId, variantId = 'default', variantName = 'Default' } = req.body;
    await ensureProduct(productId);
    if (!req.file) throw fail(400, 'Please upload a .glb, .gltf, .obj, or .fbx 3D model');

    validateModelAsset(req.file.buffer, req.file.originalname);

    const blenderCheck = await checkBlenderAvailable();
    if (!blenderCheck.available) {
      throw fail(
        503,
        'Blender is not installed on this server and BLENDER_RENDER_WEBHOOK is not configured.'
      );
    }

    const vId = String(variantId || 'default').trim();
    const version = await nextMediaVersion(productId, vId);
    const config = parseConfig(req.body);

    const media = await ProductMedia.create({
      productId,
      variantId: vId,
      variantName: String(variantName || 'Default').trim(),
      version,
      mediaType: '360_spin',
      sourceType: 'model_3d',
      status: 'queued',
      processingStatus: 'queued',
      publicationStatus: 'draft',
      config,
      createdBy: req.user._id,
      history: [{ action: 'model_uploaded', by: req.user._id, note: `v${version}: ${req.file.originalname}` }],
    });

    const job = await enqueueMediaJob({
      productId,
      mediaId: media._id,
      userId: req.user._id,
      jobType: 'model_rendering',
      transient: { modelBuffer: req.file.buffer, filename: req.file.originalname },
    });

    media.generationJobId = job.jobId;
    await media.save();
    res.status(202).json({ media, job });
  })
);

// 4. AI-Assisted 360° Generation (Single or Multi-view photos -> Meshy -> Blender -> Auto-Validation & Auto-Publish)
router.post(
  '/ai/generate',
  auth,
  admin,
  upload.fields([
    { name: 'primary', maxCount: 1 },
    { name: 'front', maxCount: 1 },
    { name: 'back', maxCount: 1 },
    { name: 'left', maxCount: 1 },
    { name: 'right', maxCount: 1 },
  ]),
  wrap(async (req, res) => {
    const {
      productId,
      variantId = 'default',
      variantName = 'Default',
      provider: providerName = 'meshy',
      endpointMode = 'auto',
    } = req.body;
    await ensureProduct(productId);

    const provider = getProvider(providerName);
    if (!provider.isConfigured()) {
      throw fail(
        503,
        'MESHY_API_KEY is not configured on the server. Add MESHY_API_KEY in backend/.env to run AI 3D generation.'
      );
    }

    const blenderCheck = await checkBlenderAvailable();
    if (!blenderCheck.available) {
      throw fail(
        503,
        'Blender rendering engine is required to turn AI 3D models into 360° frames. Install Blender or set BLENDER_RENDER_WEBHOOK.'
      );
    }

    const views = [];
    for (const angle of ['primary', 'front', 'back', 'left', 'right']) {
      const f = req.files?.[angle]?.[0];
      if (f) {
        await validateImageBuffer(f.buffer, f.originalname);
        views.push({
          viewAngle: angle,
          filename: f.originalname,
          mimeType: f.mimetype,
          buffer: f.buffer,
        });
      }
    }

    if (!views.length) {
      throw fail(400, 'Upload at least one primary product photograph for AI generation');
    }

    const vId = String(variantId || 'default').trim();
    const version = await nextMediaVersion(productId, vId);
    const config = parseConfig(req.body);
    const sourceType = views.length > 1 ? 'ai_multiview' : 'ai_single';

    const media = await ProductMedia.create({
      productId,
      variantId: vId,
      variantName: String(variantName || 'Default').trim(),
      version,
      mediaType: '360_spin',
      sourceType,
      status: 'queued',
      processingStatus: 'queued',
      publicationStatus: 'draft',
      config,
      generationProvider: provider.name,
      generationMetadata: {
        aiGenerated: true,
        inputViews: views.map(v => v.viewAngle),
      },
      createdBy: req.user._id,
      history: [{ action: 'ai_requested', by: req.user._id, note: `v${version}: ${provider.name} (${views.length} views)` }],
    });

    const job = await enqueueMediaJob({
      productId,
      mediaId: media._id,
      userId: req.user._id,
      jobType: 'ai_generation',
      dedupeKey: `ai_${productId}_${vId}`,
      payload: { provider: provider.name, viewCount: views.length, endpointMode },
      transient: { views },
    });

    media.generationJobId = job.jobId;
    await media.save();
    res.status(202).json({ media, job });
  })
);

// Server-side signed URLs for private R2/S3 buckets
router.get(
  '/:mediaId/signed-urls',
  auth,
  admin,
  wrap(async (req, res) => {
    const media = await ProductMedia.findById(req.params.mediaId);
    if (!media) throw fail(404, 'ProductMedia not found');
    const storage = getStorageProvider();
    const signedFrames = await Promise.all(
      (media.frames || []).map(async f => ({
        index: f.index,
        url: f.objectKey ? await storage.getSignedUrl(f.objectKey, 3600) : f.url,
        thumbUrl: f.thumbKey ? await storage.getSignedUrl(f.thumbKey, 3600) : f.thumbUrl,
      }))
    );
    res.json({ mediaId: media._id, frames: signedFrames });
  })
);

// 5. Edit Media Set (Reorder frames, delete frames, replace single frame, reassign product/variant)
router.put(
  '/:mediaId',
  auth,
  admin,
  upload.single('replacementFrame'),
  wrap(async (req, res) => {
    const media = await ProductMedia.findById(req.params.mediaId);
    if (!media) throw fail(404, 'ProductMedia not found');

    const { frameOrder, removeIndices, productId, variantId, variantName, config, replaceIndex } = req.body;

    if (productId && String(productId) !== String(media.productId)) {
      await ensureProduct(productId);
      media.productId = productId;
    }
    if (variantId !== undefined) media.variantId = String(variantId).trim() || 'default';
    if (variantName !== undefined) media.variantName = String(variantName).trim() || 'Default';

    if (config) {
      const parsedCfg = typeof config === 'string' ? JSON.parse(config) : config;
      media.config = { ...(media.config?.toObject ? media.config.toObject() : media.config), ...parsedCfg };
    }

    let nextFrames = [...(media.frames || [])];

    if (Array.isArray(frameOrder)) {
      const map = new Map(nextFrames.map(f => [f.index, f]));
      const reordered = [];
      for (const oldIdx of frameOrder) {
        if (map.has(oldIdx)) reordered.push(map.get(oldIdx));
      }
      if (reordered.length) nextFrames = reordered;
    }

    if (Array.isArray(removeIndices) && removeIndices.length) {
      const remSet = new Set(removeIndices.map(Number));
      nextFrames = nextFrames.filter(f => !remSet.has(f.index));
    }

    if (req.file && replaceIndex !== undefined) {
      await validateImageBuffer(req.file.buffer, req.file.originalname);
      const { processFrameSequence } = require('../services/imageProcessor');
      const idx = Number(replaceIndex);
      const { frames: single } = await processFrameSequence({
        productId: media.productId,
        mediaId: `${media._id}_rep_${Date.now()}`,
        files: [{ filename: req.file.originalname, buffer: req.file.buffer }],
        config: media.config,
      });
      if (single[0] && nextFrames[idx]) {
        nextFrames[idx] = { ...single[0], index: idx };
      }
    }

    media.frames = nextFrames.map((f, i) => ({
      ...(f.toObject ? f.toObject() : f),
      index: i,
    }));
    media.frameCount = media.frames.length;
    if (media.frames[0]) {
      media.thumbnail = media.frames[0].thumbUrl || media.frames[0].url;
      media.thumbnailKey = media.frames[0].thumbKey || media.frames[0].objectKey;
    }
    media.history.push({ action: 'edited', by: req.user._id, note: 'Updated frame sequence or metadata' });
    await media.save();

    res.json(media);
  })
);

// Reprocess stored original frames via StorageProvider
router.post(
  '/:mediaId/reprocess',
  auth,
  admin,
  wrap(async (req, res) => {
    const media = await ProductMedia.findById(req.params.mediaId);
    if (!media) throw fail(404, 'ProductMedia not found');

    const newConfig = parseConfig({ ...(media.config?.toObject ? media.config.toObject() : media.config), ...req.body });
    media.config = newConfig;

    const storage = getStorageProvider();
    const files = [];
    for (const f of media.frames || []) {
      const key = f.originalKey || (f.originalUrl?.startsWith('/uploads/') ? f.originalUrl.replace(/^\/uploads\//, '') : null);
      if (key && (await storage.exists(key))) {
        files.push({ filename: path.posix.basename(key), buffer: await storage.download(key) });
      }
    }
    if (!files.length) {
      throw fail(400, 'Original frame files not found in storage for reprocessing');
    }

    const job = await enqueueMediaJob({
      productId: media.productId,
      mediaId: media._id,
      userId: req.user._id,
      jobType: 'image_optimization',
      transient: { files },
    });

    media.status = 'queued';
    media.processingStatus = 'queued';
    media.generationJobId = job.jobId;
    await media.save();

    res.status(202).json({ media, job });
  })
);

// Approve preview_ready media
router.post(
  '/:mediaId/approve',
  auth,
  admin,
  wrap(async (req, res) => {
    const media = await ProductMedia.findById(req.params.mediaId);
    if (!media) throw fail(404, 'ProductMedia not found');
    if (!media.frames?.length) throw fail(400, 'Cannot approve media with 0 frames');
    if (media.status === 'failed') throw fail(400, 'Cannot approve failed media');

    media.status = 'approved';
    media.publicationStatus = 'approved';
    media.approvedBy = req.user._id;
    media.history.push({ action: 'approved', by: req.user._id, note: 'Approved by administrator' });
    await media.save();
    res.json(media);
  })
);

// Publish media to storefront atomically after quality verification
router.post(
  '/:mediaId/publish',
  auth,
  admin,
  wrap(async (req, res) => {
    const media = await ProductMedia.findById(req.params.mediaId);
    if (!media) throw fail(404, 'ProductMedia not found');
    if (media.status === 'failed') throw fail(400, 'Cannot publish failed media');

    const qc = await validateMediaQuality(media);
    if (!qc.valid) {
      throw fail(400, `Quality validation failed: ${qc.issues.join('; ')}`);
    }

    const published = await publishMediaAtomically(media, req.user._id, 'Published by administrator');
    res.json(published);
  })
);

// Archive media set without deleting stored objects
router.post(
  '/:mediaId/archive',
  auth,
  admin,
  wrap(async (req, res) => {
    const media = await ProductMedia.findById(req.params.mediaId);
    if (!media) throw fail(404, 'ProductMedia not found');
    media.status = 'archived';
    media.publicationStatus = 'archived';
    media.history.push({ action: 'archived', by: req.user._id, note: 'Archived by administrator' });
    await media.save();
    res.json(media);
  })
);

// Delete media (protects live published sets unless ?force=true)
router.delete(
  '/:mediaId',
  auth,
  admin,
  wrap(async (req, res) => {
    const media = await ProductMedia.findById(req.params.mediaId);
    if (!media) throw fail(404, 'ProductMedia not found');

    if (media.status === 'ready' && req.query.force !== 'true') {
      throw fail(
        409,
        'This media set is currently published on a live product. Archive it or pass ?force=true to confirm deletion.'
      );
    }

    await removeMediaDirectory(media.productId, media._id);
    await ProductMedia.findByIdAndDelete(media._id);
    res.json({ ok: true });
  })
);

module.exports = router;
