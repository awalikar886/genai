const router = require('express').Router();
const { Product, Order, User } = require('../models');
const { wrap, fail, optionalAuth } = require('../middleware');

const STOP = new Set(
  'a an the i me my we you your is are am be to for of in on at with and or but suggest show find recommend recommendation good best some any please can could would should want need looking look give tell what which who how do does did that this it its us under below over above than less more within upto up cheap cheaper budget around about suitable get buy one ones something hello hey between thanks thank hi yo okay ok come available option options detail details price cost much have got there them they make made work works mean really actually just even still'.split(
    ' '
  )
);

const ORDER_RX = /\b(order|orders|track|tracking|deliver|delivery|shipment|shipped|status|cancel|refund|return|package)\b/i;
const FORGET_RX = /\b(forget|clear memory|wipe memory|reset memory|erase memory|don'?t remember)\b/i;
const BORED_RX = /\b(i'?m bored|im bored|so bored|feeling bored|nothing to do|entertain me)\b/i;
const CONFUSED_RX = /\b(i don'?t understand|don'?t get it|confused|explain again|what do you mean|make sense|simpler)\b/i;
const JOKE_RX = /\b(tell me a joke|joke|make me laugh|funny)\b/i;
const THANKS_RX = /\b(thanks|thank you|thx|tysm|appreciate it|cheers)\b/i;
const BYE_RX = /\b(bye|goodbye|see ya|later|cya|take care|good night|gn)\b/i;
const POLICY_RX = /\b(shipping|delivery fee|free shipping|return|exchange|cod|cash on delivery|upi|payment|promo|coupon|discount|code|welcome10)\b/i;
const COLOR_Q_RX = /\b(color|colors|colour|colours|shade|shades|finish|variant|variants)\b/i;
const SIZE_Q_RX = /\b(size|sizes|sizing|fit|xl|xxl|medium|small|large)\b/i;
const FRUSTRATED_RX = /\b(frustrated|annoyed|angry|upset|hate|worst|terrible|bad day|stressed|tired|broken|ugh|sucks|disappointed)\b/i;
const EXCITED_RX = /\b(excited|awesome|amazing|love it|got a job|interview|date|party|wedding|birthday|celebrat|happy)\b/i;
const GREETING_RX = /^(?:hi+|hey+|hello+|yo+|namaste|hola|sup|what'?s up|howdy|good (?:morning|afternoon|evening))\b[!.?\s]*$/i;
const HOW_ARE_YOU_RX = /\b(how are you|how'?s it going|how r u|how are things|how you doing)\b/i;

const COLOR_SYNONYMS = {
  black: ['obsidian', 'faded black', 'washed black', 'charcoal'],
  dark: ['obsidian', 'charcoal', 'midnight navy', 'espresso', 'oxblood'],
  white: ['chalk white', 'optic white', 'raw cream', 'ivory', 'pearl ivory'],
  cream: ['raw cream', 'ivory', 'pearl ivory', 'oatmeal', 'natural flax'],
  brown: ['warm umber', 'camel', 'espresso', 'cocoa', 'cognac tan', 'warm taupe'],
  blue: ['midnight navy', 'powder blue', 'raw indigo', 'vintage blue', 'deep navy'],
  green: ['olive drab', 'olive', 'sage', 'sage green', 'forest moss', 'washed moss', 'waxed olive'],
  grey: ['charcoal', 'studio charcoal', 'ash heather', 'slate grey', 'graphite', 'heather grey'],
  gray: ['charcoal', 'studio charcoal', 'ash heather', 'slate grey', 'graphite', 'heather grey'],
};

const CATEGORY_HINTS = [
  { rx: /\b(coat|trench|jacket|blazer|outerwear|winter)\b/i, category: 'Outerwear' },
  { rx: /\b(hoodie|hoodies|sweatshirt|pullover|knit|fleece)\b/i, category: 'Hoodies' },
  { rx: /\b(shirt|shirts|overshirt|blouse|poplin|linen)\b/i, category: 'Shirts' },
  { rx: /\b(t-?shirt|tee|tees)\b/i, category: 'T-Shirts' },
  { rx: /\b(denim|jeans|trouser|trousers|pants|co-?ord)\b/i, category: 'Denim & Trousers' },
  { rx: /\b(bag|tote|sneaker|sneakers|shoe|shoes|scarf|accessor)\b/i, category: 'Accessories' },
];

const num = (s, k) => parseFloat(s.replace(/,/g, '')) * (k ? 1000 : 1);
const fmt = n => '₹' + Number(n || 0).toLocaleString('en-IN');

const brief = p => ({
  _id: p._id,
  name: p.name,
  price: p.price,
  category: p.category,
  image: p.image,
  rating: p.rating,
  stock: p.stock,
  variants: p.variants || [],
});

const pick = (arr, seedText = '') => {
  if (!arr.length) return '';
  let sum = 0;
  for (let i = 0; i < seedText.length; i++) sum += seedText.charCodeAt(i);
  return arr[sum % arr.length];
};

function parseQuery(text) {
  const t = text.toLowerCase();
  let max;
  let min;
  let m = t.match(/(?:under|below|less than|within|upto|up to|max(?:imum)?|budget(?: of| around)?|<)\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d+)?)\s*(k)?/);
  if (m) max = num(m[1], m[2]);
  m = t.match(/(?:above|over|more than|at least|min(?:imum)?|>)\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d+)?)\s*(k)?/);
  if (m) min = num(m[1], m[2]);
  m = t.match(/between\s*(?:₹|rs\.?)?\s*([\d,]+)\s*(k)?\s*(?:and|to|-)\s*(?:₹|rs\.?)?\s*([\d,]+)\s*(k)?/);
  if (m) {
    min = num(m[1], m[2]);
    max = num(m[3], m[4] || m[2]);
  }
  const words = t
    .replace(/₹|rs\.?/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 2 && !STOP.has(w) && !/^\d+k?$/.test(w))
    .map(w => w.replace(/(ies)$/i, 'y').replace(/(es|s)$/, ''));
  return { min, max, words };
}

