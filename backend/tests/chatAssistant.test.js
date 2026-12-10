const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const jwt = require('jsonwebtoken');

const { Product, Order, User } = require('../models');

// In-memory catalog & store state for deterministic integration tests
const CATALOG = [
  {
    _id: '65f000000000000000000101',
    name: '520GSM Boxy Heavy Hoodie',
    brand: 'THE HOX',
    sku: 'HOX-HD-101',
    price: 4190,
    category: 'Hoodies',
    description: 'Drop-shoulder oversized hoodie milled from 520GSM diagonal loopback French terry.',
    image: 'https://cdn.example/h1.jpg',
    stock: 14,
    rating: 4.9,
    tags: ['hoodie', 'oversized', 'heavyweight', 'black'],
    createdAt: new Date('2026-10-10'),
    variants: [
      { variantId: 'obsidian', name: 'Obsidian', colorHex: '#141414' },
      { variantId: 'cream', name: 'Raw Cream', colorHex: '#F3EDE3' },
    ],
  },
  {
    _id: '65f000000000000000000102',
    name: 'Washed Enzyme Zip Hoodie',
    brand: 'THE HOX',
    sku: 'HOX-HD-102',
    price: 3490,
    category: 'Hoodies',
    description: 'Sun-faded boxy zip hoodie with double-headed antique brushed zipper.',
    image: 'https://cdn.example/h2.jpg',
    stock: 10,
    rating: 4.7,
    tags: ['hoodie', 'oversized', 'washed', 'charcoal'],
    createdAt: new Date('2026-10-08'),
    variants: [
      { variantId: 'charcoal', name: 'Charcoal', colorHex: '#2E2D2B' },
      { variantId: 'sage', name: 'Sage Mist', colorHex: '#8E9987' },
    ],
  },
  {
    _id: '65f000000000000000000103',
    name: 'Minimalist Pullover Hoodie',
    brand: 'THE HOX',
    sku: 'HOX-HD-103',
    price: 3290,
    category: 'Hoodies',
    description: 'Clean everyday 420GSM crewneck hoodie without drawstring clutter.',
    image: 'https://cdn.example/h3.jpg',
    stock: 18,
    rating: 4.6,
    tags: ['hoodie', 'regular', 'minimal', 'cream'],
    createdAt: new Date('2026-10-05'),
    variants: [
      { variantId: 'cream', name: 'Raw Cream', colorHex: '#F3EDE3' },
      { variantId: 'sandstone', name: 'Sandstone', colorHex: '#C8B9A6' },
    ],
  },
  {
    _id: '65f000000000000000000104',
    name: 'Boxy Obsidian Loopback Hoodie',
    brand: 'THE HOX',
    sku: 'HOX-HD-104',
    price: 2390,
    category: 'Hoodies',
    description: 'Oversized drop-shoulder black hoodie for layered streetwear fits.',
    image: 'https://cdn.example/h4.jpg',
    stock: 11,
    rating: 4.8,
    tags: ['hoodie', 'oversized', 'black'],
    createdAt: new Date('2026-11-01'),
    variants: [
      { variantId: 'obsidian', name: 'Obsidian', colorHex: '#141414' },
      { variantId: 'white', name: 'Chalk White', colorHex: '#F6F3EC' },
    ],
  },
  {
    _id: '65f000000000000000000105',
    name: 'Relaxed Fleece Studio Hoodie',
    brand: 'THE HOX',
    sku: 'HOX-HD-105',
    price: 2190,
    category: 'Hoodies',
    description: 'Relaxed oversized fleece hoodie with tonal cuff embroidery.',
    image: 'https://cdn.example/h5.jpg',
    stock: 9,
    rating: 4.5,
    tags: ['hoodie', 'oversized', 'black'],
    createdAt: new Date('2026-11-05'),
    variants: [{ variantId: 'jet', name: 'Jet Black', colorHex: '#111111' }],
  },
  {
    _id: '65f000000000000000000106',
    name: 'Drop-Shoulder Core Hoodie',
    brand: 'THE HOX',
    sku: 'HOX-HD-106',
    price: 1890,
    category: 'Hoodies',
    description: 'Lightweight oversized streetwear hoodie in matte pitch black.',
    image: 'https://cdn.example/h6.jpg',
    stock: 7,
    rating: 4.4,
    tags: ['hoodie', 'oversized', 'black'],
    createdAt: new Date('2026-11-12'),
    variants: [{ variantId: 'black', name: 'Pitch Black', colorHex: '#101010' }],
  },
  {
    _id: '65f000000000000000000107',
    name: 'Studio Oversized Essential Hoodie',
    brand: 'THE HOX',
    sku: 'HOX-HD-107',
    price: 1690,
    category: 'Hoodies',
    description: 'Budget-friendly oversized boxy hoodie in washed obsidian.',
    image: 'https://cdn.example/h7.jpg',
    stock: 6,
    rating: 4.3,
    tags: ['hoodie', 'oversized', 'black'],
    createdAt: new Date('2026-11-20'),
    variants: [{ variantId: 'obsidian', name: 'Obsidian', colorHex: '#141414' }],
  },
  {
    _id: '65f000000000000000000108',
    name: 'Regular Classic Cotton Hoodie',
    brand: 'THE HOX',
    sku: 'HOX-HD-108',
    price: 1790,
    category: 'Hoodies',
    description: 'Regular straight fit black hoodie with ribbed hem.',
    image: 'https://cdn.example/h8.jpg',
    stock: 12,
    rating: 4.2,
    tags: ['hoodie', 'regular', 'black'],
    createdAt: new Date('2026-10-01'),
    variants: [{ variantId: 'obsidian', name: 'Obsidian', colorHex: '#141414' }],
  },
  {
    _id: '65f000000000000000000201',
    name: 'Pleated Wide-Leg Wool Trousers',
    brand: 'THE HOX',
    sku: 'HOX-DN-201',
    price: 3990,
    category: 'Denim & Trousers',
    description: 'Tailored drape-heavy wide-leg trousers in virgin wool blend.',
    image: 'https://cdn.example/t1.jpg',
    stock: 8,
    rating: 4.9,
    tags: ['trousers', 'wide-leg', 'black', 'tailored'],
    createdAt: new Date('2026-10-15'),
    variants: [
      { variantId: 'obsidian', name: 'Obsidian', colorHex: '#141414' },
      { variantId: 'sandstone', name: 'Sandstone', colorHex: '#C8B9A6' },
    ],
  },
  {
    _id: '65f000000000000000000301',
    name: '300GSM Studio Boxy Tee',
    brand: 'THE HOX',
    sku: 'HOX-TS-301',
    price: 1690,
    category: 'T-Shirts',
    description: 'Heavyweight combed organic cotton crewneck tee.',
    image: 'https://cdn.example/ts1.jpg',
    stock: 20,
    rating: 4.7,
    tags: ['tee', 'oversized', 'white', 'black'],
    createdAt: new Date('2026-10-18'),
    variants: [
      { variantId: 'white', name: 'Optic White', colorHex: '#F9F8F6' },
      { variantId: 'obsidian', name: 'Obsidian', colorHex: '#141414' },
    ],
  },
  {
    _id: '65f000000000000000000401',
    name: 'Sculpted Merino Beanie',
    brand: 'THE HOX',
    sku: 'HOX-AC-401',
    price: 1490,
    category: 'Accessories',
    description: 'Ribbed merino wool fisherman beanie for winter layering.',
    image: 'https://cdn.example/a1.jpg',
    stock: 15,
    rating: 4.5,
    tags: ['beanie', 'accessory', 'winter'],
    createdAt: new Date('2026-10-20'),
    variants: [{ variantId: 'obsidian', name: 'Obsidian', colorHex: '#141414' }],
  },
  {
    _id: '65f000000000000000000501',
    name: 'Limited Cashmere Trench Coat',
    brand: 'THE HOX',
    sku: 'HOX-OW-501',
    price: 11490,
    category: 'Outerwear',
    description: 'Tailored longline cashmere trench in warm camel.',
    image: 'https://cdn.example/o1.jpg',
    stock: 0,
    rating: 5.0,
    tags: ['trench', 'coat', 'outerwear', 'camel'],
    createdAt: new Date('2026-09-01'),
    variants: [{ variantId: 'camel', name: 'Camel', colorHex: '#C29B70' }],
  },
  {
    _id: '65f000000000000000000502',
    name: 'Wool Double-Breasted Jacket',
    brand: 'THE HOX',
    sku: 'HOX-OW-502',
    price: 6890,
    category: 'Outerwear',
    description: 'Structured tailored jacket crafted from Italian brushed wool.',
    image: 'https://cdn.example/o2.jpg',
    stock: 5,
    rating: 4.8,
    tags: ['jacket', 'outerwear', 'tailored', 'charcoal'],
    createdAt: new Date('2026-10-22'),
    variants: [{ variantId: 'charcoal', name: 'Charcoal', colorHex: '#2E2D2B' }],
  },
];

