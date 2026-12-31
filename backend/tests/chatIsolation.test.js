const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const jwt = require('jsonwebtoken');

const { Product, Order, User, ChatSession } = require('../models');

const USERS = {
  '65f00000000000000000u001': {
    _id: '65f00000000000000000u001',
    name: 'Alice Shopper',
    email: 'alice@gmail.com',
    role: 'user',
    chatMemory: {},
  },
  '65f00000000000000000u002': {
    _id: '65f00000000000000000u002',
    name: 'Bob Shopper',
    email: 'bob@gmail.com',
    role: 'user',
    chatMemory: {},
  },
  '65f00000000000000000a001': {
    _id: '65f00000000000000000a001',
    name: 'Store Admin',
    email: 'admin@shop.com',
    role: 'admin',
    chatMemory: {},
  },
};

const PRODUCTS = [
  {
    _id: '65f000000000000000000101',
    name: 'HOX Atelier Wool Trench Coat',
    sku: 'HOX-OUT-001',
    category: 'Outerwear',
    price: 8990,
    stock: 3,
    rating: 4.8,
    description: 'Brushed wool trench coat.',
    image: 'https://cdn.example/trench.jpg',
    tags: ['trench', 'coat'],
    variants: [{ variantId: 'camel', name: 'Camel', colorHex: '#C19A6B' }],
  },
  {
    _id: '65f000000000000000000102',
    name: '520GSM Boxy Heavy Hoodie',
    sku: 'HOX-HD-101',
    category: 'Hoodies',
    price: 3990,
    stock: 0,
    rating: 4.9,
    description: 'Heavyweight oversized hoodie.',
    image: 'https://cdn.example/hoodie.jpg',
    tags: ['hoodie', 'oversized'],
    variants: [{ variantId: 'obsidian', name: 'Obsidian', colorHex: '#141414' }],
  },
];

const ORDERS = [
  {
    _id: '65f0000000000000000090a1',
    user: '65f00000000000000000u001',
    status: 'Placed',
    total: 8990,
    items: [{ name: 'HOX Atelier Wool Trench Coat', qty: 1 }],
    createdAt: new Date('2026-12-10'),
  },
  {
    _id: '65f0000000000000000090b2',
    user: '65f00000000000000000u002',
    status: 'Delivered',
    total: 3990,
    items: [{ name: '520GSM Boxy Heavy Hoodie', qty: 1 }],
    createdAt: new Date('2026-12-08'),
  },
];

const SESSIONS = new Map();

function makeListQuery(rowsFn) {
  const q = {
    sort() {
      return q;
    },
    limit() {
      return q;
    },
    select() {
      return q;
    },
    populate() {
      return q;
    },
    then(resolve, reject) {
      return Promise.resolve(rowsFn()).then(resolve, reject);
    },
  };
  return q;
}

Product.find = (filter = {}) =>
  makeListQuery(() =>
    PRODUCTS.filter(p => {
      if (filter._id?.$in) return filter._id.$in.map(String).includes(String(p._id));
      if (filter.stock?.$gt !== undefined) return p.stock > filter.stock.$gt;
      return true;
    })
  );

Product.findOne = () => makeListQuery(() => PRODUCTS[0] || null);

Order.find = (filter = {}) =>
  makeListQuery(() =>
    ORDERS.filter(o => (filter.user ? String(o.user) === String(filter.user) : true)).map(o => ({
      ...o,
      user: USERS[String(o.user)] || { name: 'Customer', email: '' },
    }))
  );

User.find = () => makeListQuery(() => Object.values(USERS));

User.findById = id => {
  const doc = USERS[String(id)] || null;
  const wrapped = doc
    ? {
        ...doc,
        toObject: () => ({ ...doc }),
        chatMemory: { ...doc.chatMemory, toObject: () => ({ ...doc.chatMemory }) },
      }
    : null;
  return {
    select() {
      return Promise.resolve(wrapped);
    },
    then(resolve, reject) {
      return Promise.resolve(wrapped).then(resolve, reject);
    },
  };
};

User.updateOne = async (filter, update) => {
  const u = USERS[String(filter._id)];
  if (!u) return { modifiedCount: 0 };
  if (update.$unset?.chatMemory) u.chatMemory = {};
  if (update.$set?.chatMemory) u.chatMemory = update.$set.chatMemory;
  return { modifiedCount: 1 };
};

ChatSession.__mocked = true;
ChatSession.findOne = async ({ user, channel }) => {
  const s = SESSIONS.get(`${user}:${channel}`);
  return s ? JSON.parse(JSON.stringify(s)) : null;
};
ChatSession.findOneAndUpdate = async ({ user, channel }, update) => {
  const key = `${user}:${channel}`;
  const existing = SESSIONS.get(key) || { user, channel, messages: [], memory: {}, discovery: {} };
  const next = { ...existing, ...(update.$set || {}) };
  SESSIONS.set(key, JSON.parse(JSON.stringify(next)));
  return next;
};