function expandWords(words) {
  const expanded = new Set(words);
  for (const w of words) {
    if (COLOR_SYNONYMS[w]) {
      COLOR_SYNONYMS[w].forEach(c => expanded.add(c));
    }
  }
  return [...expanded];
}

async function search(text, memory = {}) {
  const { min, max, words } = parseQuery(text);
  const f = { stock: { $gt: 0 } };
  const effectiveMax = max || (/\b(cheaper|budget|affordable)\b/i.test(text) && memory.budgetMax ? memory.budgetMax : undefined);
  if (min || effectiveMax) {
    f.price = { ...(min && { $gte: min }), ...(effectiveMax && { $lte: effectiveMax }) };
  }
  const all = await Product.find(f).sort({ rating: -1 });
  const terms = expandWords(words);

  const scored = all.map(p => {
    const colorText = (p.variants || []).map(v => v.name || v.variantId || '').join(' ');
    const hay = [p.name, p.category, p.description, colorText, ...(p.tags || [])].join(' ').toLowerCase();
    let score = terms.filter(w => hay.includes(w)).length;
    if (memory.favoriteCategories?.includes(p.category)) score += 0.35;
    if (memory.favoriteColors?.some(c => colorText.toLowerCase().includes(c.toLowerCase()))) score += 0.25;
    return { p, s: score, wordHits: terms.filter(w => hay.includes(w)).length };
  });

  const hit = scored.filter(x => x.wordHits > 0).sort((a, b) => b.s - a.s || b.p.rating - a.p.rating);
  if (hit.length) return hit.slice(0, 5).map(x => x.p);
  if (words.length) return [];
  return scored.sort((a, b) => b.s - a.s || b.p.rating - a.p.rating).slice(0, 5).map(x => x.p);
}

