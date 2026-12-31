/**
 * Import fashion products into MongoDB (Product collection).
 *
 * Usage:
 *   node scripts/importFashionData.js                     # Fetch live fashion items from DummyJSON
 *   node scripts/importFashionData.js --dry-run           # Preview mapped products without writing to DB
 *   node scripts/importFashionData.js --file data.json    # Import from a local JSON array
 *   node scripts/importFashionData.js --file data.csv     # Import from a local CSV file (e.g. Kaggle/Myntra)
 *   node scripts/importFashionData.js --limit 100         # Cap number of imported products
 *
 * Reads MONGO_URI (or MONGO_URL) and MONGO_DB from backend/.env.
 */

const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const { Product } = require('../models');

const DUMMYJSON_CATEGORIES = [
  { slug: 'mens-shirts', label: 'Shirts' },
  { slug: 'womens-dresses', label: 'Dresses' },
  { slug: 'tops', label: 'Tops' },
  { slug: 'mens-shoes', label: 'Footwear' },
  { slug: 'womens-shoes', label: 'Footwear' },
  { slug: 'womens-bags', label: 'Bags' },
  { slug: 'sunglasses', label: 'Eyewear' },
  { slug: 'mens-watches', label: 'Accessories' },
  { slug: 'womens-watches', label: 'Accessories' },
  { slug: 'womens-jewellery', label: 'Accessories' },
];

const USD_TO_INR = 84;

function parseArgs(argv) {
  const args = { dryRun: false, file: null, limit: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry-run') args.dryRun = true;
    else if (a === '--file' && argv[i + 1]) args.file = argv[++i];
    else if (a === '--limit' && argv[i + 1]) args.limit = Math.max(1, parseInt(argv[++i], 10));
  }
  return args;
}

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function parseCsv(text) {
  const lines = text.split(/\r?\n/).filter(l => l.trim().length > 0);
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]).map(h => h.replace(/^\uFEFF/, ''));
  return lines.slice(1).map(line => {
    const vals = parseCsvLine(line);
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = vals[idx] ?? '';
    });
    return obj;
  });
}

function normalizePrice(raw, assumeUsd = false) {
  const num = Number(String(raw ?? '').replace(/[^0-9.]/g, ''));
  if (!Number.isFinite(num) || num <= 0) return 1990;
  return Math.round(assumeUsd ? num * USD_TO_INR : num);
}

function mapDummyJsonProduct(p, categoryLabel) {
  const images = Array.isArray(p.images) ? p.images.filter(Boolean) : [];
  const primary = p.thumbnail || images[0] || '';
  const tags = Array.isArray(p.tags)
    ? [...new Set(p.tags.map(t => String(t).toLowerCase()))]
    : [];
  if (categoryLabel && !tags.includes(categoryLabel.toLowerCase())) {
    tags.push(categoryLabel.toLowerCase());
  }

  return {
    name: p.title,
    sku: p.sku || `DJ-${String(p.id).padStart(4, '0')}`,
    brand: p.brand || 'THE HOX',
    description: p.description || '',
    price: normalizePrice(p.price, true),
    category: categoryLabel || 'Apparel',
    image: primary,
    images: images.length ? images : primary ? [primary] : [],
    stock: Number.isFinite(Number(p.stock)) ? Number(p.stock) : 20,
    rating: Number.isFinite(Number(p.rating)) ? Number(Number(p.rating).toFixed(1)) : 4.2,
    tags,
    variants: [],
  };
}

function mapGenericRecord(r, idx) {
  const name =
    r.name || r.productDisplayName || r.title || r.ProductName || `Fashion Item ${idx + 1}`;
  const sku = String(r.sku || r.id || r.ProductID || `IMP-${String(idx + 1).padStart(5, '0')}`);
  const brand = r.brand || r.ProductBrand || 'THE HOX';
  const category = r.category || r.masterCategory || r.subCategory || r.articleType || 'Apparel';
  const description =
    r.description ||
    r.Description ||
    [r.baseColour, r.gender, r.usage, r.season, r.articleType].filter(Boolean).join(' · ') ||
    name;
  const price = normalizePrice(r.price ?? r.Price ?? r['Price (INR)'] ?? 2490, false);
  const image = r.image || r.imageUrl || r.link || r.thumbnail || (Array.isArray(r.images) ? r.images[0] : '') || '';
  const images = Array.isArray(r.images)
    ? r.images.filter(Boolean)
    : image
      ? [image]
      : [];
  const rawTags = Array.isArray(r.tags)
    ? r.tags
    : [category, r.subCategory, r.articleType, r.baseColour, r.gender, r.usage, r.season]
        .filter(Boolean)
        .map(t => String(t).toLowerCase());

  return {
    name,
    sku,
    brand,
    description,
    price,
    category,
    image,
    images,
    stock: Number.isFinite(Number(r.stock)) ? Number(r.stock) : 20,
    rating: Number.isFinite(Number(r.rating)) ? Number(Number(r.rating).toFixed(1)) : 4.2,
    tags: [...new Set(rawTags)],
    variants: Array.isArray(r.variants) && r.variants.length ? r.variants : [],
  };
}

async function fetchFromDummyJson(limit) {
  const collected = [];
  for (const cat of DUMMYJSON_CATEGORIES) {
    const res = await fetch(`https://dummyjson.com/products/category/${cat.slug}`);
    if (!res.ok) {
      console.warn(`Skipped ${cat.slug}: HTTP ${res.status}`);
      continue;
    }
    const data = await res.json();
    const list = Array.isArray(data.products) ? data.products : [];
    for (const item of list) {
      collected.push(mapDummyJsonProduct(item, cat.label));
      if (limit && collected.length >= limit) return collected;
    }
  }
  return collected;
}

function loadFromFile(filePath, limit) {
  const resolved = path.resolve(process.cwd(), filePath);
  const raw = fs.readFileSync(resolved, 'utf8');
  const ext = path.extname(resolved).toLowerCase();
  const rows = ext === '.csv' ? parseCsv(raw) : JSON.parse(raw);
  if (!Array.isArray(rows)) {
    throw new Error('Input file must contain a JSON array or CSV table.');
  }
  const sliced = limit ? rows.slice(0, limit) : rows;
  return sliced.map(mapGenericRecord);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const products = args.file
    ? loadFromFile(args.file, args.limit)
    : await fetchFromDummyJson(args.limit);

  console.log(`Prepared ${products.length} fashion products (${args.file ? args.file : 'DummyJSON'}).`);
  if (!products.length) return;

  if (args.dryRun) {
    console.log('Dry run — sample product:');
    console.log(JSON.stringify(products[0], null, 2));
    return;
  }

  const uri = process.env.MONGO_URI || process.env.MONGO_URL || 'mongodb://127.0.0.1:27017/ecom_ai';
  await mongoose.connect(uri, {
    dbName: process.env.MONGO_DB || 'ecom_ai',
    serverSelectionTimeoutMS: 7000,
  });

  const ops = products.map(doc => ({
    updateOne: {
      filter: { sku: doc.sku },
      update: { $set: doc },
      upsert: true,
    },
  }));

  const result = await Product.bulkWrite(ops, { ordered: false });
  console.log(
    `Import complete: ${result.upsertedCount} inserted, ${result.modifiedCount} updated, ${result.matchedCount} matched.`
  );
  await mongoose.disconnect();
}

main().catch(err => {
  console.error('Import failed:', err.message);
  process.exit(1);
});
