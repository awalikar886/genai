require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { User, Product } = require('./models');

const V = (...pairs) =>
  pairs.map(([name, colorHex]) => ({ variantId: name, name, colorHex }));

const LEGACY_VARIANT_NAMES = ['Obsidian', 'Warm Umber', 'Raw Cream', 'Sandstone'];

const P = (name, sku, category, price, rating, stock, description, tags, image, variants) => ({
  name,
  sku,
  brand: 'THE HOX',
  category,
  price,
  rating,
  stock,
  description,
  tags,
  image,
  variants,
});

const products = [
  P(
    'HOX Atelier Wool Trench Coat',
    'HOX-OUT-001',
    'Outerwear',
    8990,
    4.8,
    18,
    'Double-breasted brushed Italian wool-blend trench with storm flap, structured shoulders, and horn buttons.',
    ['trench', 'wool', 'outerwear', 'coat', 'winter'],
    'https://images.unsplash.com/photo-1539533018447-63fcce2678e3?auto=format&fit=crop&w=700&q=80',
    V(['Camel', '#C19A6B'], ['Obsidian', '#141414'], ['Charcoal', '#2E3033'], ['Raw Cream', '#F3EDE3'])
  ),
  P(
    'Cropped Distressed Leather Moto Jacket',
    'HOX-OUT-002',
    'Outerwear',
    11490,
    4.9,
    12,
    'Full-grain washed lambskin biker jacket with matte gunmetal zippers and quilted satin lining.',
    ['leather', 'jacket', 'biker', 'outerwear'],
    'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=700&q=80',
    V(['Obsidian', '#141414'], ['Espresso', '#3B251A'], ['Oxblood', '#541E22'])
  ),
  P(
    'Structured Twill Field Jacket',
    'HOX-OUT-003',
    'Outerwear',
    5490,
    4.6,
    24,
    'Heavyweight 420gsm cotton twill utility jacket with concealed snap placket and bellows chest pockets.',
    ['jacket', 'utility', 'cotton', 'outerwear'],
    'https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=700&q=80',
    V(['Olive Drab', '#4F5D3B'], ['Sandstone', '#D6C5AE'], ['Warm Umber', '#78543B'], ['Obsidian', '#141414'])
  ),
  P(
    'Tailored Double-Breasted Blazer',
    'HOX-OUT-004',
    'Outerwear',
    7290,
    4.7,
    15,
    'Architectural boxy-fit blazer cut from breathable tropical wool with peaked lapels and welt pockets.',
    ['blazer', 'tailored', 'formal', 'outerwear'],
    'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=700&q=80',
    V(['Midnight Navy', '#1B263B'], ['Charcoal', '#2E3033'], ['Stone', '#B8B0A4'], ['Obsidian', '#141414'])
  ),
  P(
    '520GSM Heavyweight Boxy Hoodie',
    'HOX-HOD-005',
    'Hoodies',
    3490,
    4.8,
    38,
    'Drop-shoulder French terry hoodie garment-dyed in deep studio charcoal with double-layered hood.',
    ['hoodie', 'streetwear', 'heavyweight', 'oversized'],
    'https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=700&q=80',
    V(['Studio Charcoal', '#2B2B2D'], ['Obsidian', '#141414'], ['Ash Heather', '#9CA3AF'], ['Raw Cream', '#F3EDE3'])
  ),
  P(
    'Geometric Patterned Long Coat',
    'HOX-HOD-006',
    'Outerwear',
    3290,
    4.5,
    32,
    'Statement autumn-weight tailored long coat featuring an abstract rust, brown, and charcoal geometric pattern.',
    ['coat', 'patterned', 'outerwear', 'autumn', 'editorial'],
    'https://images.unsplash.com/photo-1578632292335-df3abbb0d586?auto=format&fit=crop&w=700&q=80',
    V(['Washed Slate', '#4A5568'], ['Warm Umber', '#78543B'], ['Faded Black', '#222222'], ['Sage', '#7D8B74'])
  ),
  P(
    'Maneki Graphic Cotton T-Shirt',
    'HOX-HOD-007',
    'T-Shirts',
    4190,
    4.6,
    25,
    'Relaxed beige cotton crew-neck tee featuring a bold cobalt blue lucky-cat graphic print on the front.',
    ['t-shirt', 'graphic', 'cat', 'casual', 'streetwear'],
    'https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=700&q=80',
    V(['Raw Cream', '#F3EDE3'], ['Oatmeal', '#D8CBB8'], ['Cocoa', '#5C4033'], ['Obsidian', '#141414'])
  ),
  P(
    'Brushed Fleece Crewneck Sweatshirt',
    'HOX-HOD-008',
    'Hoodies',
    3790,
    4.4,
    29,
    'Soft brushed cotton-fleece crewneck sweatshirt in optic white with ribbed collar, cuffs, and hem.',
    ['sweatshirt', 'fleece', 'crewneck', 'white', 'basics'],
    'https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?auto=format&fit=crop&w=700&q=80',
    V(['Ivory', '#EAE4DA'], ['Forest Moss', '#354A39'], ['Charcoal', '#2E3033'])
  ),
  P(
    'Crisp Poplin Architectural Shirt',
    'HOX-SHT-009',
    'Shirts',
    2890,
    4.6,
    42,
    'High-density organic cotton poplin button-down with elongated cuffs and hidden mother-of-pearl buttons.',
    ['shirt', 'poplin', 'minimal', 'cotton'],
    'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=700&q=80',
    V(['Optic White', '#F8F7F4'], ['Powder Blue', '#A4B8C9'], ['Obsidian', '#141414'])
  ),
  P(
    'Relaxed Linen Atelier Overshirt',
    'HOX-SHT-010',
    'Shirts',
    3390,
    4.5,
    30,
    'Breathable Belgian flax linen overshirt cut for effortless layering across warm and transitional seasons.',
    ['shirt', 'linen', 'overshirt', 'summer'],
    'https://images.unsplash.com/photo-1434389677669-e08b4cac3105?auto=format&fit=crop&w=700&q=80',
    V(['Natural Flax', '#D9CCB8'], ['Sage Green', '#82917A'], ['Terracotta', '#A45A3F'], ['Raw Cream', '#F3EDE3'])
  ),
  P(
    'Satin Drape Camp-Collar Shirt',
    'HOX-SHT-011',
    'Shirts',
    3190,
    4.7,
    22,
    'Fluid matte-satin camp-collar shirt with relaxed drape and clean straight hem.',
    ['shirt', 'satin', 'camp collar', 'evening'],
    'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=700&q=80',
    V(['Champagne', '#E5D3B3'], ['Obsidian', '#141414'], ['Burgundy', '#5E2129'])
  ),
  P(
    'Monochrome Runway Silk Blouse',
    'HOX-SHT-012',
    'Shirts',
    4490,
    4.8,
    16,
    'Tailored crepe-de-chine shirt with pleated back yoke and sculptural collar line.',
    ['shirt', 'silk', 'runway', 'luxury'],
    'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=700&q=80',
    V(['Pearl Ivory', '#F5EFE6'], ['Obsidian', '#141414'], ['Warm Taupe', '#9B8573'])
  ),
  P(
    '300GSM Studio Boxy Tee',
    'HOX-TEE-013',
    'T-Shirts',
    1690,
    4.7,
    65,
    'Combed Japanese-jersey heavyweight t-shirt with thick 1.2-inch collar rib and relaxed boxy silhouette.',
    ['t-shirt', 'tee', 'heavyweight', 'basics'],
    'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=700&q=80',
    V(['Chalk White', '#F4F1EA'], ['Obsidian', '#141414'], ['Warm Umber', '#78543B'], ['Slate Grey', '#5E646E'])
  ),
  P(
    'Vintage Washed Graphite Tee',
    'HOX-TEE-014',
    'T-Shirts',
    1890,
    4.5,
    54,
    'Pigment-dyed cotton jersey tee with soft vintage handfeel and dropped shoulder seams.',
    ['t-shirt', 'vintage', 'graphite', 'streetwear'],
    'https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?auto=format&fit=crop&w=700&q=80',
    V(['Graphite', '#36383B'], ['Washed Moss', '#556052'], ['Obsidian', '#141414'])
  ),
  P(
    'Atelier Essential Multipack Tees',
    'HOX-TEE-015',
    'T-Shirts',
    2490,
    4.6,
    48,
    'Curated monochrome capsule tee engineered with pre-shrunk organic cotton and double-needle hem.',
    ['t-shirt', 'capsule', 'cotton', 'minimal'],
    'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?auto=format&fit=crop&w=700&q=80',
    V(['Obsidian', '#141414'], ['Raw Cream', '#F3EDE3'], ['Sandstone', '#D6C5AE'])
  ),
  P(
    'Obsidian Longline Street Tee',
    'HOX-TEE-016',
    'T-Shirts',
    1990,
    4.4,
    40,
    'Slightly elongated hem silhouette in breathable Supima cotton jersey.',
    ['t-shirt', 'obsidian', 'supima', 'streetwear'],
    'https://images.unsplash.com/photo-1618354691373-d851c5c3a990?auto=format&fit=crop&w=700&q=80',
    V(['Obsidian', '#141414'], ['Ash Stone', '#8A857E'], ['Deep Navy', '#1B2432'])
  ),
  P(
    'Selvedge Wide-Leg Denim',
    'HOX-DNM-017',
    'Denim & Trousers',
    4590,
    4.8,
    28,
    '14oz raw Japanese selvedge denim cut in a clean wide-leg drape with antique copper rivets.',
    ['denim', 'jeans', 'wide-leg', 'selvedge'],
    'https://images.unsplash.com/photo-1542272604-787c3835535d?auto=format&fit=crop&w=700&q=80',
    V(['Raw Indigo', '#1D2D44'], ['Vintage Blue', '#5A7696'], ['Washed Black', '#222426'])
  ),
  P(
    'Pleated Wool Tailored Trousers',
    'HOX-DNM-018',
    'Denim & Trousers',
    4890,
    4.7,
    24,
    'Double-pleated high-rise tailored trousers with crisp central crease and horn waist tab.',
    ['trousers', 'pleated', 'tailored', 'formal'],
    'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=700&q=80',
    V(['Charcoal', '#2E3033'], ['Sandstone', '#D6C5AE'], ['Obsidian', '#141414'], ['Espresso', '#3B251A'])
  ),
  P(
    'Editorial Capsule Co-Ord Set',
    'HOX-DNM-019',
    'Denim & Trousers',
    6490,
    4.6,
    19,
    'Matched contemporary silhouette tailored for effortless day-to-evening styling.',
    ['co-ord', 'set', 'editorial', 'fashion'],
    'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=700&q=80',
    V(['Warm Umber', '#78543B'], ['Raw Cream', '#F3EDE3'], ['Obsidian', '#141414'])
  ),
  P(
    'Minimalist Everyday Wardrobe Edit',
    'HOX-DNM-020',
    'Denim & Trousers',
    3990,
    4.5,
    33,
    'Relaxed straight-cut cotton-twill trousers with tonal drawcord waist and deep welt pockets.',
    ['trousers', 'twill', 'minimal', 'casual'],
    'https://images.unsplash.com/photo-1562157873-818bc0726f68?auto=format&fit=crop&w=700&q=80',
    V(['Khaki Twill', '#B5A184'], ['Olive', '#4F5D3B'], ['Obsidian', '#141414'])
  ),
  P(
    'Sculpted Leather Crossbody Bag',
    'HOX-ACC-021',
    'Bags',
    5290,
    4.8,
    20,
    'Architectural vegetable-tanned calfskin crossbody bag with brushed brass clasp and suede lining.',
    ['bag', 'leather', 'crossbody', 'accessories'],
    'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=700&q=80',
    V(['Cognac Tan', '#8B4F2B'], ['Obsidian', '#141414'], ['Espresso', '#3D281D'])
  ),
  P(
    'Low-Top Atelier Leather Sneakers',
    'HOX-ACC-022',
    'Footwear',
    6890,
    4.7,
    26,
    'Hand-lasted Italian nappa leather court sneakers with tonal Margom cupsole and waxed cotton laces.',
    ['sneakers', 'footwear', 'leather', 'shoes'],
    'https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=700&q=80',
    V(['Chalk White', '#F4F1EA'], ['Obsidian', '#141414'], ['Suede Taupe', '#A89882'])
  ),
  P(
    'Curated Capsule Rack Look',
    'HOX-ACC-023',
    'Accessories',
    2990,
    4.5,
    35,
    'Complete monochrome capsule edit pairing heather-grey cotton lounge trousers, an obsidian heavyweight tee, white court sneakers, and a minimalist steel watch.',
    ['capsule', 'outfit', 'minimal', 'streetwear'],
    'https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&w=700&q=80',
    []
  ),
  P(
    'HOX Heritage Garment Tote',
    'HOX-ACC-024',
    'Bags',
    3590,
    4.6,
    30,
    'Heavy waxed canvas & leather-trimmed oversized studio tote built for daily carry.',
    ['tote', 'bag', 'canvas', 'accessories'],
    'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=700&q=80',
    V(['Waxed Olive', '#4B5340'], ['Natural Canvas', '#E6DEC8'], ['Obsidian', '#141414'])
  ),
];

