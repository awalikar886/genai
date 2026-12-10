const router = require('express').Router();
const { Product, Order, User } = require('../models');
const { wrap, fail, optionalAuth } = require('../middleware');
const {
  ORDER_RX,
  FORGET_RX,
  COMPARE_RX,
  CART_RX,
  fmt,
  brief,
  parseQuery,
  extractMemoryUpdates,
  mergeMemory,
  extractDiscoveryUpdates,
  searchCatalog,
  formatColorList,
  formatCartText,
  buildSystemPrompt,
  handleBuiltInConversation,
} = require('../services/chatAssistant');

async function llm(system, messages) {
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: process.env.LLM_MODEL || 'claude-sonnet-5-5',
      max_tokens: 700,
      system,
      messages,
    }),
  });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error?.message || 'LLM error');
  return d.content.map(c => c.text || '').join('').trim();
}

router.delete(
  '/memory',
  optionalAuth,
  wrap(async (req, res) => {
    if (req.user) {
      await User.updateOne({ _id: req.user._id }, { $unset: { chatMemory: 1 } });
    }
    res.json({ ok: true });
  })
);

router.post(
  '/',
  optionalAuth,
  wrap(async (req, res) => {
    const text = String(req.body.message || '').trim();
    if (!text) throw fail(400, 'Message is required');

    const history = (req.body.history || [])
      .slice(-12)
      .filter(m => ['user', 'assistant'].includes(m.role) && m.content);
    const clientMemory = req.body.memory && typeof req.body.memory === 'object' ? req.body.memory : {};
    const prevDiscovery = req.body.discovery && typeof req.body.discovery === 'object' ? req.body.discovery : {};
    const cartSummary = Array.isArray(req.body.cartSummary) ? req.body.cartSummary : [];
    const lastProductIds = Array.isArray(req.body.lastProductIds) ? req.body.lastProductIds.slice(0, 5) : [];

    let userDoc = null;
    if (req.user?._id) {
      userDoc = await User.findById(req.user._id).select('name chatMemory');
    }

    const baseMemory = userDoc?.chatMemory?.toObject ? userDoc.chatMemory.toObject() : userDoc?.chatMemory || clientMemory;
    const isForgetting = FORGET_RX.test(text);

    const memory = isForgetting ? {} : mergeMemory(baseMemory, extractMemoryUpdates(text));
    const discovery = isForgetting ? {} : extractDiscoveryUpdates(text, prevDiscovery);

    if (userDoc) {
      if (isForgetting) {
        await User.updateOne({ _id: userDoc._id }, { $unset: { chatMemory: 1 } });
      } else {
        await User.updateOne({ _id: userDoc._id }, { $set: { chatMemory: memory } });
      }
    }

    const wantsOrders = ORDER_RX.test(text);
    let orders = [];
    if (wantsOrders && req.user) {
      orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(5);
    }

    let lastProducts = [];
    if (lastProductIds.length) {
      lastProducts = await Product.find({ _id: { $in: lastProductIds } });
    }

    const parsed = parseQuery(text);
    const hasSearchIntent =
      !isForgetting &&
      !wantsOrders &&
      (parsed.words.length > 0 ||
        parsed.max ||
        parsed.min ||
        COMPARE_RX.test(text) ||
        CART_RX.test(text) ||
        /\b(cheaper|budget|affordable|color|colors|colour|colours|more|another|else|other|show|suggest|recommend|find|looking)\b/i.test(text));

    let searchResult = { inStock: [], outOfStockMatches: [], complementary: null };
    if (hasSearchIntent) {
      const ctx = history
        .filter(m => m.role === 'user')
        .slice(-2)
        .map(m => m.content)
        .join(' ');
      const queryText = parsed.words.length || parsed.max || parsed.min ? text : `${ctx} ${text}`;
      searchResult = await searchCatalog(Product, queryText, memory, discovery);
    }

    const builtIn = handleBuiltInConversation({
      text,
      history,
      memory,
      discovery,
      inStock: searchResult.inStock,
      outOfStockMatches: searchResult.outOfStockMatches,
      complementary: searchResult.complementary,
      lastProducts,
      orders,
      loggedIn: !!req.user,
      cartSummary,
    });

    let reply = builtIn.reply;
    let mode = 'built-in';

    if (process.env.ANTHROPIC_API_KEY) {
      try {
        const catalogPool = builtIn.products?.length ? builtIn.products : searchResult.inStock.length ? searchResult.inStock : lastProducts;
        const catalog =
          catalogPool
            .map(
              p =>
                `- ${p.name} | ${p.category} | ${fmt(p.price)} | rating ${p.rating} | stock ${p.stock} | colors: ${formatColorList(p)} | ${p.description}`
            )
            .join('\n') || '(no matching products in this turn)';

        const outOfStockText = searchResult.outOfStockMatches.length
          ? searchResult.outOfStockMatches.map(p => `- ${p.name} (${p.category}, ${fmt(p.price)}) — OUT OF STOCK`).join('\n')
          : 'none';

        const ordersText = !wantsOrders
          ? 'n/a'
          : !req.user
            ? 'The customer is NOT logged in; ask them politely to sign in to view or cancel orders.'
            : orders.length
              ? orders
                  .map(
                    o =>
                      `- #${String(o._id).slice(-6).toUpperCase()} | ${o.status} | ${fmt(o.total)} | ${o.items.map(i => `${i.name} x${i.qty}`).join(', ')} | placed ${o.createdAt.toDateString()}`
                  )
                  .join('\n')
              : 'The customer has no orders.';

        const system = buildSystemPrompt({
          user: req.user,
          memory,
          discovery,
          catalog,
          outOfStockText,
          ordersText,
          cartText: formatCartText(cartSummary),
        });
        reply = await llm(system, [...history, { role: 'user', content: text }]);
        mode = 'llm';
      } catch (e) {
        console.error('LLM failed, using built-in engine:', e.message);
      }
    }

    res.json({
      reply,
      mode,
      memory,
      discovery,
      products: (builtIn.products || []).slice(0, 3).map(brief),
      comparison: builtIn.comparison || null,
      pendingAction: builtIn.pendingAction || null,
    });
  })
);

module.exports = router;
