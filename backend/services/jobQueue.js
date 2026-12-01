const crypto = require('crypto');
const { MediaJob, ProductMedia, Product } = require('../models');
const { getStorageProvider, sanitizeSegment } = require('./storage');
const { extractZipFramesSafely, processFrameSequence } = require('./imageProcessor');
const { extractFramesFromVideo } = require('./videoProcessor');
const { getProvider } = require('./ai3dProvider');
const { renderModelTo360Frames } = require('./blenderRenderer');
const { validateMediaQuality, publishMediaAtomically } = require('./mediaValidator');

const transientPayloads = new Map();
const runningJobs = new Set();

function makeJobId() {
  return `job_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
}

async function isCancelled(jobId) {
  const j = await MediaJob.findOne({ jobId }).select('status').lean();
  return !j || j.status === 'cancelled';
}

async function updateJob(jobId, patch) {
  return MediaJob.findOneAndUpdate({ jobId }, patch, { new: true });
}

async function appendMediaHistory(mediaId, action, userId, note = '') {
  await ProductMedia.findByIdAndUpdate(mediaId, {
    $push: { history: { action, by: userId, at: new Date(), note } },
  });
}

async function executeJob(jobId) {
  if (runningJobs.has(jobId)) return;
  runningJobs.add(jobId);

  const job = await MediaJob.findOne({ jobId });
  if (!job || job.status === 'cancelled') {
    runningJobs.delete(jobId);
    return;
  }

  const mem = transientPayloads.get(jobId) || {};
  await updateJob(jobId, {
    status: 'processing',
    startedAt: new Date(),
    progress: 5,
    attempts: (job.attempts || 0) + 1,
    error: null,
  });

  if (job.mediaId) {
    await ProductMedia.findByIdAndUpdate(job.mediaId, {
      status: 'processing',
      processingStatus: 'processing',
    });
  }

  const storage = getStorageProvider();

  try {
    const media = await ProductMedia.findById(job.mediaId);
    if (!media) throw new Error('Referenced ProductMedia record not found');

    const product = await Product.findById(media.productId).select('category').lean();
    const config = media.config || {};

    if (job.jobType === 'manual_images' || job.jobType === 'zip_processing') {
      const files =
        job.jobType === 'zip_processing'
          ? extractZipFramesSafely(mem.zipBuffer)
          : mem.files || [];

      const { frames, thumbnail, thumbnailKey, duplicateCount } = await processFrameSequence({
        productId: media.productId,
        mediaId: media._id,
        files,
        config,
        onProgress: async pct => {
          if (await isCancelled(jobId)) throw new Error('Job cancelled by administrator');
          await updateJob(jobId, { progress: Math.min(95, pct) });
        },
      });

      media.frames = frames;
      media.frameCount = frames.length;
      media.thumbnail = thumbnail;
      media.thumbnailKey = thumbnailKey;
      media.processingStatus = 'completed';
      media.status = 'preview_ready';
      media.publicationStatus = 'needs_review';
      media.generationMetadata = { ...(media.generationMetadata || {}), duplicateCount };
      await media.save();
      await appendMediaHistory(media._id, 'processed_frames', job.userId, `${frames.length} frames processed`);
    } else if (job.jobType === 'video_extraction') {
      if (!mem.videoBuffer) throw new Error('Video payload missing for job');
      await updateJob(jobId, { progress: 15 });

      const vidRes = await storage.upload(
        `media/${sanitizeSegment(media.productId)}/${sanitizeSegment(media._id)}/orig/turntable.mp4`,
        mem.videoBuffer,
        'video/mp4'
      );
      media.videoUrl = vidRes.url;
      media.videoObjectKey = vidRes.objectKey;

      const { frames: rawFrames, videoMeta } = await extractFramesFromVideo(
        mem.videoBuffer,
        config.desiredFrames || 36,
        {
          startSec: config.startSec || 0,
          endSec: config.endSec || 0,
        }
      );
      await updateJob(jobId, { progress: 45 });

      const { frames, thumbnail, thumbnailKey, duplicateCount } = await processFrameSequence({
        productId: media.productId,
        mediaId: media._id,
        files: rawFrames,
        config,
        onProgress: async pct => {
          if (await isCancelled(jobId)) throw new Error('Job cancelled by administrator');
          await updateJob(jobId, { progress: Math.min(95, 45 + Math.round(pct * 0.5)) });
        },
      });

      media.frames = frames;
      media.frameCount = frames.length;
      media.thumbnail = thumbnail;
      media.thumbnailKey = thumbnailKey;
      media.processingStatus = 'completed';
      media.status = 'preview_ready';
      media.publicationStatus = 'needs_review';
      media.generationMetadata = { ...(media.generationMetadata || {}), videoMeta, duplicateCount };
      await media.save();
      await appendMediaHistory(media._id, 'video_extracted', job.userId, `${frames.length} frames extracted via FFmpeg`);
    } else if (job.jobType === 'model_rendering') {
      if (!mem.modelBuffer) throw new Error('3D model buffer missing');
      await updateJob(jobId, { progress: 20 });

      const modelRes = await storage.upload(
        `media/${sanitizeSegment(media.productId)}/${sanitizeSegment(media._id)}/model/${sanitizeSegment(mem.filename || 'model.glb')}`,
        mem.modelBuffer,
        'model/gltf-binary'
      );

      const { frames: renderedFrames, boundingBox } = await renderModelTo360Frames(
        mem.modelBuffer,
        mem.filename,
        config,
        product?.category || ''
      );
      await updateJob(jobId, { progress: 65 });

      const { frames, thumbnail, thumbnailKey, duplicateCount } = await processFrameSequence({
        productId: media.productId,
        mediaId: media._id,
        files: renderedFrames,
        config,
        onProgress: async pct => {
          await updateJob(jobId, { progress: Math.min(95, 65 + Math.round(pct * 0.3)) });
        },
      });

      media.modelAsset = {
        objectKey: modelRes.objectKey,
        url: modelRes.url,
        format: (mem.filename || '').split('.').pop(),
        filename: mem.filename,
        validated: true,
        boundingBox,
      };
      media.frames = frames;
      media.frameCount = frames.length;
      media.thumbnail = thumbnail;
      media.thumbnailKey = thumbnailKey;
      media.processingStatus = 'completed';
      media.status = 'preview_ready';
      media.publicationStatus = 'needs_review';
      media.generationMetadata = { ...(media.generationMetadata || {}), duplicateCount };
      await media.save();
      await appendMediaHistory(media._id, 'model_rendered', job.userId, `${frames.length} frames rendered via Blender`);
    } else if (job.jobType === 'ai_generation') {
      const views = mem.views || [];
      const provider = getProvider(job.payload?.provider || 'meshy');

      // Store reference images under object keys
      const storedRefs = [];
      for (let i = 0; i < views.length; i++) {
        const v = views[i];
        const refRes = await storage.upload(
          `media/${sanitizeSegment(media.productId)}/${sanitizeSegment(media._id)}/refs/${i}_${sanitizeSegment(v.filename)}`,
          v.buffer,
          v.mimeType || 'image/jpeg'
        );
        storedRefs.push({
          objectKey: refRes.objectKey,
          url: refRes.url,
          filename: v.filename,
          mimeType: v.mimeType,
          size: v.buffer.length,
          viewAngle: v.viewAngle || 'primary',
        });
      }
      media.originalMedia = storedRefs;
      await media.save();

      const task = await provider.generateFromImages(views, {
        endpointMode: job.payload?.endpointMode || 'auto',
      });
      await updateJob(jobId, { progress: 15 });

      const { glbBuffer, rawTask } = await provider.pollUntilComplete(task.providerTaskId, task.mode, {
        onProgress: async pct => updateJob(jobId, { progress: pct }),
        isCancelled: () => isCancelled(jobId),
      });

      const modelRes = await storage.upload(
        `media/${sanitizeSegment(media.productId)}/${sanitizeSegment(media._id)}/model/generated.glb`,
        glbBuffer,
        'model/gltf-binary'
      );

      await updateJob(jobId, { progress: 72 });
      const expectedFrames = Math.min(72, Math.max(8, Number(config.desiredFrames) || 36));
      const { frames: renderedFrames, boundingBox } = await renderModelTo360Frames(
        glbBuffer,
        'generated.glb',
        { ...config, desiredFrames: expectedFrames },
        product?.category || ''
      );

      const { frames, thumbnail, thumbnailKey, duplicateCount } = await processFrameSequence({
        productId: media.productId,
        mediaId: media._id,
        files: renderedFrames,
        config,
        onProgress: async pct => {
          await updateJob(jobId, { progress: Math.min(95, 72 + Math.round(pct * 0.22)) });
        },
      });

      media.modelAsset = {
        objectKey: modelRes.objectKey,
        url: modelRes.url,
        format: 'glb',
        filename: 'generated.glb',
        validated: true,
        boundingBox,
      };
      media.frames = frames;
      media.frameCount = frames.length;
      media.thumbnail = thumbnail;
      media.thumbnailKey = thumbnailKey;
      media.generationMetadata = {
        aiGenerated: true,
        provider: provider.name,
        providerTaskId: task.providerTaskId,
        aiModel: task.aiModel,
        costMetadata: rawTask,
        inputViews: views.map(v => v.viewAngle || 'primary'),
        caveat:
          views.length === 1
            ? 'Single-view reference: rear geometry inferred by AI; inspect before customer reliance.'
            : 'Multi-view AI generation: verified against automated quality checks.',
        duplicateCount,
      };

      // Run strict 10-step quality validation before automatic publication
      const qc = await validateMediaQuality(media, {
        expectedFrames,
        glbBuffer,
        filename: 'generated.glb',
      });

      if (qc.valid) {
        await publishMediaAtomically(media, job.userId, 'Auto-published after passing 10-step AI quality validation');
      } else {
        media.status = 'failed';
        media.processingStatus = 'failed';
        media.publicationStatus = 'needs_review';
        media.errorDetails = qc.issues.join('; ');
        await media.save();
        await appendMediaHistory(media._id, 'quality_check_failed', job.userId, media.errorDetails);
        throw new Error(`Quality validation failed: ${media.errorDetails}`);
      }
    } else if (job.jobType === 'image_optimization') {
      const files = mem.files || [];
      const { frames, thumbnail, thumbnailKey, duplicateCount } = await processFrameSequence({
        productId: media.productId,
        mediaId: media._id,
        files,
        config,
        onProgress: async pct => updateJob(jobId, { progress: Math.min(95, pct) }),
      });
      media.frames = frames;
      media.frameCount = frames.length;
      media.thumbnail = thumbnail;
      media.thumbnailKey = thumbnailKey;
      media.processingStatus = 'completed';
      media.status = 'preview_ready';
      media.publicationStatus = 'needs_review';
      media.generationMetadata = { ...(media.generationMetadata || {}), duplicateCount };
      await media.save();
      await appendMediaHistory(media._id, 'reprocessed', job.userId, 'Frames re-optimized');
    }

    await updateJob(jobId, {
      status: 'completed',
      progress: 100,
      completedAt: new Date(),
    });
  } catch (err) {
    const current = await MediaJob.findOne({ jobId });
    const isCancel = current?.status === 'cancelled' || /cancelled/i.test(err.message);

    if (!isCancel) {
      await updateJob(jobId, {
        status: 'failed',
        error: err.message || 'Processing failed',
        completedAt: new Date(),
      });
      if (job.mediaId) {
        await ProductMedia.findByIdAndUpdate(job.mediaId, {
          status: 'failed',
          processingStatus: 'failed',
          publicationStatus: 'failed',
          errorDetails: err.message || 'Processing failed',
          $push: {
            history: {
              action: 'job_failed',
              by: job.userId,
              at: new Date(),
              note: err.message,
            },
          },
        });
      }
    }
  } finally {
    runningJobs.delete(jobId);
    transientPayloads.delete(jobId);
  }
}

async function enqueueMediaJob({ productId, mediaId, userId, jobType, payload = {}, transient = {}, dedupeKey }) {
  if (dedupeKey) {
    const existing = await MediaJob.findOne({
      dedupeKey,
      status: { $in: ['queued', 'processing'] },
    });
    if (existing) {
      return existing;
    }
  }

  const jobId = makeJobId();
  const job = await MediaJob.create({
    jobId,
    productId,
    mediaId,
    userId,
    jobType,
    status: 'queued',
    progress: 0,
    dedupeKey: dedupeKey || undefined,
    payload,
  });

  transientPayloads.set(jobId, transient);
  setImmediate(() => {
    executeJob(jobId).catch(err => console.error('Background job runner error:', err.message));
  });

  return job;
}

module.exports = {
  enqueueMediaJob,
  executeJob,
};
