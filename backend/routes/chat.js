const router = require('express').Router(); const { Product, Order } = require('../models');
const { wrap, fail, optionalAuth } = require('../middleware');
const STOP = new Set('a an the i me my we you your is are am be to for of in on at with and or but suggest show find recommend recommendation good best some any please can could would should want need looking look give tell what which who how do does that this it its us under below over above than less more within upto up cheap cheaper budget around about suitable get buy one ones something hello hey between and to'.split(' '));
const ORDER_RX = /\b(order|orders|track|tracking|deliver|delivery|shipment|shipped|status|cancel|refund|return)\b/i;
const num = (s, k) => parseFloat(s.replace(/,/g, '')) * (k ? 1000 : 1);
function parseQuery(text) {
  const t = text.toLowerCase(); let max, min;
  let m = t.match(/(?:under|below|less than|within|upto|up to|max(?:imum)?|<)\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d+)?)\s*(k)?/);
  if (m) max = num(m[1], m[2]);
  m = t.match(/(?:above|over|more than|at least|min(?:imum)?|>)\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d+)?)\s*(k)?/);
  if (m) min = num(m[1], m[2]);
  m = t.match(/between\s*(?:₹|rs\.?)?\s*([\d,]+)\s*(k)?\s*(?:and|to|-)\s*(?:₹|rs\.?)?\s*([\d,]+)\s*(k)?/);
  if (m) { min = num(m[1], m[2]); max = num(m[3], m[4] || m[2]); }
  const words = t.replace(/₹|rs\.?/g, ' ').replace(/[^a-z0-9\s]/g, ' ').split(/\s+/)
    .filter(w => w.length > 2 && !STOP.has(w) && !/^\d+k?$/.test(w)).map(w => w.replace(/(es|s)$/, ''));
  return { min, max, words };
}
async function search(text) {
  const { min, max, words } = parseQuery(text);
  const f = { stock: { $gt: 0 } };
  if (min || max) f.price = { ...(min && { $gte: min }), ...(max && { $lte: max }) };
  const all = await Product.find(f).sort({ rating: -1 });
  const scored = all.map(p => {
    const hay = [p.name, p.category, p.description, ...(p.tags || [])].join(' ').toLowerCase();
    return { p, s: words.filter(w => hay.includes(w)).length };
  });
  const hit = scored.filter(x => x.s > 0).sort((a, b) => b.s - a.s || b.p.rating - a.p.rating);
  return (hit.length ? hit : words.length ? [] : scored).slice(0, 5).map(x => x.p);
}
const fmt = n => '₹' + n.toLocaleString('en-IN');
const brief = p => ({ _id: p._id, name: p.name, price: p.price, category: p.category, image: p.image, rating: p.rating });
async function llm(system, messages) {
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: process.env.LLM_MODEL || 'claude-sonnet-5-5', max_tokens: 600, system, messages })
  });
  const d = await r.json(); if (!r.ok) throw new Error(d.error?.message || 'LLM error');
  return d.content.map(c => c.text || '').join('').trim();
}
function fallback(text, products, orders, loggedIn, wantsOrders) {
  if (/^(hi|hello|hey|namaste)\b/i.test(text.trim())) return "Hi! I'm your shopping assistant. Ask me things like “Suggest a good phone under ₹20,000” or “Which laptop is suitable for students?”";
  if (wantsOrders) {
    if (!loggedIn) return 'Please log in so I can look up your orders. Delivery usually takes 3–5 days, and orders can be cancelled while they are still "Placed".';
    if (!orders.length) return "You haven't placed any orders yet. Once you do, I can help you track them.";
    return 'Here are your latest orders:\n' + orders.map(o => `• #${String(o._id).slice(-6)} — ${o.status} — ${fmt(o.total)} (${o.items.map(i => i.name).join(', ')})`).join('\n');
  }
  if (products.length) return `I found ${products.length} option${products.length > 1 ? 's' : ''} for you. My top pick is ${products[0].name} at ${fmt(products[0].price)} (rated ${products[0].rating}★).`;
  return "I couldn't find a matching product. Try a different category or budget, e.g. “headphones under ₹3000”.";
}
router.post('/', optionalAuth, wrap(async (req, res) => {
  const text = String(req.body.message || '').trim();
  if (!text) throw fail(400, 'Message is required');
  const history = (req.body.history || []).slice(-8).filter(m => ['user', 'assistant'].includes(m.role) && m.content);
  const wantsOrders = ORDER_RX.test(text);
  let orders = [];
  if (wantsOrders && req.user) orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(5);
  const ctx = history.filter(m => m.role === 'user').slice(-2).map(m => m.content).join(' ');
  const products = wantsOrders ? [] : await search(parseQuery(text).words.length ? text : `${ctx} ${text}`);
  let reply, mode = 'fallback';
  if (process.env.ANTHROPIC_API_KEY) {
    try {
      const catalog = products.map(p => `- ${p.name} | ${p.category} | ${fmt(p.price)} | rating ${p.rating} | stock ${p.stock} | ${p.description}`).join('\n') || '(no matching products found)';
      const ord = !wantsOrders ? 'n/a' : !req.user ? 'The customer is NOT logged in; ask them to log in to see order details.'
        : orders.length ? orders.map(o => `- #${String(o._id).slice(-6)} | ${o.status} | ${fmt(o.total)} | ${o.items.map(i => i.name + ' x' + i.qty).join(', ')} | placed ${o.createdAt.toDateString()}`).join('\n') : 'The customer has no orders.';
      const system = `You are the friendly shopping assistant of an Indian e-commerce store. Prices are in INR (₹). Answer ONLY using the store data below; never invent products, prices or order details. Keep replies short (under 120 words), recommend at most 3 products by exact name with a one-line reason, and if nothing matches say so and suggest alternatives. Delivery policy: standard delivery 3-5 days, free above ₹499, cancellation allowed while status is "Placed", 7-day returns.\n\nMATCHING PRODUCTS:\n${catalog}\n\nCUSTOMER ORDERS:\n${ord}`;
      reply = await llm(system, [...history, { role: 'user', content: text }]); mode = 'llm';
    } catch (e) { console.error('LLM failed, using fallback:', e.message); }
  }
  if (!reply) reply = fallback(text, products, orders, !!req.user, wantsOrders);
  res.json({ reply, mode, products: products.slice(0, 3).map(brief) });
}));
module.exports = router;