function extractMemoryUpdates(text) {
  const updates = {};
  const nameMatch = text.match(/\b(?:[Mm]y name is|[Cc]all me|[Ii]'?m)\s+([A-Z][a-z]{1,20})\b/);
  if (nameMatch && !['Bored', 'Looking', 'Interested', 'Good', 'Fine', 'Great', 'Happy', 'Sad'].includes(nameMatch[1])) {
    updates.preferredName = nameMatch[1];
  }
  const sizeMatch = text.match(/\b(?:my size is|i wear|size)\s*(xs|s|m|l|xl|xxl)\b/i);
  if (sizeMatch) updates.preferredSize = sizeMatch[1].toUpperCase();

  const { max } = parseQuery(text);
  if (max && max >= 500 && max <= 100000) updates.budgetMax = max;

  const foundColors = [];
  for (const key of Object.keys(COLOR_SYNONYMS)) {
    if (new RegExp(`\\b${key}\\b`, 'i').test(text)) foundColors.push(key);
  }
  if (foundColors.length) updates.favoriteColors = foundColors;

  const foundCats = [];
  for (const hint of CATEGORY_HINTS) {
    if (hint.rx.test(text)) foundCats.push(hint.category);
  }
  if (foundCats.length) updates.favoriteCategories = foundCats;

  return updates;
}

function mergeMemory(base = {}, updates = {}) {
  const next = {
    preferredName: updates.preferredName || base.preferredName || '',
    preferredSize: updates.preferredSize || base.preferredSize || '',
    budgetMax: updates.budgetMax || base.budgetMax || null,
    favoriteColors: [...new Set([...(base.favoriteColors || []), ...(updates.favoriteColors || [])])].slice(-4),
    favoriteCategories: [...new Set([...(base.favoriteCategories || []), ...(updates.favoriteCategories || [])])].slice(-3),
    notes: [...(base.notes || [])].slice(-5),
    updatedAt: new Date(),
  };
  return next;
}

function buildSystemPrompt({ user, memory, catalog, ordersText }) {
  const userName = memory?.preferredName || (user?.name ? user.name.split(' ')[0] : '');
  const memBits = [];
  if (userName) memBits.push(`Customer first name: ${userName}`);
  if (memory?.preferredSize) memBits.push(`Preferred size: ${memory.preferredSize}`);
  if (memory?.favoriteColors?.length) memBits.push(`Color preferences: ${memory.favoriteColors.join(', ')}`);
  if (memory?.favoriteCategories?.length) memBits.push(`Style interests: ${memory.favoriteCategories.join(', ')}`);
  if (memory?.budgetMax) memBits.push(`Typical budget ceiling: ${fmt(memory.budgetMax)}`);

  return `You are HOX AI, the conversational companion and styling concierge for THE HOX (a contemporary fashion & accessories store in India, prices in INR ₹).

CONVERSATION PRINCIPLES:
1. Talk like a thoughtful, warm, articulate real person — natural contractions, varied phrasing, relaxed confidence. Never sound robotic, scripted, or overly formal.
2. Read the real intent, subtext, emotion, and humor behind the user's message. Respond to casual chat, boredom, jokes, or feelings genuinely instead of forcing a product pitch.
3. Match energy and length: short and breezy for simple greetings/banter; clear, structured, and helpful when explaining or recommending.
4. Never end responses with generic boilerplate like "Let me know if you need anything else." Ask a natural follow-up only when it actually helps the flow.
5. Be emotionally aware: acknowledge frustration or excitement sincerely without fake enthusiasm or excessive compliments.
6. Stay honest: never pretend to be human or invent real-world experiences, and NEVER invent products, prices, colors, stock, or order details. Only cite store data provided below. If something isn't in stock or you don't know, say so plainly.
7. Use remembered preferences naturally without awkwardly repeating them back every turn.

STORE FACTS:
- Brand: THE HOX (contemporary apparel: Outerwear, Hoodies, Shirts, T-Shirts, Denim & Trousers, Accessories)
- Sizes: XS, S, M, L, XL, XXL
- Shipping: Free express shipping above ₹499 (₹49 flat below), 3–5 day delivery
- Returns & Payment: 7-day returns/exchanges; Cash/Pay/UPI on Delivery supported
- Promo codes: WELCOME10 (10% off up to ₹200), SLIKK200, ARCHIVE20

USER MEMORY & CONTEXT:
${memBits.length ? memBits.join(' | ') : 'Guest / no saved preferences yet'}

MATCHING CATALOG PIECES:
${catalog}

CUSTOMER ORDERS:
${ordersText}`;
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
      model: process.env.LLM_MODEL || 'claude-sonnet-5-5',
      max_tokens: 600,
      system,
      messages,
    }),
  });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error?.message || 'LLM error');
  return d.content.map(c => c.text || '').join('').trim();
}