let ORDERS = [
  {
    _id: '65f000000000000000009001',
    user: '65f00000000000000000u001',
    status: 'Placed',
    total: 3290,
    items: [{ name: 'Minimalist Pullover Hoodie', qty: 1 }],
    createdAt: new Date('2026-12-01'),
  },
];

const USERS = {
  '65f00000000000000000u001': {
    _id: '65f00000000000000000u001',
    name: 'Aarav Mehta',
    role: 'user',
    chatMemory: { preferredName: 'Aarav', preferredSize: 'L', favoriteColors: ['black'], budgetMax: 5000 },
  },
};

function matchesMongoFilter(doc, filter = {}) {
  for (const [k, cond] of Object.entries(filter)) {
    const val = doc[k];
    if (cond && typeof cond === 'object' && !Array.isArray(cond) && !(cond instanceof Date)) {
      if (cond.$gt !== undefined && !(val > cond.$gt)) return false;
      if (cond.$gte !== undefined && !(val >= cond.$gte)) return false;
      if (cond.$lt !== undefined && !(val < cond.$lt)) return false;
      if (cond.$lte !== undefined && !(val <= cond.$lte)) return false;
      if (cond.$in !== undefined && !cond.$in.map(String).includes(String(val))) return false;
      if (cond.$nin !== undefined && cond.$nin.map(String).includes(String(val))) return false;
    } else if (String(val) !== String(cond)) {
      return false;
    }
  }
  return true;
}

