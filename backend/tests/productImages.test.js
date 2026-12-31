const fs = require('fs');
const path = require('path');
const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const jwt = require('jsonwebtoken');
const sharp = require('sharp');

const { Product, User } = require('../models');

const ADMIN_ID = '65f00000000000000000a099';
const adminToken = jwt.sign({ id: ADMIN_ID }, process.env.JWT_SECRET || 'dev_secret');

const createdDocs = [];
const uploadedUrls = [];

User.findById = id => {
  const doc =
    String(id) === ADMIN_ID
      ? { _id: ADMIN_ID, name: 'Admin', email: 'admin@shop.com', role: 'admin' }
      : null;
  return {
    select() {
      return Promise.resolve(doc);
    },
    then(resolve, reject) {
      return Promise.resolve(doc).then(resolve, reject);
    },
  };
};

Product.create = async data => {
  const doc = { _id: `65f00000000000000000p00${createdDocs.length + 1}`, ...data };
  createdDocs.push(doc);
  return doc;
};

Product.findByIdAndUpdate = async (id, data) => {
  const existing = createdDocs.find(d => String(d._id) === String(id));
  if (!existing) return null;
  Object.assign(existing, data);
  return existing;
};

const productRoutes = require('../routes/products');

let server;
let baseUrl;

test.before(async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/products', productRoutes);
  app.use((err, _req, res, _next) => {
    res.status(err.status || 500).json({ message: err.message || 'Server error' });
  });
  await new Promise(resolve => {
    server = app.listen(0, '127.0.0.1', () => {
      baseUrl = `http://127.0.0.1:${server.address().port}/api/products`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) await new Promise(resolve => server.close(resolve));
  const { UPLOADS_ROOT } = require('../services/storage');
  for (const url of uploadedUrls) {
    const rel = url.replace(/^\/uploads\//, '');
    await fs.promises.rm(path.join(UPLOADS_ROOT, rel), { force: true }).catch(() => {});
  }
});

test('POST and PUT /api/products normalize multiple deduplicated images and cover image', async () => {
  const res = await fetch(baseUrl, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      name: 'Multi Photo Coat',
      category: 'Outerwear',
      price: 5990,
      stock: 10,
      image: 'https://cdn.example/1.jpg',
      images: ['https://cdn.example/1.jpg', 'https://cdn.example/2.jpg', 'https://cdn.example/3.jpg'],
    }),
  });
  assert.equal(res.status, 201);
  const created = await res.json();
  assert.equal(created.image, 'https://cdn.example/1.jpg');
  assert.deepEqual(created.images, [
    'https://cdn.example/1.jpg',
    'https://cdn.example/2.jpg',
    'https://cdn.example/3.jpg',
  ]);

  // Partial update (stock only) must preserve existing images
  const stockUpdate = await fetch(`${baseUrl}/${created._id}`, {
    method: 'PUT',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ stock: 4 }),
  });
  assert.equal(stockUpdate.status, 200);
  const updated = await stockUpdate.json();
  assert.equal(updated.stock, 4);
  assert.equal(updated.images.length, 3);
});

test('POST /api/products/upload-images accepts multiple local image files', async () => {
  const img1 = await sharp({
    create: { width: 200, height: 200, channels: 3, background: { r: 220, g: 200, b: 180 } },
  })
    .png()
    .toBuffer();
  const img2 = await sharp({
    create: { width: 200, height: 200, channels: 3, background: { r: 40, g: 40, b: 40 } },
  })
    .png()
    .toBuffer();

  const fd = new FormData();
  fd.append('images', new Blob([img1], { type: 'image/png' }), 'front.png');
  fd.append('images', new Blob([img2], { type: 'image/png' }), 'back.png');

  const res = await fetch(`${baseUrl}/upload-images`, {
    method: 'POST',
    headers: { authorization: `Bearer ${adminToken}` },
    body: fd,
  });
  assert.equal(res.status, 201);
  const data = await res.json();
  assert.equal(data.urls.length, 2);
  uploadedUrls.push(...data.urls);
  assert.match(data.urls[0], /^\/uploads\/products\/.+\.webp$/);
  assert.match(data.urls[1], /^\/uploads\/products\/.+\.webp$/);
});
