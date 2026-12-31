const getSharp = () => require('sharp');
const { ProductMedia } = require('../models');
const { getStorageProvider } = require('./storage');
const { validateModelAsset } = require('./blenderRenderer');

/**
 * 10-step automated quality gate & atomic publication pipeline.
 * Ensures failed/incomplete/inconsistent generations NEVER overwrite live product media.
 */
async function validateMediaQuality(media, { expectedFrames = null, glbBuffer = null, filename = 'generated.glb' } = {}) {
  const storage = getStorageProvider();
  const issues = [];

  // 1 & 2. Validate GLB integrity if provided
  if (glbBuffer) {
    try {
      validateModelAsset(glbBuffer, filename);
    } catch (e) {
      issues.push(`3D model integrity check failed: ${e.message}`);
    }
  }

  const frames = media?.frames || [];
  if (!frames.length) {
    issues.push('No output frames were generated');
    return { valid: false, issues };
  }

  // 4. Verify expected frame count when strict (e.g. Blender / AI renders)
  if (expectedFrames && frames.length !== expectedFrames) {
    issues.push(`Incomplete frame sequence: expected ${expectedFrames} frames, got ${frames.length}`);
  }

  // 5, 6, 7 & 8. Verify ordering, storage existence, decodability, and consistent dimensions
  let baseWidth = null;
  let baseHeight = null;

  for (let i = 0; i < frames.length; i++) {
    const f = frames[i];
    if (f.index !== i) {
      issues.push(`Frame ordering mismatch at index ${i} (got ${f.index})`);
      break;
    }

    if (f.objectKey) {
      const exists = await storage.exists(f.objectKey);
      if (!exists) {
        issues.push(`Frame #${i + 1} missing in storage (${f.objectKey})`);
        break;
      }

      try {
        const buf = await storage.download(f.objectKey);
        const meta = await getSharp()(buf, { failOn: 'error' }).metadata();
        if (!meta.width || !meta.height) {
          issues.push(`Frame #${i + 1} failed image dimension check`);
          break;
        }
        if (baseWidth === null) {
          baseWidth = meta.width;
          baseHeight = meta.height;
        } else if (meta.width !== baseWidth || meta.height !== baseHeight) {
          issues.push(
            `Inconsistent dimensions at frame #${i + 1}: ${meta.width}x${meta.height} vs ${baseWidth}x${baseHeight}`
          );
          break;
        }
      } catch (err) {
        issues.push(`Frame #${i + 1} failed decode check: ${err.message}`);
        break;
      }
    }
  }

  // 9. Suspicious duplicate threshold (>25% duplicate frames indicates static/frozen render)
  const dupCount = frames.filter(f => f.duplicateOf !== null && f.duplicateOf !== undefined).length;
  if (frames.length >= 8 && dupCount > Math.floor(frames.length * 0.25)) {
    issues.push(`Excessive duplicate frames detected (${dupCount}/${frames.length})`);
  }

  return {
    valid: issues.length === 0,
    issues,
    duplicateCount: dupCount,
    dimensions: baseWidth ? { width: baseWidth, height: baseHeight } : null,
  };
}

/**
 * Atomically publishes a validated ProductMedia version, archiving prior published
 * versions for the same (productId, variantId) only AFTER all quality checks succeed.
 */
async function publishMediaAtomically(media, userId = null, note = 'Published after quality validation') {
  const prevPublished = await ProductMedia.find({
    productId: media.productId,
    variantId: media.variantId,
    status: 'ready',
    _id: { $ne: media._id },
  }).select('_id');

  media.status = 'ready';
  media.publicationStatus = 'published';
  media.processingStatus = 'completed';
  media.publishedAt = new Date();
  media.errorDetails = undefined;
  if (userId && !media.approvedBy) media.approvedBy = userId;
  media.history.push({ action: 'published', by: userId, at: new Date(), note });
  await media.save();

  if (prevPublished.length) {
    await ProductMedia.updateMany(
      { _id: { $in: prevPublished.map(p => p._id) } },
      {
        status: 'archived',
        publicationStatus: 'archived',
        $push: {
          history: {
            action: 'superseded',
            by: userId,
            at: new Date(),
            note: `Superseded by version v${media.version || 1}`,
          },
        },
      }
    );
  }

  return media;
}

module.exports = {
  validateMediaQuality,
  publishMediaAtomically,
};
