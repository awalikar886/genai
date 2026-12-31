/**
 * Fix miscategorized and misnamed products in MongoDB Atlas.
 * Idempotent: safe to re-run anytime.
 */
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const { Product } = require('../models');

const FIXES = [
  {
    sku: 'MEN-GIG-GIG-084',
    update: { category: 'T-Shirts', name: 'Gigabyte Aorus Graphic T-Shirt' },
  },
  { sku: 'TOP-BRD-BLU-162', update: { category: 'Dresses' } },
  { sku: 'TOP-BRD-GIR-163', update: { category: 'Dresses' } },
  { sku: 'TOP-BRD-GRA-164', update: { category: 'Dresses' } },
  { sku: 'TOP-BRD-SHO-165', update: { category: 'Dresses' } },
  { sku: 'TOP-BRD-TAR-166', update: { category: 'Dresses' } },
  { sku: 'WOM-BRD-MAR-181', update: { category: 'Outerwear' } },
  {
    sku: 'WOM-BRD-DRE-180',
    update: {
      name: 'Pea-Print Midi Dress',
      description: 'Comfortable casual midi dress with a classic polka/pea print pattern for everyday wear.',
    },
  },
  { sku: 'HOX-ACC-021', update: { category: 'Bags' } },
  { sku: 'HOX-ACC-022', update: { category: 'Footwear' } },
  { sku: 'HOX-ACC-024', update: { category: 'Bags' } },
];

async function main() {
  await mongoose.connect(process.env.MONGO_URI, {
    dbName: process.env.MONGO_DB || 'ecom_ai',
    serverSelectionTimeoutMS: 7000,
  });

  let modified = 0;
  for (const fix of FIXES) {
    const res = await Product.updateOne({ sku: fix.sku }, { $set: fix.update });
    modified += res.modifiedCount;
    console.log(`${fix.sku}: matched=${res.matchedCount}, modified=${res.modifiedCount}`);
  }

  const categories = await Product.distinct('category');
  console.log(`Done. Updated ${modified} products. Active categories:`, categories);
  await mongoose.disconnect();
}

main().catch(err => {
  console.error('Fix failed:', err.message);
  process.exit(1);
});
