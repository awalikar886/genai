/**
 * Upsert curated editorial fashion products (from seed.js) plus Myntra-style
 * everyday Indian casual shirts into MongoDB Atlas.
 *
 * Uses SKU upserts so it is safe and idempotent to re-run, and leaves
 * `variants: []` on single-photo products to avoid unbacked color swatches.
 *
 * Usage:
 *   node scripts/seedCuratedFashion.js
 */

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const { Product } = require('../models');
const { products: seedProducts } = require('../seed');

const CASUAL_SHIRTS = [
  {
    name: 'Pure Cotton Casual Shirt — Jet Black',
    sku: 'IND-SHT-101',
    brand: 'Roadster',
    category: 'Shirts',
    price: 604,
    rating: 4.3,
    stock: 46,
    description:
      'Everyday slim-fit pure cotton casual shirt with spread collar, roll-up sleeves, and curved hem in solid jet black.',
    tags: ['shirt', 'casual', 'cotton', 'black', 'solid', 'mens'],
    image: 'https://images.unsplash.com/photo-1603252109303-2751441dd157?auto=format&fit=crop&w=700&q=80',
  },
  {
    name: 'Men Cotton Slim-Fit Casual Shirt — Charcoal',
    sku: 'IND-SHT-102',
    brand: 'Roadster',
    category: 'Shirts',
    price: 664,
    rating: 4.2,
    stock: 52,
    description:
      'Breathable garment-washed cotton button-down with buttoned cuffs and subtle tonal stitching for effortless daily wear.',
    tags: ['shirt', 'casual', 'cotton', 'charcoal', 'slim fit', 'mens'],
    image: 'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?auto=format&fit=crop&w=700&q=80',
  },
  {
    name: 'Classic Plaid Casual Flannel Shirt',
    sku: 'IND-SHT-103',
    brand: 'Mast & Harbour',
    category: 'Shirts',
    price: 632,
    rating: 4.2,
    stock: 38,
    description:
      'Soft brushed cotton-twill checked casual shirt featuring classic tartan plaid, single chest pocket, and relaxed fit.',
    tags: ['shirt', 'checked', 'plaid', 'flannel', 'casual', 'mens'],
    image: 'https://images.unsplash.com/photo-1598033129183-c4f50c736f10?auto=format&fit=crop&w=700&q=80',
  },
  {
    name: 'Boxy Tartan Overshirt — Forest & Sand',
    sku: 'IND-SHT-104',
    brand: 'R.Code by The Roadster',
    category: 'Shirts',
    price: 599,
    rating: 4.7,
    stock: 29,
    description:
      'Contemporary boxy-fit checked casual shirt built for layering over crisp white tees, cut from heavyweight brushed twill.',
    tags: ['shirt', 'boxy', 'checked', 'overshirt', 'streetwear', 'mens'],
    image: 'https://images.unsplash.com/photo-1607345366928-199ea26cfe3e?auto=format&fit=crop&w=700&q=80',
  },
  {
    name: 'Slim-Fit Checked Flannel Shirt — Mono',
    sku: 'IND-SHT-105',
    brand: 'THE BEAR HOUSE',
    category: 'Shirts',
    price: 998,
    rating: 4.4,
    stock: 34,
    description:
      'Tailored monochrome checked flannel shirt with soft peached finish, mitered cuffs, and clean button placket.',
    tags: ['shirt', 'flannel', 'checked', 'monochrome', 'slim fit', 'mens'],
    image: 'https://images.unsplash.com/photo-1589310243389-96a5483213a8?auto=format&fit=crop&w=700&q=80',
  },
  {
    name: 'Deep Navy Solid Oxford Shirt',
    sku: 'IND-SHT-106',
    brand: 'Roadster',
    category: 'Shirts',
    price: 749,
    rating: 4.5,
    stock: 41,
    description:
      'Crisp navy blue cotton oxford shirt with structured collar and clean single chest pocket — easy to dress up or down.',
    tags: ['shirt', 'oxford', 'navy', 'solid', 'smart casual', 'mens'],
    image: 'https://images.unsplash.com/photo-1620012253295-c15cc3e65df4?auto=format&fit=crop&w=700&q=80',
  },
  {
    name: 'Washed Maroon Layering Overshirt',
    sku: 'IND-SHT-107',
    brand: 'Highlander',
    category: 'Shirts',
    price: 899,
    rating: 4.3,
    stock: 27,
    description:
      'Relaxed burgundy-maroon cotton twill shirt designed to wear open over a crew-neck tee or buttoned solo.',
    tags: ['shirt', 'maroon', 'burgundy', 'overshirt', 'casual', 'mens'],
    image: 'https://images.unsplash.com/photo-1603252109612-24fa03d145c8?auto=format&fit=crop&w=700&q=80',
  },
  {
    name: 'Vertical Striped Button-Down Shirt',
    sku: 'IND-SHT-108',
    brand: 'WROGN',
    category: 'Shirts',
    price: 1199,
    rating: 4.4,
    stock: 31,
    description:
      'Fine yarn-dyed pinstripe cotton shirt with button-down collar and tailored silhouette for smart-casual evenings.',
    tags: ['shirt', 'striped', 'pinstripe', 'button-down', 'smart casual', 'mens'],
    image: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=700&q=80',
  },
  {
    name: 'Espresso Brown Twill Casual Shirt',
    sku: 'IND-SHT-109',
    brand: 'Urbano Fashion',
    category: 'Shirts',
    price: 849,
    rating: 4.3,
    stock: 36,
    description:
      'Earthy espresso-brown cotton twill casual shirt with soft garment wash, spread collar, and double-needle seam detailing.',
    tags: ['shirt', 'brown', 'espresso', 'twill', 'casual', 'mens'],
    image: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=700&q=80',
  },
  {
    name: 'Crisp White Everyday Linen-Blend Shirt',
    sku: 'IND-SHT-110',
    brand: 'Mast & Harbour',
    category: 'Shirts',
    price: 949,
    rating: 4.6,
    stock: 44,
    description:
      'Lightweight linen-cotton blend shirt tailored for humid days with breathable weave and relaxed straight hem.',
    tags: ['shirt', 'white', 'linen', 'summer', 'casual', 'mens'],
    image: 'https://images.unsplash.com/photo-1621072156002-e2fccdc0b176?auto=format&fit=crop&w=700&q=80',
  },
];

