/**
 * Replace hand-picked Unsplash products (HOX-*, IND-*) whose photos did not
 * always match their titles/descriptions with verified real product listings
 * from Fake Store API (matched studio photos) alongside the existing 49
 * verified DummyJSON fashion items.
 */
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const { Product } = require('../models');

const USD_TO_INR = 84;

function inferCategory(title, rawCategory) {
  const t = title.toLowerCase();
  if (t.includes('backpack') || t.includes('bag')) return 'Bags';
  if (t.includes('jacket') || t.includes('coat')) return 'Outerwear';
  if (t.includes('t-shirt') || t.includes('t shirt') || t.includes('sleeve')) return 'T-Shirts';
  if (t.includes('shirt')) return 'Shirts';
  if (t.includes('dress')) return 'Dresses';
  if (rawCategory === "women's clothing") return 'Tops';
  return 'Shirts';
}

function inferTags(title, category) {
  const words = title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 3 && !['the', 'and', 'for', 'with', 'mens', 'womens'].includes(w));
  return [...new Set([category.toLowerCase(), ...words.slice(0, 6)])];
}

async function fetchFakeStoreFashion() {
  const categories = ["men's clothing", "women's clothing"];
  const collected = [];
  for (const cat of categories) {
    const res = await fetch(`https://fakestoreapi.com/products/category/${encodeURIComponent(cat)}`);
    if (!res.ok) {
      console.warn(`Skipped ${cat}: HTTP ${res.status}`);
      continue;
    }
    const items = await res.json();
    for (const p of items) {
      const category = inferCategory(p.title, cat);
      collected.push({
        name: p.title.trim(),
        sku: `FS-${String(p.id).padStart(3, '0')}`,
        brand: 'THE HOX',
        category,
        price: Math.round(Number(p.price) * USD_TO_INR),
        rating: Number(Number(p.rating?.rate || 4.2).toFixed(1)),
        stock: Math.max(12, Math.min(85, Math.round((p.rating?.count || 40) / 5))),
        description: p.description.trim(),
        tags: inferTags(p.title, category),
        image: p.image,
        images: [p.image],
        variants: [],
      });
    }
  }
  return collected;
}

async function main() {
  await mongoose.connect(process.env.MONGO_URI, {
    dbName: process.env.MONGO_DB || 'ecom_ai',
    serverSelectionTimeoutMS: 7000,
  });

  // 1. Remove hand-picked mismatched Unsplash products
  const removed = await Product.deleteMany({ sku: /^(HOX|IND)-/ });
  console.log(`Removed ${removed.deletedCount} mismatched HOX-/IND- products.`);

  // 2. Fetch and verify Fake Store API clothing products
  const items = await fetchFakeStoreFashion();
  const valid = [];
  for (const item of items) {
    try {
      const head = await fetch(item.image, { method: 'HEAD' });
      if (head.ok) valid.push(item);
      else console.warn(`Skipped unreachable image for ${item.sku}: HTTP ${head.status}`);
    } catch {
      console.warn(`Skipped unreachable image for ${item.sku}`);
    }
  }

  if (valid.length) {
    const ops = valid.map(doc => ({
      updateOne: {
        filter: { sku: doc.sku },
        update: { $set: doc },
        upsert: true,
      },
    }));
    const result = await Product.bulkWrite(ops, { ordered: false });
    console.log(`Upserted ${valid.length} verified FakeStore fashion items (inserted=${result.upsertedCount}, updated=${result.modifiedCount}).`);
  }

  const total = await Product.countDocuments();
  const cats = await Product.distinct('category');
  console.log(`Catalog clean. Total products: ${total}. Categories:`, cats);
  await mongoose.disconnect();
}

main().catch(err => {
  console.error('Replacement failed:', err.message);
  process.exit(1);
});
