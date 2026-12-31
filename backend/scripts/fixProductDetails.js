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
  {
    sku: 'HOX-HOD-006',
    update: {
      name: 'Geometric Patterned Long Coat',
      category: 'Outerwear',
      description: 'Statement autumn-weight tailored long coat featuring an abstract rust, brown, and charcoal geometric pattern.',
      tags: ['coat', 'patterned', 'outerwear', 'autumn', 'editorial'],
    },
  },
  {
    sku: 'HOX-HOD-007',
    update: {
      name: 'Maneki Graphic Cotton T-Shirt',
      category: 'T-Shirts',
      description: 'Relaxed beige cotton crew-neck tee featuring a bold cobalt blue lucky-cat graphic print on the front.',
      tags: ['t-shirt', 'graphic', 'cat', 'casual', 'streetwear'],
    },
  },
  {
    sku: 'HOX-HOD-008',
    update: {
      name: 'Brushed Fleece Crewneck Sweatshirt',
      category: 'Hoodies',
      description: 'Soft brushed cotton-fleece crewneck sweatshirt in optic white with ribbed collar, cuffs, and hem.',
      tags: ['sweatshirt', 'fleece', 'crewneck', 'white', 'basics'],
    },
  },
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