const chatRoutes = require('../routes/chat');

let server;
let baseUrl;

const signFor = id => jwt.sign({ id }, process.env.JWT_SECRET || 'dev_secret');

async function callApi(path, { method = 'GET', token, body } = {}) {
  const headers = { 'content-type': 'application/json' };
  if (token) headers.authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
}

test.before(async () => {
  delete process.env.ANTHROPIC_API_KEY;
  const app = express();
  app.use(express.json());
  app.use('/api/chat', chatRoutes);
  app.use((err, _req, res, _next) => {
    res.status(err.status || 500).json({ message: err.message || 'Server error' });
  });
  await new Promise(resolve => {
    server = app.listen(0, '127.0.0.1', () => {
      baseUrl = `http://127.0.0.1:${server.address().port}/api/chat`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) await new Promise(resolve => server.close(resolve));
});

test('Each user maintains an isolated private chat session and memory', async () => {
  const aliceToken = signFor('65f00000000000000000u001');
  const bobToken = signFor('65f00000000000000000u002');

  const r1 = await callApi('/', {
    method: 'POST',
    token: aliceToken,
    body: { message: 'My size is L and I love black hoodies' },
  });
  assert.equal(r1.status, 200);
  assert.equal(r1.data.channel, 'user');

  const aliceSession = await callApi('/session', { token: aliceToken });
  assert.equal(aliceSession.status, 200);
  assert.equal(aliceSession.data.channel, 'user');
  assert.equal(aliceSession.data.messages.length, 2);
  assert.equal(aliceSession.data.messages[0].content, 'My size is L and I love black hoodies');

  // Bob's session must be completely empty and isolated from Alice
  const bobSessionBefore = await callApi('/session', { token: bobToken });
  assert.equal(bobSessionBefore.status, 200);
  assert.equal(bobSessionBefore.data.messages.length, 0);

  await callApi('/', {
    method: 'POST',
    token: bobToken,
    body: { message: 'Where is my recent order?' },
  });

  const bobSessionAfter = await callApi('/session', { token: bobToken });
  assert.equal(bobSessionAfter.data.messages.length, 2);
  assert.equal(bobSessionAfter.data.messages[0].content, 'Where is my recent order?');

  // Clearing Alice's chat must not affect Bob's chat
  await callApi('/memory?channel=user', { method: 'DELETE', token: aliceToken });
  const aliceCleared = await callApi('/session', { token: aliceToken });
  const bobStillIntact = await callApi('/session', { token: bobToken });
  assert.equal(aliceCleared.data.messages.length, 0);
  assert.equal(bobStillIntact.data.messages.length, 2);
});

test('Admin chatbot is separate from user chatbot and restricted to admin role', async () => {
  const aliceToken = signFor('65f00000000000000000u001');
  const adminToken = signFor('65f00000000000000000a001');

  // Non-admin user cannot access admin channel
  const deniedPost = await callApi('/', {
    method: 'POST',
    token: aliceToken,
    body: { channel: 'admin', message: 'Store overview' },
  });
  assert.equal(deniedPost.status, 403);

  const deniedSession = await callApi('/session?channel=admin', { token: aliceToken });
  assert.equal(deniedSession.status, 403);

  // Admin gets Admin Copilot channel with live store stats
  const overview = await callApi('/', {
    method: 'POST',
    token: adminToken,
    body: { channel: 'admin', message: 'Give me a store & revenue summary' },
  });
  assert.equal(overview.status, 200);
  assert.equal(overview.data.channel, 'admin');
  assert.match(overview.data.reply, /Store Operations Summary/i);
  assert.match(overview.data.reply, /12,980/);

  // Admin low stock alert
  const stockRes = await callApi('/', {
    method: 'POST',
    token: adminToken,
    body: { channel: 'admin', message: 'Show low stock items' },
  });
  assert.equal(stockRes.status, 200);
  assert.equal(stockRes.data.products.length, 2);

  // Admin order status update confirmation action
  const statusUpdate = await callApi('/', {
    method: 'POST',
    token: adminToken,
    body: { channel: 'admin', message: 'Mark order #0090A1 as Shipped' },
  });
  assert.equal(statusUpdate.status, 200);
  assert.equal(statusUpdate.data.pendingAction?.type, 'admin_update_order_status');
  assert.equal(statusUpdate.data.pendingAction?.status, 'Shipped');

  // Admin session is persisted separately under admin channel
  const adminSession = await callApi('/session?channel=admin', { token: adminToken });
  assert.equal(adminSession.status, 200);
  assert.equal(adminSession.data.channel, 'admin');
  assert.equal(adminSession.data.messages.length, 6);
});
