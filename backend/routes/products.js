const router = require('express').Router();
const { Product, Order, ProductMedia } = require('../models');
const { wrap, fail, auth, admin, optionalAuth } = require('../middleware');
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

router.get(
  '/',
  wrap(async (req, res) => {
    const { q, category, min, max, sort } = req.query;
    const f = {};
    if (q) {
      const r = new RegExp(esc(q), 'i');
      f.$or = [{ name: r }, { description: r }, { category: r }, { tags: r }, { sku: r }, { brand: r }];
    }
    if (category) f.category = category;
    if (min || max) f.price = { ...(min && { $gte: +min }), ...(max && { $lte: +max }) };
    const s = { price_asc: { price: 1 }, price_desc: { price: -1 }, rating: { rating: -1 } }[sort] || { createdAt: -1 };
    res.json(await Product.find(f).sort(s));
  })
);

router.get('/categories', wrap(async (req, res) => res.json(await Product.distinct('category'))));

router.get(
  '/media-summary',
  wrap(async (req, res) => {
    const sets = await ProductMedia.find({ status: 'ready', mediaType: '360_spin' })
      .select('productId variantId frameCount frames config thumbnail')
      .sort({ createdAt: -1 })
      .lean();
    const map = {};
    for (const s of sets) {
      const pid = String(s.productId);
      if (!map[pid] || s.variantId === 'default') {
        map[pid] = {
          frameCount: s.frameCount || s.frames?.length || 0,
          thumbnail: s.thumbnail,
          frames: (s.frames || []).map(f => ({ url: f.url, thumbUrl: f.thumbUrl })),
          direction: s.config?.rotationDirection || 'cw',
        };
      }
    }
    res.json(map);
  })
);

router.get(
  '/recommended',
  optionalAuth,
  wrap(async (req, res) => {
    let cats = [];
    if (req.user) {
      const orders = await Order.find({ user: req.user._id }).populate('items.product', 'category');
      cats = [...new Set(orders.flatMap(o => o.items.map(i => i.product?.category)).filter(Boolean))];
    }
    const f = { stock: { $gt: 0 }, ...(cats.length && { category: { $in: cats } }) };
    res.json({ personalized: cats.length > 0, products: await Product.find(f).sort({ rating: -1 }).limit(4) });
  })
);

// Public & Admin product media endpoint
router.get(
  '/:productId/media',
  optionalAuth,
  wrap(async (req, res) => {
    const { productId } = req.params;
    const p = await Product.findById(productId).catch(() => null);
    if (!p) throw fail(404, 'Product not found');

    const includeAll = req.query.all === 'true' && req.user?.role === 'admin';
    const filter = {
      productId,
      ...(includeAll ? {} : { status: 'ready' }),
    };

    const mediaSets = await ProductMedia.find(filter).sort({ createdAt: -1 });
    res.json({ productId, media: mediaSets });
  })
);

router.get(
  '/:id',
  wrap(async (req, res) => {
    const p = await Product.findById(req.params.id).catch(() => null);
    if (!p) throw fail(404, 'Product not found');
    const related = await Product.find({ category: p.category, _id: { $ne: p._id } }).sort({ rating: -1 }).limit(4);
    res.json({ product: p, related });
  })
);

router.post('/', auth, admin, wrap(async (req, res) => res.status(201).json(await Product.create(req.body))));

router.put(
  '/:id',
  auth,
  admin,
  wrap(async (req, res) => {
    const p = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!p) throw fail(404, 'Product not found');
    res.json(p);
  })
);

router.delete(
  '/:id',
  auth,
  admin,
  wrap(async (req, res) => {
    await Product.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  })
);

module.exports = router;