function formatColorList(p) {
  const names = (p.variants || []).map(v => v.name || v.variantId).filter(Boolean);
  return names.length ? names.join(', ') : 'Obsidian, Warm Umber, Raw Cream, Sandstone';
}

function explainPreviousSimply(history) {
  const prevBot = [...history].reverse().find(m => m.role === 'assistant')?.content || '';
  if (/WELCOME10|promo|discount/i.test(prevBot)) {
    return "In short: add your pieces to the bag, type WELCOME10 at checkout, and it knocks 10% off (up to ₹200). Plus, if your bag is over ₹499, shipping drops to ₹0 automatically.";
  }
  if (/order|status|placed|shipped|delivered/i.test(prevBot)) {
    return "Basically, your order moves through 4 steps: Placed → Shipped → Out for Delivery → Delivered. You can cancel anytime while it's still on Placed, and delivery usually takes 3–5 days.";
  }
  if (/color|variant|size/i.test(prevBot)) {
    return "No worries — every piece comes in specific colors (shown as dots on its page under Finish / Variant) and sizes XS through XXL. Pick the color and size you like before adding to bag.";
  }
  return "Sorry if that wasn't clear! Tell me which part felt confusing — sizing, pricing, colors, or how an order works — and I'll break it down simply.";
}

function handleCasualOrEmotional({ text, history, memory, user }) {
  const t = text.trim();
  const firstName = memory?.preferredName || (user?.name ? user.name.split(' ')[0] : '');
  const prevBot = [...history].reverse().find(m => m.role === 'assistant')?.content || '';

  if (FORGET_RX.test(t)) {
    return {
      reply: "Done — I've cleared your saved preferences for this conversation. Fresh slate! What's on your mind?",
      forgot: true,
    };
  }

  if (GREETING_RX.test(t)) {
    const hi = firstName
      ? [`Hey ${firstName}! How's it going?`, `Hey ${firstName}! Good to see you — how's your day going?`]
      : ["Hey! How's it going?", "Hey there! How's your day going so far?"];
    return { reply: pick(hi, t) };
  }

  if (HOW_ARE_YOU_RX.test(t)) {
    return {
      reply: pick(
        [
          "Doing great, thanks for asking! Just hanging out here ready to chat or help you find something good. How about you?",
          "All good on my end! How's your day treating you?",
        ],
        t
      ),
    };
  }

  if (BORED_RX.test(t)) {
    return {
      reply: "Haha, one of those days? Want to chat, play a quick style this-or-that, or hear a joke?",
    };
  }

  // Follow-up to boredom offer ("chat", "game", "joke", "yes")
  if (/bored/i.test(prevBot) || /this-or-that/i.test(prevBot)) {
    if (/\b(game|play|style|yes|sure|yeah)\b/i.test(t)) {
      return {
        reply: "Alright, quick round: Heavyweight oversized hoodie + wide-leg denim, OR crisp tailored blazer + clean leather sneakers? Pick one and I'll match your vibe.",
      };
    }
    if (/\b(chat|talk)\b/i.test(t)) {
      return {
        reply: "I'm down! What's been keeping you busy lately — work, projects, or just unwinding today?",
      };
    }
  }

  if (JOKE_RX.test(t)) {
    return {
      reply: pick(
        [
          "Why did the minimalist wardrobe refuse to argue? Because it didn't want any extra baggage.",
          "I tried organizing my closet by color and mood, and somehow ended up with 14 black t-shirts staring back at me.",
        ],
        t
      ),
    };
  }

  if (CONFUSED_RX.test(t)) {
    return { reply: explainPreviousSimply(history) };
  }

  if (FRUSTRATED_RX.test(t) && !ORDER_RX.test(t)) {
    return {
      reply: "Ugh, that sounds exhausting — sorry you're dealing with that. If you want to vent or need help sorting something out here, I'm listening.",
    };
  }

  if (EXCITED_RX.test(t) && !/\b(shirt|jacket|coat|hoodie|tee|trouser|bag|sneaker|wear|outfit)\b/i.test(t)) {
    return {
      reply: "That's awesome, congrats! Sounds like something worth celebrating. Want to put together a sharp look for it or just riding the good mood?",
    };
  }

  if (THANKS_RX.test(t)) {
    return {
      reply: pick(
        [
          "Anytime! Glad that helped.",
          "You got it — happy to help!",
          "No problem at all.",
        ],
        t
      ),
    };
  }

  if (BYE_RX.test(t)) {
    return {
      reply: firstName ? `Catch you later, ${firstName}!` : "Catch you later — take care!",
    };
  }

  // Polite correction if user asks for unrelated tech items (legacy store examples)
  if (/\b(phone|iphone|laptop|macbook|headphone|earbuds|tv|watch)\b/i.test(t)) {
    return {
      reply: "Haha, slight mix-up — THE HOX is actually a contemporary fashion boutique, so we don't carry electronics. We've got outerwear, hoodies, shirts, tees, denim, bags, and sneakers though if any of those catch your eye!",
    };
  }

  return null;
}

