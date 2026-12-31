const router = require('express').Router();
const mongoose = require('mongoose');
const { Product, Order, User, ChatSession } = require('../models');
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
const {
  buildAdminSnapshot,
  handleAdminConversation,
  buildAdminSystemPrompt,
} = require('../services/adminChatAssistant');

const MAX_STORED_MESSAGES = 40;

function resolveChannel(req) {
  const requested = req.body?.channel || req.query?.channel;
  if (requested && !['user', 'admin'].includes(requested)) {
    throw fail(400, 'Invalid chat channel');
  }
  if (requested === 'admin') {
    if (!req.user || req.user.role !== 'admin') {
      throw fail(403, 'Admin chatbot is restricted to admin accounts');
    }
    return 'admin';
  }
  if (requested === 'user') {
    return 'user';
  }
  return req.user?.role === 'admin' ? 'admin' : 'user';
}

function canPersistSession() {
  return mongoose.connection.readyState === 1 || Boolean(ChatSession?.__mocked);
}

async function appendSessionMessages(userId, channel, newMessages, { memory, discovery } = {}) {
  if (!userId || !canPersistSession()) return;
  const existing = await ChatSession.findOne({ user: userId, channel });
  const prevMsgs = Array.isArray(existing?.messages) ? existing.messages : [];
  const merged = [...prevMsgs, ...newMessages].slice(-MAX_STORED_MESSAGES);
  const update = { messages: merged };
  if (memory !== undefined) update.memory = memory;
  if (discovery !== undefined) update.discovery = discovery;

  await ChatSession.findOneAndUpdate(
    { user: userId, channel },
    { $set: update },
    { upsert: true, new: true }
  );
}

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

router.get(
  '/session',
  optionalAuth,
  wrap(async (req, res) => {
    const channel = resolveChannel(req);
    if (!req.user) {
      return res.json({
        authenticated: false,
        userId: null,
        role: 'guest',
        channel: 'user',
        messages: [],
        memory: {},
        discovery: {},
      });
    }

    let session = null;
    if (canPersistSession()) {
      session = await ChatSession.findOne({ user: req.user._id, channel });
    }

    res.json({
      authenticated: true,
      userId: String(req.user._id),
      role: req.user.role,
      channel,
      messages: session?.messages || [],
      memory: session?.memory || req.user.chatMemory || {},
      discovery: session?.discovery || {},
    });
  })
);

router.patch(
  '/session',
  optionalAuth,
  wrap(async (req, res) => {
    const channel = resolveChannel(req);
    if (!req.user || !canPersistSession()) {
      return res.json({ ok: true });
    }

    const { messageIndex, actionHandled } = req.body || {};
    if (typeof messageIndex === 'number' && ['confirmed', 'dismissed'].includes(actionHandled)) {
      const session = await ChatSession.findOne({ user: req.user._id, channel });
      if (session && Array.isArray(session.messages) && session.messages[messageIndex]) {
        session.messages[messageIndex].actionHandled = actionHandled;
        await ChatSession.findOneAndUpdate(
          { user: req.user._id, channel },
          { $set: { messages: session.messages } }
        );
      }
    }
    res.json({ ok: true });
  })
);

router.delete(
  '/memory',
  optionalAuth,
  wrap(async (req, res) => {
    const channel = resolveChannel(req);
    if (req.user) {
      if (channel === 'user') {
        await User.updateOne({ _id: req.user._id }, { $unset: { chatMemory: 1 } });
      }
      if (canPersistSession()) {
        await ChatSession.findOneAndUpdate(
          { user: req.user._id, channel },
          { $set: { messages: [], memory: {}, discovery: {} } },
          { upsert: true }
        );
      }
    }
    res.json({ ok: true, channel });
  })
);

router.post(
  '/',
  optionalAuth,
  wrap(async (req, res) => {
    const channel = resolveChannel(req);
    const text = String(req.body.message || '').trim();
    if (!text) throw fail(400, 'Message is required');

    const history = (req.body.history || [])
      .slice(-12)
      .filter(m => ['user', 'assistant'].includes(m.role) && m.content);

    // Separate Admin Operations Chatbot
    if (channel === 'admin') {
      const snapshot = await buildAdminSnapshot({ Product, Order, User });
      const adminBuiltIn = handleAdminConversation({ text, snapshot, adminUser: req.user });

      let reply = adminBuiltIn.reply;
      let mode = 'built-in';

      if (process.env.ANTHROPIC_API_KEY && !adminBuiltIn.pendingAction) {
        try {
          const system = buildAdminSystemPrompt({ adminUser: req.user, snapshot });
          reply = await llm(system, [...history, { role: 'user', content: text }]);
          mode = 'llm';
        } catch (e) {
          console.error('Admin LLM failed, using built-in engine:', e.message);
        }
      }

      const assistantMsg = {
        role: 'assistant',
        content: reply,
        products: adminBuiltIn.products || [],
        orders: adminBuiltIn.orders || [],
        pendingAction: adminBuiltIn.pendingAction || null,
      };

      await appendSessionMessages(req.user._id, 'admin', [{ role: 'user', content: text }, assistantMsg]);

      return res.json({
        channel: 'admin',
        intent: adminBuiltIn.intent,
        reply,
        mode,
        memory: {},
        discovery: {},
        products: assistantMsg.products,
        orders: assistantMsg.orders,
        comparison: null,
        pendingAction: assistantMsg.pendingAction,
      });
    }

    // Individual User Shopping & Support Chatbot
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
          text:
            parsed.words.length || parsed.max || parsed.min || parsed.isCheaperQuery || parsed.isMoreOptions
              ? text
              : `${discovery.category || ''} ${text}`.trim(),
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

    const assistantMsg = {
      role: 'assistant',
      content: reply,
      products: returnedProducts,
      comparison: isCasual ? null : builtIn.comparison || null,
      pendingAction: isCasual ? null : builtIn.pendingAction || null,
    };

    if (req.user?._id) {
      await appendSessionMessages(
        req.user._id,
        'user',
        [{ role: 'user', content: text }, assistantMsg],
        { memory, discovery: nextDiscovery }
      );
    }

    res.json({
      channel: 'user',
      intent,
      reply,
      mode,
      memory,
      discovery: nextDiscovery,
      products: assistantMsg.products,
      orders: [],
      comparison: assistantMsg.comparison,
      pendingAction: assistantMsg.pendingAction,
    });
  })
);

module.exports = router;