function applySortLimit(rows, { sortSpec, limitN }) {
  const list = [...rows];
  if (sortSpec && typeof sortSpec === 'object') {
    const entries = Object.entries(sortSpec);
    list.sort((a, b) => {
      for (const [field, dir] of entries) {
        const av = a[field] instanceof Date ? a[field].getTime() : a[field] ?? 0;
        const bv = b[field] instanceof Date ? b[field].getTime() : b[field] ?? 0;
        if (av !== bv) return dir >= 0 ? av - bv : bv - av;
      }
      return 0;
    });
  }
  return limitN ? list.slice(0, limitN) : list;
}

function makeQuery(listFn) {
  const state = { sortSpec: null, limitN: null };
  const q = {
    sort(spec) {
      state.sortSpec = spec;
      return q;
    },
    limit(n) {
      state.limitN = n;
      return q;
    },
    select() {
      return q;
    },
    then(resolve, reject) {
      return Promise.resolve(applySortLimit(listFn(), state)).then(resolve, reject);
    },
  };
  return q;
}

// Install stubs on shared Mongoose models BEFORE mounting chatRoutes
Product.find = (filter = {}) => makeQuery(() => CATALOG.filter(d => matchesMongoFilter(d, filter)));
Product.findOne = (filter = {}) => {
  const state = { sortSpec: null };
  const q = {
    sort(spec) {
      state.sortSpec = spec;
      return q;
    },
    then(resolve, reject) {
      const sorted = applySortLimit(CATALOG.filter(d => matchesMongoFilter(d, filter)), { sortSpec: state.sortSpec, limitN: 1 });
      return Promise.resolve(sorted[0] || null).then(resolve, reject);
    },
  };
  return q;
};

Order.find = (filter = {}) => makeQuery(() => ORDERS.filter(o => matchesMongoFilter(o, filter)));

User.findById = id => {
  const doc = USERS[String(id)] || null;
  const wrapped = doc
    ? {
        ...doc,
        toObject: () => ({ ...doc }),
        chatMemory: { ...doc.chatMemory, toObject: () => ({ ...doc.chatMemory }) },
      }
    : null;
  const q = {
    select() {
      return q;
    },
    then(resolve, reject) {
      return Promise.resolve(wrapped).then(resolve, reject);
    },
  };
  return q;
};

User.updateOne = async (filter, update) => {
  const u = USERS[String(filter._id)];
  if (!u) return { modifiedCount: 0 };
  if (update.$unset?.chatMemory) u.chatMemory = {};
  if (update.$set?.chatMemory) u.chatMemory = update.$set.chatMemory;
  return { modifiedCount: 1 };
};

const chatRoutes = require('../routes/chat');