function buildSmartReply({ text, history, products, orders, loggedIn, wantsOrders, memory, lastProducts }) {
  const t = text.trim();

  if (wantsOrders) {
    if (!loggedIn) {
      return "I'd love to check that for you, but you'll need to sign in first so I can pull up your orders. Quick heads-up: delivery usually takes 3–5 days, and you can cancel anytime while an order is still in \"Placed\" status.";
    }
    if (!orders.length) {
      return "Looks like you haven't placed any orders yet. Once you do, I can track every milestone for you right here.";
    }
    const lines = orders.map(
      o => `• #${String(o._id).slice(-6).toUpperCase()} — ${o.status} — ${fmt(o.total)} (${o.items.map(i => `${i.name} ×${i.qty}`).join(', ')})`
    );
    return `Here's where your recent ${orders.length === 1 ? 'order stands' : 'orders stand'}:\n${lines.join('\n')}`;
  }

  // Color / finish follow-up on previously discussed products
  if (COLOR_Q_RX.test(t) && (lastProducts.length || products.length)) {
    const nonColorWords = parseQuery(t).words.filter(
      w => !['color', 'colour', 'shade', 'finish', 'variant'].includes(w)
    );
    const targetList = lastProducts.length && nonColorWords.length === 0 ? lastProducts : products.length ? products : lastProducts;
    if (targetList.length) {
      const top = targetList.slice(0, 2);
      const summary = top.map(p => `${p.name} comes in ${formatColorList(p)}`).join(' · ');
      return `Here are the available colors: ${summary}. Want to check another piece or filter by a specific shade?`;
    }
  }

  // Size / fit question
  if (SIZE_Q_RX.test(t) && !products.length) {
    const sizeNote = memory?.preferredSize
      ? `I remember you like size ${memory.preferredSize}. `
      : '';
    return `${sizeNote}All pieces run across XS, S, M, L, XL, and XXL — boxy hoodies and overshirts have a slightly relaxed drape, while blazers and poplin shirts sit closer to true-to-size.`;
  }

  // Store policies / promo codes
  if (POLICY_RX.test(t) && !/\b(shirt|jacket|coat|hoodie|tee|trouser|bag|sneaker)\b/i.test(t)) {
    if (/promo|coupon|code|discount|welcome/i.test(t)) {
      return "You can use WELCOME10 at checkout for 10% off (up to ₹200), or try SLIKK200 / ARCHIVE20. Also, orders above ₹499 get free express shipping automatically.";
    }
    return "Express shipping is free above ₹499 (₹49 flat below), usually arriving in 3–5 days. Both Cash/Pay/UPI on Delivery and 7-day returns or exchanges are included.";
  }

  // Reference to "first one" / "second one" / "tell me more"
  if (/\b(first|1st|second|2nd|third|3rd|tell me more|details|about it|that one)\b/i.test(t) && lastProducts.length) {
    const idx = /\b(second|2nd)\b/i.test(t) ? 1 : /\b(third|3rd)\b/i.test(t) ? 2 : 0;
    const item = lastProducts[idx] || lastProducts[0];
    return `${item.name} (${fmt(item.price)}, ★ ${item.rating || 4.5}) — available in ${formatColorList(item)} with ${item.stock} in stock. ${item.description || ''}`;
  }

  // Product recommendations
  if (products.length) {
    const top = products[0];
    const runner = products[1];
    const colors = formatColorList(top);
    const intro = /\b(cheaper|budget|affordable)\b/i.test(t)
      ? `Keeping it budget-friendly, check out ${top.name} at ${fmt(top.price)}`
      : `Here's what caught my eye for you — ${top.name} at ${fmt(top.price)} (★ ${top.rating || 4.5})`;
    const second = runner ? `, or ${runner.name} (${fmt(runner.price)}) if you want another silhouette` : '';
    return `${intro}${second}. It's available in ${colors}. Want to narrow it down by color or budget?`;
  }

  // Polite conversational fallback when nothing in catalog matched
  const { max, min } = parseQuery(t);
  if (max || min) {
    return `Nothing in stock right now fits that exact price filter (${min ? `from ${fmt(min)}` : ''}${max ? ` under ${fmt(max)}` : ''}). Our pieces generally start around ₹1,690 for heavyweight tees — want me to pull our best picks near that range?`;
  }

  return "I want to make sure I get what you're looking for — are you browsing for a specific vibe or category (like hoodies, outerwear, shirts, or denim), or just hanging out to chat?";
}

