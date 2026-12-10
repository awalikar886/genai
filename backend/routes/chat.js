const router = require('express').Router();
const { Product, Order, User } = require('../models');
const { wrap, fail, optionalAuth } = require('../middleware');
const {
  INTENTS,
  STYLING_RX,
  FORGET_RX,
  fmt,
  brief,
  parseQuery,
  extractMemoryUpdates,
  mergeMemory,
  extractDiscoveryUpdates,
  classifyIntent,
  searchCatalog,
  buildOutfitRecommendation,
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
      model: process.env.LLM_MODEL || 'claude-sonnet-4-5',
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

    let lastProducts = [];
    if (lastProductIds.length) {
      const found = await Product.find({ _id: { $in: lastProductIds } });
      const byId = new Map(found.map(p => [String(p._id), p]));
      lastProducts = lastProductIds.map(id => byId.get(String(id))).filter(Boolean);
    }

    const baseMemory = userDoc?.chatMemory?.toObject ? userDoc.chatMemory.toObject() : userDoc?.chatMemory || clientMemory;
    const isForgetting = FORGET_RX.test(text);

    const memory = isForgetting ? {} : mergeMemory(baseMemory, extractMemoryUpdates(text));
    const discovery = isForgetting ? {} : extractDiscoveryUpdates(text, prevDiscovery, lastProducts);

    if (userDoc) {
      if (isForgetting) {
        await User.updateOne({ _id: userDoc._id }, { $unset: { chatMemory: 1 } });
      } else {
        await User.updateOne({ _id: userDoc._id }, { $set: { chatMemory: memory } });
      }
    }

    const intent = classifyIntent({ text, history, discovery, lastProducts });
    const isCasual = intent === INTENTS.GREETING || intent === INTENTS.CASUAL_CHAT;
    const needsOrders = !isCasual && (intent === INTENTS.ORDER_TRACKING || intent === INTENTS.CUSTOMER_SUPPORT);

    let orders = [];
    if (needsOrders && req.user) {
      orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(5);
    }

    const parsed = parseQuery(text);
    const isOutfit = !isCasual && STYLING_RX.test(text);
    const shouldSearch =
      !isCasual &&
      !isOutfit &&
      [
        INTENTS.PRODUCT_SEARCH,
        INTENTS.PRICE_FILTER,
        INTENTS.PRODUCT_COMPARISON,
        INTENTS.PRODUCT_DETAILS,
        INTENTS.CART_MANAGEMENT,
        INTENTS.CHECKOUT_ASSISTANCE,
      ].includes(intent);

    const outfitResult = isOutfit
      ? await buildOutfitRecommendation(Product, { text, discovery, lastProducts, memory })
      : null;

    const searchResult = shouldSearch
      ? await searchCatalog(Product, {
          text: parsed.words.length || parsed.max || parsed.min || parsed.isCheaperQuery || parsed.isMoreOptions ? text : `${discovery.category || ''} ${text}`.trim(),
          memory,
          discovery,
          lastProducts,
        })
      : { inStock: [], outOfStockMatches: [], nearestFallback: [], reason: '', effectiveMax: null };

    const builtIn = await handleBuiltInConversation({
      intent,
      text,
      history,
      memory,
      discovery,
      searchResult,
      outfitResult,
      lastProducts,
      orders,
      loggedIn: !!req.user,
      cartSummary,
      user: userDoc || req.user,
    });

    let reply = builtIn.reply;
    let mode = 'built-in';

    const skipLlm =
      builtIn.forgot ||
      Boolean(builtIn.pendingAction) ||
      /don't share full card numbers|never share your password/i.test(builtIn.reply);

    if (process.env.ANTHROPIC_API_KEY && !skipLlm) {
      try {
        const catalogPool = isCasual
          ? []
          : builtIn.products?.length
            ? builtIn.products
            : searchResult.inStock.length
              ? searchResult.inStock
              : searchResult.nearestFallback.length
                ? searchResult.nearestFallback
                : [];
        const catalog = isCasual
          ? '(casual conversation mode — do NOT mention products or promos)'
          : catalogPool
              .map(
                p =>
                  `- ${p.name} | ${p.category} | ${fmt(p.price)} | rating ${p.rating} | stock ${p.stock} | colors: ${formatColorList(p)} | ${p.description}`
              )
              .join('\n') || '(no matching products in this turn)';

        const outOfStockText = searchResult.outOfStockMatches.length
          ? searchResult.outOfStockMatches.map(p => `- ${p.name} (${p.category}, ${fmt(p.price)}) — OUT OF STOCK`).join('\n')
          : 'none';

        const ordersText = !needsOrders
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
          intent,
          user: userDoc || req.user,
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

    const returnedProducts = isCasual ? [] : (builtIn.products || []).slice(0, 4).map(brief);
    const nextDiscovery = isForgetting
      ? {}
      : {
          ...discovery,
          shownIds: [
            ...new Set([...(discovery.shownIds || []), ...returnedProducts.map(p => String(p._id))]),
          ].slice(-20),
        };

    res.json({
      intent,
      reply,
      mode,
      memory,
      discovery: nextDiscovery,
      products: returnedProducts,
      comparison: isCasual ? null : builtIn.comparison || null,
      pendingAction: isCasual ? null : builtIn.pendingAction || null,
    });
  })
);

module.exports = router;