async function seedData(reset = false) {
  if (reset) await Product.deleteMany({});
  const seeded = products.map(p => ({ ...p, variants: [] }));
  if (reset || (await Product.countDocuments()) === 0) {
    await Product.insertMany(seeded);
  } else {
    // Fix HOX-ACC-023 mismatched scarf description/tags and clear unbacked placeholder variants on single-photo seeded items
    const existing = await Product.find({ sku: /^HOX-/ }).select('sku description variants');
    for (const doc of existing) {
      const match = products.find(p => p.sku === doc.sku);
      if (!match) continue;
      const updates = {};

      if (doc.sku === 'HOX-ACC-023' && /merino-cashmere blend scarf/i.test(doc.description || '')) {
        updates.description = match.description;
        updates.tags = match.tags;
      }

      const vars = doc.variants || [];
      const hasVariantImages = vars.some(v => Boolean(v.image));
      const names = vars.map(v => v.name);
      const isOldAcc023 =
        doc.sku === 'HOX-ACC-023' &&
        names.length === 3 &&
        names[0] === 'Sandstone' &&
        names[1] === 'Camel' &&
        names[2] === 'Heather Grey';
      const isLegacyOrOldSeed =
        isOldAcc023 ||
        (names.length === LEGACY_VARIANT_NAMES.length && LEGACY_VARIANT_NAMES.every((n, i) => names[i] === n)) ||
        (names.length === match.variants.length && match.variants.every((mv, i) => names[i] === mv.name));

      if (!hasVariantImages && isLegacyOrOldSeed && vars.length > 0) {
        updates.variants = [];
      }

      if (Object.keys(updates).length) {
        await Product.updateOne({ _id: doc._id }, { $set: updates });
      }
    }
  }
  if (!(await User.findOne({ email: 'admin@shop.com' }))) {
    await User.create({
      name: 'Admin',
      email: 'admin@shop.com',
      password: await bcrypt.hash('admin123', 10),
      role: 'admin',
    });
  }
  return products.length;
}

module.exports = { seedData, products };

if (require.main === module) {
  (async () => {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/ecom_ai');
    console.log(`Seeded ${await seedData(true)} clothing products. Admin login: admin@shop.com / admin123`);
    process.exit(0);
  })().catch(e => {
    console.error('Seed failed:', e.message);
    process.exit(1);
  });
}