router.delete('/memory', optionalAuth, wrap(async (req, res) => {
  if (req.user) {
    await User.updateOne({ _id: req.user._id }, { $unset: { chatMemory: 1 } });
  }
  res.json({ ok: true });
}));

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
    const lastProductIds = Array.isArray(req.body.lastProductIds) ? req.body.lastProductIds.slice(0, 5) : [];

    let userDoc = null;
    if (req.user?._id) {
      userDoc = await User.findById(req.user._id).select('name chatMemory');
    }

    const baseMemory = userDoc?.chatMemory?.toObject ? userDoc.chatMemory.toObject() : userDoc?.chatMemory || clientMemory;
    const isForgetting = FORGET_RX.test(text);

    let memory = isForgetting ? {} : mergeMemory(baseMemory, extractMemoryUpdates(text));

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

    const casualCheck = !wantsOrders ? handleCasualOrEmotional({ text, history, memory, user: req.user }) : null;

    // Only run catalog search if message has product/style/price intent or follows up on products
    const hasFollowUpIntent = /\b(cheaper|budget|affordable|color|colors|colour|colours|more|another|else|other|show|suggest|recommend|find|looking)\b/i.test(text);
    const parsed = parseQuery(text);
    const shouldSearch = !casualCheck && !wantsOrders && (parsed.words.length > 0 || parsed.max || parsed.min || hasFollowUpIntent);

    let products = [];
    if (shouldSearch) {
      const ctx = history
        .filter(m => m.role === 'user')
        .slice(-2)
        .map(m => m.content)
        .join(' ');
      const queryText = parsed.words.length || parsed.max || parsed.min ? text : `${ctx} ${text}`;
      products = await search(queryText, memory);
    }

    let reply;
    let mode = 'built-in';

    if (process.env.ANTHROPIC_API_KEY) {
      try {
        const catalogPool = products.length ? products : lastProducts;
        const catalog =
          catalogPool
            .map(
              p =>
                `- ${p.name} | ${p.category} | ${fmt(p.price)} | rating ${p.rating} | stock ${p.stock} | colors: ${formatColorList(p)} | ${p.description}`
            )
            .join('\n') || '(no specific product query in this turn)';
        const ordersText = !wantsOrders
          ? 'n/a'
          : !req.user
            ? 'The customer is NOT logged in; let them know politely to sign in to check order details.'
            : orders.length
              ? orders
                  .map(
                    o =>
                      `- #${String(o._id).slice(-6).toUpperCase()} | ${o.status} | ${fmt(o.total)} | ${o.items.map(i => `${i.name} x${i.qty}`).join(', ')} | placed ${o.createdAt.toDateString()}`
                  )
                  .join('\n')
              : 'The customer has no orders yet.';

        const system = buildSystemPrompt({ user: req.user, memory, catalog, ordersText });
        reply = await llm(system, [...history, { role: 'user', content: text }]);
        mode = 'llm';
      } catch (e) {
        console.error('LLM failed, using built-in engine:', e.message);
      }
    }

    if (!reply) {
      reply = casualCheck
        ? casualCheck.reply
        : buildSmartReply({
            text,
            history,
            products,
            orders,
            loggedIn: !!req.user,
            wantsOrders,
            memory,
            lastProducts,
          });
    }

    res.json({
      reply,
      mode,
      memory,
      products: products.slice(0, 3).map(brief),
    });
  })
);

module.exports = router;