async function verifyImageUrl(url) {
  try {
    const res = await fetch(url, { method: 'HEAD' });
    return res.ok;
  } catch {
    return false;
  }
}

async function main() {
  const uri = process.env.MONGO_URI || process.env.MONGO_URL;
  if (!uri) throw new Error('MONGO_URI is not configured in backend/.env');

  const curated = [
    ...seedProducts.map(p => ({ ...p, images: p.image ? [p.image] : [], variants: [] })),
    ...CASUAL_SHIRTS.map(p => ({ ...p, images: [p.image], variants: [] })),
  ];

  // Verify every image URL returns HTTP 200 before writing to Atlas
  const checks = await Promise.all(
    curated.map(async p => ({ product: p, ok: await verifyImageUrl(p.image) }))
  );
  const valid = checks.filter(c => c.ok).map(c => c.product);
  const skipped = checks.filter(c => !c.ok).map(c => `${c.product.sku} (${c.product.name})`);
  if (skipped.length) {
    console.warn('Skipped products with unreachable images:', skipped);
  }

  await mongoose.connect(uri, {
    dbName: process.env.MONGO_DB || 'ecom_ai',
    serverSelectionTimeoutMS: 7000,
  });

  const ops = valid.map(doc => ({
    updateOne: {
      filter: { sku: doc.sku },
      update: { $set: doc },
      upsert: true,
    },
  }));

  const result = await Product.bulkWrite(ops, { ordered: false });
  const total = await Product.countDocuments();
  console.log(
    `Curated import complete: ${result.upsertedCount} inserted, ${result.modifiedCount} updated, ${total} total products in Atlas.`
  );
  await mongoose.disconnect();
}

main().catch(err => {
  console.error('Curated import failed:', err.message);
  process.exit(1);
});
