require('dotenv').config();
const mongoose = require('mongoose');
const { Product, ProductMedia, MediaJob } = require('../models');

async function migrate() {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/ecom_ai';
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  console.log('Connected to MongoDB for migration');

  await Promise.all([
    Product.syncIndexes(),
    ProductMedia.syncIndexes(),
    MediaJob.syncIndexes(),
  ]);

  // Backfill version & publicationStatus on any legacy ProductMedia documents
  const legacy = await ProductMedia.find({
    $or: [{ version: { $exists: false } }, { publicationStatus: { $exists: false } }],
  });

  for (const doc of legacy) {
    if (!doc.version) doc.version = 1;
    if (!doc.processingStatus) {
      doc.processingStatus = doc.status === 'failed' ? 'failed' : doc.frames?.length ? 'completed' : 'queued';
    }
    if (!doc.publicationStatus) {
      doc.publicationStatus =
        doc.status === 'ready'
          ? 'published'
          : doc.status === 'approved'
            ? 'approved'
            : doc.status === 'archived'
              ? 'archived'
              : doc.status === 'failed'
                ? 'failed'
                : 'needs_review';
    }
    await doc.save();
  }

  console.log(`Migration complete. Indexes synced and ${legacy.length} ProductMedia records updated.`);
  await mongoose.disconnect();
}

if (require.main === module) {
  migrate().catch(err => {
    console.error('Migration failed:', err.message);
    process.exit(1);
  });
}

module.exports = { migrate };