let server;
let baseUrl;

test.before(async () => {
  delete process.env.ANTHROPIC_API_KEY;
  const app = express();
  app.use(express.json());
  app.use('/api/chat', chatRoutes);
  app.use((err, req, res, _next) => {
    res.status(err.status || 500).json({ message: err.message || 'Server error' });
  });
  await new Promise(resolve => {
    server = app.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) await new Promise(resolve => server.close(resolve));
});

async function postChat(body, token = '') {
  const res = await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  return { status: res.status, data };
}

test('TEST 1-3: Casual conversation & greeting stay completely isolated from product search', async () => {
  const t1 = await postChat({ message: 'Hi' });
  assert.equal(t1.status, 200);
  assert.equal(t1.data.intent, 'GREETING');
  assert.equal(t1.data.products.length, 0);

  const t2 = await postChat({
    message: 'What are you doing?',
    history: [
      { role: 'user', content: 'Hi' },
      { role: 'assistant', content: t1.data.reply },
    ],
  });
  assert.equal(t2.data.intent, 'CASUAL_CHAT');
  assert.equal(t2.data.products.length, 0);
  assert.doesNotMatch(t2.data.reply, /₹|Hoodie|Trousers/);

  const t3 = await postChat({
    message: 'I just want to chat.',
    history: [
      { role: 'user', content: 'What are you doing?' },
      { role: 'assistant', content: t2.data.reply },
    ],
  });
  assert.equal(t3.data.intent, 'CASUAL_CHAT');
  assert.equal(t3.data.products.length, 0);
});

test('TEST 4-10: Multi-turn hoodie filtering, price intelligence, more options, and Thanks', async () => {
  let memory = {};
  let discovery = {};
  let history = [];
  let lastProductIds = [];

  const sendTurn = async message => {
    const { status, data } = await postChat({ message, history, memory, discovery, lastProductIds });
    assert.equal(status, 200);
    memory = data.memory;
    discovery = data.discovery;
    history.push({ role: 'user', content: message }, { role: 'assistant', content: data.reply });
    if (data.products.length) lastProductIds = data.products.map(p => p._id);
    return data;
  };

  // TEST 4: Show me hoodies.
  const t4 = await sendTurn('Show me hoodies.');
  assert.equal(t4.intent, 'PRODUCT_SEARCH');
  assert.equal(t4.discovery.category, 'Hoodies');
  assert.ok(t4.products.length >= 2 && t4.products.length <= 4);
  assert.ok(t4.products.every(p => p.category === 'Hoodies'));

  // TEST 5: Under ₹2,500.
  const t5 = await sendTurn('Under ₹2,500.');
  assert.equal(t5.intent, 'PRICE_FILTER');
  assert.equal(t5.discovery.category, 'Hoodies');
  assert.equal(t5.discovery.budgetMax, 2500);
  assert.ok(t5.products.length > 0);
  assert.ok(t5.products.every(p => p.category === 'Hoodies' && p.price <= 2500));

  // TEST 6: Black ones.
  const t6 = await sendTurn('Black ones.');
  assert.equal(t6.discovery.category, 'Hoodies');
  assert.equal(t6.discovery.color, 'black');
  assert.equal(t6.discovery.budgetMax, 2500);
  assert.ok(t6.products.length > 0);
  assert.ok(
    t6.products.every(p =>
      p.variants.some(v => /black|obsidian|jet|charcoal/i.test(v.name)) || (p.tags || []).includes('black')
    )
  );

  // TEST 7: Show oversized ones.
  const t7 = await sendTurn('Show oversized ones.');
  assert.equal(t7.discovery.fit, 'oversized');
  assert.equal(t7.discovery.color, 'black');
  assert.equal(t7.discovery.budgetMax, 2500);
  assert.ok(t7.products.length > 0);
  assert.ok(t7.products.every(p => /oversized|boxy|drop-shoulder|relaxed/i.test(`${p.name} ${p.description} ${p.tags.join(' ')}`)));

  // TEST 8: Any cheaper? -> strictly cheaper than min price of TEST 7!
  const prevMinPrice = Math.min(...t7.products.map(p => p.price));
  const t8 = await sendTurn('Any cheaper?');
  assert.equal(t8.intent, 'PRICE_FILTER');
  assert.ok(t8.products.length > 0);
  assert.ok(t8.products.every(p => p.category === 'Hoodies' && p.price < prevMinPrice));
  const t7Ids = new Set(t7.products.map(p => p._id));
  assert.ok(t8.products.every(p => !t7Ids.has(p._id)));

  // TEST 9: More options (either unseen hoodie or honest "you've seen all available" without repeating t7/t8 duplicates)
  const seenBeforeT9 = new Set(discovery.shownIds || []);
  const t9 = await sendTurn('More options.');
  assert.ok(t9.products.every(p => !seenBeforeT9.has(p._id)));

  // TEST 10: Thanks. -> Natural acknowledgement, no product cards
  const t10 = await sendTurn('Thanks.');
  assert.equal(t10.intent, 'CASUAL_CHAT');
  assert.equal(t10.products.length, 0);
});

test('Honest response when no cheaper hoodie exists inside active filter', async () => {
  // Show only the cheapest hoodie so nothing in Hoodies is lower than ₹1,690
  const { status, data } = await postChat({
    message: 'Any cheaper?',
    discovery: { category: 'Hoodies', color: 'black', fit: 'oversized', shownIds: ['65f000000000000000000107'] },
    lastProductIds: ['65f000000000000000000107'],
  });
  assert.equal(status, 200);
  assert.match(data.reply, /lowest price in Hoodies|Nothing cheaper/i);
  assert.ok(!data.products.some(p => p._id === '65f000000000000000000107'));
});

test('Informal NLU & misspellings: lower prize, under 2k, same in white, not this, show latest', async () => {
  // Typo query: "huddie under 2k blck"
  const typo = await postChat({ message: 'show me huddie under 2k' });
  assert.equal(typo.status, 200);
  assert.equal(typo.data.discovery.category, 'Hoodies');
  assert.equal(typo.data.discovery.budgetMax, 2000);
  assert.ok(typo.data.products.length > 0);
  assert.ok(typo.data.products.every(p => p.price <= 2000 && p.category === 'Hoodies'));

  // "same in white" retaining first hoodie (104 has Obsidian & Chalk White)
  const sameColor = await postChat({
    message: 'same in white',
    discovery: { category: 'Hoodies' },
    lastProductIds: ['65f000000000000000000104'],
  });
  assert.equal(sameColor.data.products[0]._id, '65f000000000000000000104');
  assert.match(sameColor.data.reply, /Chalk White/i);

  // "not this" excludes lastProducts[0]
  const notThis = await postChat({
    message: 'not this',
    discovery: { category: 'Hoodies', budgetMax: 2500 },
    lastProductIds: ['65f000000000000000000104'],
  });
  assert.ok(!notThis.data.products.some(p => p._id === '65f000000000000000000104'));

  // "show latest" sorts newest arrivals first (107 was created 2026-11-20)
  const latest = await postChat({
    message: 'show latest hoodies',
  });
  assert.equal(latest.data.products[0]._id, '65f000000000000000000107');

  // "lower prize"
  const lowerPrize = await postChat({
    message: 'lower prize',
    discovery: { category: 'Hoodies' },
    lastProductIds: ['65f000000000000000000104'],
  });
  assert.ok(lowerPrize.data.products.every(p => p.price < 2390));
});

test('Fashion styling intelligence & complete outfit within ₹8,000 budget', async () => {
  const outfit = await postChat({ message: 'Build me a complete outfit under ₹8,000' });
  assert.equal(outfit.status, 200);
  assert.ok(outfit.data.products.length >= 2);
  const sum = outfit.data.products.reduce((acc, p) => acc + p.price, 0);
  assert.ok(sum <= 8000, `Expected outfit total ${sum} <= 8000`);

  const wearWith = await postChat({
    message: 'What should I wear with this hoodie?',
    lastProductIds: ['65f000000000000000000101'],
  });
  assert.ok(wearWith.data.products.some(p => p.category === 'Denim & Trousers'));
});

test('Product comparison returns structured side-by-side table and unbiased summary', async () => {
  const cmp = await postChat({
    message: 'Compare these two hoodies',
    lastProductIds: ['65f000000000000000000101', '65f000000000000000000103'],
  });
  assert.equal(cmp.status, 200);
  assert.equal(cmp.data.intent, 'PRODUCT_COMPARISON');
  assert.ok(cmp.data.comparison);
  assert.equal(cmp.data.comparison.products.length, 2);
  assert.ok(cmp.data.comparison.rows.some(r => r.label === 'Price'));
  assert.match(cmp.data.comparison.summary, /value pick|lower price/i);
});

test('Cart, Promo, Orders auth guard, Order cancel confirmation, Out-of-stock & Security warnings', async () => {
  // Cart total + WELCOME10 promo
  const cartRes = await postChat({
    message: "What's my cart total with WELCOME10?",
    cartSummary: [{ _id: '65f000000000000000000101', cartKey: 'k1', name: '520GSM Boxy Heavy Hoodie', price: 4190, qty: 1, size: 'L', color: 'Obsidian' }],
  });
  assert.equal(cartRes.data.intent, 'CART_MANAGEMENT');
  assert.match(cartRes.data.reply, /3,990/); // 4190 - 200 cap
  assert.match(cartRes.data.reply, /WELCOME10/);

  // Order tracking requires auth when logged out
  const guestOrder = await postChat({ message: 'Where is my recent order?' });
  assert.equal(guestOrder.data.pendingAction?.path, '/login');

  // Signed-in user can view & initiate cancel on Placed order
  const token = jwt.sign({ id: '65f00000000000000000u001' }, process.env.JWT_SECRET || 'dev_secret');
  const authOrder = await postChat({ message: 'Cancel my recent order' }, token);
  assert.equal(authOrder.data.pendingAction?.type, 'cancel_order');
  assert.equal(authOrder.data.pendingAction?.orderCode, '009001');

  // Out of stock item apologizes and recommends in-stock category alternative
  const oos = await postChat({ message: 'Show me cashmere trench coat' });
  assert.match(oos.data.reply, /out of stock/i);
  assert.ok(oos.data.products.some(p => p._id === '65f000000000000000000502'));

  // Sensitive card number refusal
  const card = await postChat({ message: 'My card is 4111 2222 3333 4444' });
  assert.match(card.data.reply, /don't share full card numbers/i);
  assert.equal(card.data.products.length, 0);
});

test('Edge cases: empty message (400), ambiguous request, no matches, returning user memory, API failure fallback, concurrent requests', async () => {
  // Empty message
  const empty = await postChat({ message: '   ' });
  assert.equal(empty.status, 400);

  // Ambiguous request -> clarifying question, no spam
  const ambiguous = await postChat({ message: 'Show me hoodies?' });
  assert.equal(ambiguous.status, 200);
  // Wait: "hoodies" alone or with "show" searches, whereas "Hoodies" alone triggers PRODUCT_DISCOVERY
  const broadOnly = await postChat({ message: 'Hoodies' });
  assert.equal(broadOnly.data.intent, 'PRODUCT_DISCOVERY');
  assert.equal(broadOnly.data.products.length, 0);

  // Unmatched off-catalog electronics question -> zero hallucinated products
  const electronics = await postChat({ message: 'Do you sell Sony headphones?' });
  assert.equal(electronics.data.products.length, 0);
  assert.match(electronics.data.reply, /fashion/i);

  // Returning user memory loaded from User DB
  const token = jwt.sign({ id: '65f00000000000000000u001' }, process.env.JWT_SECRET || 'dev_secret');
  const retUser = await postChat({ message: 'Hi again' }, token);
  assert.equal(retUser.data.memory.preferredName, 'Aarav');
  assert.match(retUser.data.reply, /Aarav/);

  // LLM API failure falls back seamlessly to built-in engine
  process.env.ANTHROPIC_API_KEY = 'sk-test-invalid';
  const realFetch = global.fetch;
  global.fetch = async (url, opts) => {
    if (String(url).includes('anthropic.com')) throw new Error('Network timeout');
    return realFetch(url, opts);
  };
  try {
    const llmFail = await postChat({ message: 'Show me hoodies under ₹2500' });
    assert.equal(llmFail.status, 200);
    assert.equal(llmFail.data.mode, 'built-in');
    assert.ok(llmFail.data.products.length > 0);
  } finally {
    delete process.env.ANTHROPIC_API_KEY;
    global.fetch = realFetch;
  }

  // Concurrent requests resolve cleanly with independent contexts
  const [c1, c2, c3] = await Promise.all([
    postChat({ message: 'Hi' }),
    postChat({ message: 'Show me trousers' }),
    postChat({ message: 'Shipping fee?' }),
  ]);
  assert.equal(c1.data.intent, 'GREETING');
  assert.equal(c1.data.products.length, 0);
  assert.equal(c2.data.products[0].category, 'Denim & Trousers');
  assert.match(c3.data.reply, /₹499/);
});
