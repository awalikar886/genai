const router = require('express').Router(); const { Order, Product, STATUSES } = require('../models');
const { wrap, fail, auth, admin } = require('../middleware');
router.post('/', auth, wrap(async (req, res) => {
  const { items, address } = req.body;
  if (!Array.isArray(items) || !items.length) throw fail(400, 'Cart is empty');
  if (!address || address.trim().length < 5) throw fail(400, 'Please enter a delivery address');
  const lines = []; let total = 0;
  for (const it of items) {
    const p = await Product.findById(it.product).catch(() => null), qty = Math.floor(+it.qty);
    if (!p || !(qty > 0)) throw fail(400, 'Invalid item in cart');
    if (p.stock < qty) throw fail(400, `Only ${p.stock} left of "${p.name}"`);
    lines.push({ p, qty }); total += p.price * qty;
  }
  for (const { p, qty } of lines) { p.stock -= qty; await p.save(); }
  const order = await Order.create({ user: req.user._id, address, total,
    items: lines.map(({ p, qty }) => ({ product: p._id, name: p.name, price: p.price, qty })) });
  res.status(201).json(order);
}));
router.get('/mine', auth, wrap(async (req, res) => res.json(await Order.find({ user: req.user._id }).sort({ createdAt: -1 }))));
router.get('/', auth, admin, wrap(async (req, res) => res.json(await Order.find().populate('user', 'name email').sort({ createdAt: -1 }))));
router.put('/:id/status', auth, admin, wrap(async (req, res) => {
  if (!STATUSES.includes(req.body.status)) throw fail(400, 'Invalid status');
  const o = await Order.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true });
  if (!o) throw fail(404, 'Order not found'); res.json(o);
}));
router.put('/:id/cancel', auth, wrap(async (req, res) => {
  const o = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!o) throw fail(404, 'Order not found');
  if (o.status !== 'Placed') throw fail(400, 'Only orders that are still "Placed" can be cancelled');
  for (const i of o.items) await Product.findByIdAndUpdate(i.product, { $inc: { stock: i.qty } });
  o.status = 'Cancelled'; await o.save(); res.json(o);
}));
module.exports = router;
