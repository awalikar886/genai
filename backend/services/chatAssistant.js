const STOP = new Set(
  'a an the i me my we you your is are am be to for of in on at with and or but suggest show find recommend recommendation good best top two three four five some any please can could would should want need looking look give tell what which who how do does did that this it its us under below over above than less more within upto up cheap cheaper budget around about suitable get buy one ones something hello hey between thanks thank hi yo okay ok come available option options detail details price cost much have got there them they make made work works mean really actually just even still compare comparison vs versus difference better'.split(
    ' '
  )
);

const PROMO_CODES = new Set(['WELCOME10', 'SLIKK200', 'ARCHIVE20']);
const VALID_SIZES = new Set(['XS', 'S', 'M', 'L', 'XL', 'XXL']);

const ORDER_RX = /\b(order|orders|track|tracking|deliver|delivery|shipment|shipped|status|cancel|refund|return|replace|replacement|package|payment issue)\b/i;
const CART_RX = /\b(cart|bag|checkout|add to bag|add to cart|remove from|delete from|update quantity|change quantity|qty|subtotal|apply code|apply promo|apply coupon)\b/i;
const COMPARE_RX = /\b(compare|comparison|versus|vs\.?|difference between|which is better|which one should i)\b/i;
const FORGET_RX = /\b(forget|clear memory|wipe memory|reset memory|erase memory|don'?t remember)\b/i;
const BORED_RX = /\b(?:(?:i'?m|i am|im|so|feeling|pretty|really)\s+)?bored\b|\b(?:nothing to do|entertain me)\b/i;
const CONFUSED_RX = /\b(i don'?t understand|don'?t get it|confused|explain again|what do you mean|make sense|simpler)\b/i;
const JOKE_RX = /\b(tell me a joke|joke|make me laugh|funny)\b/i;
const THANKS_RX = /\b(thanks|thank you|thx|tysm|appreciate it|cheers)\b/i;
const BYE_RX = /\b(bye|goodbye|see ya|later|cya|take care|good night|gn)\b/i;
const POLICY_RX = /\b(shipping|delivery fee|free shipping|return|exchange|cod|cash on delivery|upi|payment|promo|coupon|discount|code|welcome10|slikk200|archive20|refund)\b/i;
const COLOR_Q_RX = /\b(color|colors|colour|colours|shade|shades|finish|variant|variants)\b/i;
const SIZE_Q_RX = /\b(size|sizes|sizing|fit)\b/i;
const FRUSTRATED_RX = /\b(frustrated|annoyed|angry|upset|hate|worst|terrible|bad day|stressed|tired|broken|ugh|sucks|disappointed)\b/i;
const EXCITED_RX = /\b(excited|awesome|amazing|love it|got a job|interview|date|party|wedding|birthday|celebrat|happy)\b/i;
const GREETING_RX = /^(?:hi+|hey+|hello+|yo+|namaste|hola|sup|what'?s up|howdy|good (?:morning|afternoon|evening))\b[!.?\s]*$/i;
const HOW_ARE_YOU_RX = /\b(how are you|how'?s it going|how r u|how are things|how you doing)\b/i;
const HUMAN_SUPPORT_RX = /\b(human|agent|representative|support team|escalate|talk to someone|customer care|refund issue|payment failed)\b/i;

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

const USE_CASE_HINTS = [
  { rx: /\b(office|work|formal|meeting|interview|tailored|blazer)\b/i, useCase: 'office / smart-tailored' },
  { rx: /\b(winter|cold|warm|layering|rain)\b/i, useCase: 'winter / layering' },
  { rx: /\b(summer|breathable|hot|lightweight|linen)\b/i, useCase: 'warm-weather / breathable' },
  { rx: /\b(casual|everyday|streetwear|weekend|college|travel|chill)\b/i, useCase: 'casual / everyday' },
  { rx: /\b(party|evening|date|dinner|celebrat)\b/i, useCase: 'evening / occasion' },
];

const COMPLEMENTARY_MAP = {
  Outerwear: 'T-Shirts',
  Hoodies: 'Denim & Trousers',
  Shirts: 'Denim & Trousers',
  'T-Shirts': 'Denim & Trousers',
  'Denim & Trousers': 'Shirts',
  Accessories: 'Outerwear',
};

const num = (s, k) => parseFloat(s.replace(/,/g, '')) * (k ? 1000 : 1);
const fmt = n => '₹' + Number(n || 0).toLocaleString('en-IN');

const brief = p => ({
  _id: p._id,
  name: p.name,
  brand: p.brand || 'THE HOX',
  sku: p.sku || '',
  price: p.price,
  category: p.category,
  description: p.description || '',
  image: p.image,
  rating: p.rating,
  stock: p.stock,
  tags: p.tags || [],
  variants: p.variants || [],
});

const pick = (arr, seedText = '') => {
  if (!arr.length) return '';
  let sum = 0;
  for (let i = 0; i < seedText.length; i++) sum += seedText.charCodeAt(i);
  return arr[sum % arr.length];
};

function formatColorList(p) {
  const names = (p.variants || []).map(v => v.name || v.variantId).filter(Boolean);
  return names.length ? names.join(', ') : 'Obsidian, Warm Umber, Raw Cream, Sandstone';
}

function parseQuery(text) {
  const t = text.toLowerCase();
  let max;
  let min;
  let m = t.match(/(?:under|below|less than|within|upto|up to|max(?:imum)?|budget(?: of| around)?|around|<)\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d+)?)\s*(k)?/);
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
    .map(w => (w === 'hoodies' ? 'hoodie' : w.replace(/(ies)$/i, 'y').replace(/(es|s)$/, '')));
  return { min, max, words };
}

function expandWords(words) {
  const expanded = new Set(words);
  for (const w of words) {
    if (COLOR_SYNONYMS[w]) COLOR_SYNONYMS[w].forEach(c => expanded.add(c));
  }
  return [...expanded];
}

function detectSensitiveData(text) {
  if (/(?:^|\D)(?:\d[\s-]?){13,19}(?:\D|$)/.test(text)) {
    return "Quick heads-up for your security: please don't share full card numbers here in chat. All payments happen safely on the checkout screen (with Cash or UPI on Delivery supported too).";
  }
  if (/\b(my password is|otp is|cvv is|pin is)\b/i.test(text)) {
    return "For your account safety, never share your password, OTP, or PIN in chat. Use the Sign In or Checkout page directly whenever you need to authenticate.";
  }
  return null;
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

  const foundCats = CATEGORY_HINTS.filter(h => h.rx.test(text)).map(h => h.category);
  if (foundCats.length) updates.favoriteCategories = foundCats;

  return updates;
}

function mergeMemory(base = {}, updates = {}) {
  return {
    preferredName: updates.preferredName || base.preferredName || '',
    preferredSize: updates.preferredSize || base.preferredSize || '',
    budgetMax: updates.budgetMax || base.budgetMax || null,
    favoriteColors: [...new Set([...(base.favoriteColors || []), ...(updates.favoriteColors || [])])].slice(-4),
    favoriteCategories: [...new Set([...(base.favoriteCategories || []), ...(updates.favoriteCategories || [])])].slice(-3),
    notes: [...(base.notes || [])].slice(-5),
    updatedAt: new Date(),
  };
}

function extractDiscoveryUpdates(text, prev = {}) {
  const next = { ...prev };
  const cat = CATEGORY_HINTS.find(h => h.rx.test(text));
  if (cat) next.category = cat.category;

  const use = USE_CASE_HINTS.find(h => h.rx.test(text));
  if (use) next.useCase = use.useCase;

  const { min, max } = parseQuery(text);
  if (max) next.budgetMax = max;
  if (min) next.budgetMin = min;

  for (const key of Object.keys(COLOR_SYNONYMS)) {
    if (new RegExp(`\\b${key}\\b`, 'i').test(text)) next.color = key;
  }

  const sizeMatch = text.match(/\b(xs|s|m|l|xl|xxl)\b/i);
  if (sizeMatch) next.size = sizeMatch[1].toUpperCase();

  return next;
}

function scoreProduct(p, terms, memory, discovery) {
  const colorText = (p.variants || []).map(v => v.name || v.variantId || '').join(' ');
  const hay = [p.name, p.category, p.description, colorText, ...(p.tags || [])].join(' ').toLowerCase();
  const wordHits = terms.filter(w => hay.includes(w)).length;
  let score = wordHits;
  if (discovery?.category && p.category === discovery.category) score += 1.2;
  if (discovery?.color && COLOR_SYNONYMS[discovery.color]?.some(c => colorText.toLowerCase().includes(c))) score += 0.6;
  if (memory?.favoriteCategories?.includes(p.category)) score += 0.35;
  if (memory?.favoriteColors?.some(c => colorText.toLowerCase().includes(c.toLowerCase()))) score += 0.25;
  return { p, score, wordHits };
}

async function searchCatalog(Product, text, memory = {}, discovery = {}) {
  const { min, max, words } = parseQuery(text);
  const effectiveMax = max || discovery.budgetMax || (/\b(cheaper|budget|affordable)\b/i.test(text) ? memory.budgetMax : undefined);
  const effectiveMin = min || discovery.budgetMin;

  const priceFilter =
    effectiveMin || effectiveMax
      ? { ...(effectiveMin && { $gte: effectiveMin }), ...(effectiveMax && { $lte: effectiveMax }) }
      : null;

  const inStockFilter = { stock: { $gt: 0 }, ...(priceFilter && { price: priceFilter }) };
  const allInStock = await Product.find(inStockFilter).sort({ rating: -1 });
  const terms = expandWords(words);

  const scored = allInStock.map(p => scoreProduct(p, terms, memory, discovery));
  const hit = scored.filter(x => x.wordHits > 0).sort((a, b) => b.score - a.score || b.p.rating - a.p.rating);

  let inStock = [];
  if (hit.length) {
    inStock = hit.slice(0, 5).map(x => x.p);
  }
  if (inStock.length < 3 && discovery?.category) {
    const seenIds = new Set(inStock.map(p => String(p._id)));
    const catMatches = scored
      .filter(x => x.p.category === discovery.category && !seenIds.has(String(x.p._id)))
      .sort((a, b) => b.score - a.score || b.p.rating - a.p.rating)
      .map(x => x.p);
    inStock = [...inStock, ...catMatches].slice(0, 5);
  } else if (!inStock.length && words.length === 0) {
    inStock = scored.sort((a, b) => b.score - a.score || b.p.rating - a.p.rating).slice(0, 5).map(x => x.p);
  }

  // Check if a specifically requested item exists but is out of stock
  let outOfStockMatches = [];
  if (words.length > 0 && inStock.length === 0) {
    const outAll = await Product.find({ stock: { $lte: 0 } }).sort({ rating: -1 });
    outOfStockMatches = outAll
      .map(p => scoreProduct(p, terms, memory, discovery))
      .filter(x => x.wordHits > 0)
      .slice(0, 2)
      .map(x => x.p);

    if (outOfStockMatches.length) {
      const altCategory = outOfStockMatches[0].category;
      inStock = await Product.find({ stock: { $gt: 0 }, category: altCategory }).sort({ rating: -1 }).limit(3);
    }
  }

  // Find one relevant complementary piece from another category
  let complementary = null;
  if (inStock.length > 0) {
    const compCat = COMPLEMENTARY_MAP[inStock[0].category];
    if (compCat) {
      complementary = await Product.findOne({ stock: { $gt: 0 }, category: compCat }).sort({ rating: -1 });
    }
  }

  return { inStock, outOfStockMatches, complementary };
}

function buildComparison(products) {
  const items = products.slice(0, 3);
  if (items.length < 2) return null;

  const rows = [
    { label: 'Price', values: items.map(p => fmt(p.price)) },
    { label: 'Rating', values: items.map(p => `★ ${p.rating || 4.5} / 5`) },
    { label: 'Category', values: items.map(p => p.category) },
    { label: 'Availability', values: items.map(p => (p.stock > 0 ? `In Stock (${p.stock})` : 'Sold Out')) },
    { label: 'Colors', values: items.map(p => formatColorList(p)) },
    {
      label: 'Highlights',
      values: items.map(p => (p.description ? p.description.split(',')[0].slice(0, 68) : (p.tags || []).slice(0, 3).join(', '))),
    },
  ];

  const sortedByPrice = [...items].sort((a, b) => a.price - b.price);
  const sortedByRating = [...items].sort((a, b) => (b.rating || 0) - (a.rating || 0));
  const bestValue = sortedByPrice[0];
  const topRated = sortedByRating[0];

  const summary =
    bestValue._id.toString() === topRated._id.toString()
      ? `${bestValue.name} wins on both value (${fmt(bestValue.price)}) and rating (★ ${bestValue.rating}).`
      : `For budget value, ${bestValue.name} comes in lower at ${fmt(bestValue.price)}; for top customer rating, ${topRated.name} leads at ★ ${topRated.rating}.`;

  return {
    products: items.map(p => ({ _id: p._id, name: p.name })),
    rows,
    summary,
  };
}

function calculateCartTotals(cartItems = [], promoCode = '') {
  const subtotal = cartItems.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.qty || 1), 0);
  const shipping = subtotal === 0 || subtotal > 499 ? 0 : 49;
  const normalizedPromo = String(promoCode || '').trim().toUpperCase();
  const promoApplied = PROMO_CODES.has(normalizedPromo);
  const discount = promoApplied ? Math.min(200, Math.round(subtotal * 0.1)) : 0;
  const total = Math.max(0, subtotal + shipping - discount);
  return { subtotal, shipping, discount, total, promoApplied, promoCode: promoApplied ? normalizedPromo : '' };
}

function buildWhyReason(p, discovery) {
  const parts = [];
  if (discovery?.useCase) parts.push(`works well for ${discovery.useCase}`);
  if (p.rating >= 4.7) parts.push(`highly rated at ★ ${p.rating}`);
  if (p.stock > 0 && p.stock <= 15) parts.push(`${p.stock} currently in stock`);
  if (!parts.length && p.description) parts.push(p.description.split('.')[0]);
  return parts.join(' · ');
}

function formatCartText(cartSummary = []) {
  if (!Array.isArray(cartSummary) || !cartSummary.length) return 'Cart is currently empty.';
  const totals = calculateCartTotals(cartSummary);
  const lines = cartSummary.map(
    i => `- ${i.name} (${i.size || 'M'} · ${i.color || 'Obsidian'}) ×${i.qty} = ${fmt(Number(i.price) * Number(i.qty))}`
  );
  lines.push(`Subtotal: ${fmt(totals.subtotal)} | Shipping: ${totals.shipping === 0 ? 'Free' : fmt(totals.shipping)} | Estimated Total: ${fmt(totals.total)}`);
  return lines.join('\n');
}

function buildSystemPrompt({ user, memory, discovery, catalog, outOfStockText, ordersText, cartText }) {
  const userName = memory?.preferredName || (user?.name ? user.name.split(' ')[0] : '');
  const memBits = [];
  if (userName) memBits.push(`Customer first name: ${userName}`);
  if (memory?.preferredSize) memBits.push(`Preferred size: ${memory.preferredSize}`);
  if (memory?.favoriteColors?.length) memBits.push(`Preferred colors: ${memory.favoriteColors.join(', ')}`);
  if (memory?.favoriteCategories?.length) memBits.push(`Favorite categories: ${memory.favoriteCategories.join(', ')}`);
  if (memory?.budgetMax) memBits.push(`Budget ceiling: ${fmt(memory.budgetMax)}`);
  if (discovery?.category) memBits.push(`Current session category: ${discovery.category}`);
  if (discovery?.useCase) memBits.push(`Current use case: ${discovery.useCase}`);

  return `You are the human-like AI shopping companion, stylist, sales assistant, and customer-care specialist for THE HOX (contemporary fashion & accessories e-commerce boutique in India; prices in INR ₹).

BEHAVIOR RULES:
1. Talk naturally like an experienced human sales assistant — simple conversational language, contractions, no robotic intros, no repetitive greetings, no pushy sales pressure, no excessive emojis.
2. Keep simple answers short. Give clear bulleted specs/reasons or side-by-side comparisons when the customer asks for recommendations or comparisons.
3. Ask only 1–2 necessary clarifying questions at a time during discovery when requirements are vague; never re-ask information already given.
4. For recommendations, explain WHY each piece suits their need, state price, rating, stock availability, and available colors accurately. Only suggest a complementary piece or valid offer (WELCOME10, free shipping > ₹499) when genuinely helpful.
5. Never invent products, prices, discounts, stock, reviews, or claim an order/cart action succeeded unless confirmed. Never ask for passwords, OTPs, or full card numbers.
6. If a product is unavailable/out of stock, apologize naturally and suggest available in-stock alternatives.
7. For complex refunds or manual order changes after shipping, offer escalation to support@thehox.atelier.

STORE POLICIES (SOURCE OF TRUTH):
- Sizes: XS, S, M, L, XL, XXL
- Shipping: Free express shipping above ₹499 (₹49 flat below); 3–5 day delivery
- Returns & Payment: 7-day return & exchange window; Cash / Pay / UPI on Delivery; orders can be cancelled only while status is "Placed"
- Valid promo codes: WELCOME10, SLIKK200, ARCHIVE20 (10% off up to ₹200)

CUSTOMER PROFILE & MEMORY:
${memBits.length ? memBits.join(' | ') : 'Guest shopper / no saved preferences yet'}

CURRENT SHOPPING BAG:
${cartText}

MATCHING IN-STOCK PRODUCTS:
${catalog}

OUT-OF-STOCK MATCHES:
${outOfStockText}

CUSTOMER ORDERS:
${ordersText}`;
}

function explainPreviousSimply(history) {
  const prevBot = [...history].reverse().find(m => m.role === 'assistant')?.content || '';
  if (/WELCOME10|promo|discount|SLIKK200/i.test(prevBot)) {
    return "In short: add your items to the bag, enter WELCOME10 at checkout, and you get 10% off (up to ₹200). Plus, any bag over ₹499 gets free shipping automatically.";
  }
  if (/order|status|placed|shipped|delivered|cancel/i.test(prevBot)) {
    return "Basically, orders follow 4 steps: Placed → Shipped → Out for Delivery → Delivered. You can cancel anytime while it's still on Placed, and standard delivery takes 3–5 days.";
  }
  if (/color|variant|size/i.test(prevBot)) {
    return "Every product lists its exact available colors under Finish / Variant and sizes XS through XXL. Just pick your color and size before adding to bag.";
  }
  return "Sorry if I wasn't clear! Which part would you like me to break down — sizing, colors, pricing, promo codes, or how orders work?";
}

function findMentionedProduct(text, pool = []) {
  const t = text.toLowerCase();
  if (/\b(first|1st)\b/i.test(t) && pool[0]) return pool[0];
  if (/\b(second|2nd)\b/i.test(t) && pool[1]) return pool[1];
  if (/\b(third|3rd)\b/i.test(t) && pool[2]) return pool[2];
  return pool.find(p => t.includes(p.name.toLowerCase()) || p.name.toLowerCase().split(' ').some(w => w.length > 3 && t.includes(w))) || pool[0] || null;
}

function handleCasualOrSupport({ text, history, memory, user }) {
  const t = text.trim();
  const firstName = memory?.preferredName || (user?.name ? user.name.split(' ')[0] : '');
  const prevBot = [...history].reverse().find(m => m.role === 'assistant')?.content || '';

  const sensitiveWarning = detectSensitiveData(t);
  if (sensitiveWarning) return { reply: sensitiveWarning };

  if (FORGET_RX.test(t)) {
    return { reply: "Done — I've cleared your saved shopping preferences. Fresh start! What are you looking for today?", forgot: true };
  }

  if (GREETING_RX.test(t)) {
    const hi = firstName
      ? [`Hey ${firstName}! What are we shopping for today?`, `Hey ${firstName}! Good to see you — looking for anything specific today?`]
      : ["Hey! Looking for a specific style or outfit today, or just browsing?", "Hey there! What can I help you find today?"];
    return { reply: pick(hi, t) };
  }

  if (HOW_ARE_YOU_RX.test(t)) {
    return { reply: "Doing great, thanks for asking! Ready to help you find pieces, compare options, or check on an order. How's your day going?" };
  }

  if (BORED_RX.test(t)) {
    return { reply: "Haha, one of those days? Want to chat, do a quick style this-or-that, or look through a few standout pieces?" };
  }

  if (/bored/i.test(prevBot) || /this-or-that/i.test(prevBot)) {
    if (/\b(game|play|style|yes|sure|yeah)\b/i.test(t)) {
      return { reply: "Alright, quick pick: Heavyweight oversized hoodie + wide-leg denim, OR crisp tailored blazer + clean leather sneakers? Tell me which one feels more like you." };
    }
    if (/\b(chat|talk)\b/i.test(t)) {
      return { reply: "I'm down! Anything fun coming up this week — a trip, event, or just taking it easy?" };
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

  if (CONFUSED_RX.test(t)) return { reply: explainPreviousSimply(history) };

  if (FRUSTRATED_RX.test(t) && !ORDER_RX.test(t) && !CART_RX.test(t)) {
    return { reply: "Sorry you're having a rough time with that — let's sort it out calmly. Tell me what went wrong and I'll do my best to fix it." };
  }

  if (EXCITED_RX.test(t) && !/\b(shirt|jacket|coat|hoodie|tee|trouser|bag|sneaker|wear|outfit|dress)\b/i.test(t)) {
    return { reply: "That sounds awesome — congrats! If you want to put together a sharp outfit for it, just tell me the vibe and your budget." };
  }

  if (HUMAN_SUPPORT_RX.test(t)) {
    return {
      reply:
        "Of course — if you need human support for a special refund, payment dispute, or delivery change, you can reach our concierge team at support@thehox.atelier with your order ID (or share what happened here first so I can check if we can resolve it right away).",
    };
  }

  if (THANKS_RX.test(t)) return { reply: pick(["Anytime! Glad that helped.", "You got it — happy to help."], t) };
  if (BYE_RX.test(t)) return { reply: firstName ? `Catch you later, ${firstName}!` : "Catch you later — take care!" };

  if (/\b(phone|iphone|laptop|macbook|headphone|earbuds|tv|electronics)\b/i.test(t)) {
    return {
      reply: "Slight mix-up — THE HOX curates contemporary fashion & accessories rather than electronics. If you're browsing for outerwear, hoodies, shirts, tees, denim, bags, or sneakers, I can pull options right away!",
    };
  }

  return null;
}

function handleCartAssistant({ text, cartSummary, inStock, lastProducts, discovery }) {
  const t = text.trim();
  const pool = inStock.length ? inStock : lastProducts;

  if (/\b(go to checkout|open checkout|proceed to checkout|checkout now)\b/i.test(t)) {
    if (!cartSummary.length) {
      return { reply: "Your shopping bag is empty right now. Want me to recommend a few pieces to start with?" };
    }
    const totals = calculateCartTotals(cartSummary);
    return {
      reply: `Your bag has ${cartSummary.reduce((s, i) => s + i.qty, 0)} item(s) totaling ${fmt(totals.total)} (including ${totals.shipping === 0 ? 'free shipping' : fmt(totals.shipping) + ' shipping'}). Tap below whenever you're ready to head to checkout.`,
      pendingAction: { type: 'navigate', path: '/checkout', label: 'Proceed to Checkout' },
    };
  }

  if (/\b(open bag|open my bag|view bag|show bag|what'?s in my (?:cart|bag)|cart total|calculate total)\b/i.test(t)) {
    if (!cartSummary.length) {
      return { reply: "Your shopping bag is empty right now. Tell me what you're looking for and I can help you pick something out." };
    }
    const promoMatch = t.toUpperCase().match(/\b(WELCOME10|SLIKK200|ARCHIVE20)\b/);
    const totals = calculateCartTotals(cartSummary, promoMatch ? promoMatch[1] : '');
    const itemsLine = cartSummary.map(i => `• ${i.name} (${i.size || 'M'} · ${i.color || 'Obsidian'}) ×${i.qty} — ${fmt(i.price * i.qty)}`).join('\n');
    const promoLine = totals.promoApplied ? `\n• Promo (${totals.promoCode}): −${fmt(totals.discount)}` : '\n• Tip: code WELCOME10 saves 10% (up to ₹200) at checkout';
    return {
      reply: `Here's what's in your bag:\n${itemsLine}\n• Shipping: ${totals.shipping === 0 ? 'Free' : fmt(totals.shipping)}${promoLine}\n• Total: ${fmt(totals.total)}`,
      pendingAction: { type: 'navigate', path: '/cart', label: 'Open Full Bag' },
    };
  }

  const promoOnly = t.toUpperCase().match(/\b(WELCOME10|SLIKK200|ARCHIVE20)\b/);
  if (promoOnly && /\b(apply|use|code|promo|coupon|discount)\b/i.test(t)) {
    if (!cartSummary.length) {
      return { reply: `Code ${promoOnly[1]} is valid for 10% off (up to ₹200) once you add items to your bag.` };
    }
    const totals = calculateCartTotals(cartSummary, promoOnly[1]);
    return {
      reply: `With ${promoOnly[1]} applied, you save ${fmt(totals.discount)} — bringing your bag total to ${fmt(totals.total)} (shipping: ${totals.shipping === 0 ? 'Free' : fmt(totals.shipping)}). You can enter ${promoOnly[1]} in your Bag or at Checkout.`,
      pendingAction: { type: 'navigate', path: '/checkout', label: 'Apply at Checkout' },
    };
  }

  if (/\b(remove|delete)\b/i.test(t) && cartSummary.length) {
    const target = findMentionedProduct(t, cartSummary);
    if (target) {
      return {
        reply: `Want me to remove ${target.name} (${target.size || 'M'} · ${target.color || 'Obsidian'}) from your bag?`,
        pendingAction: {
          type: 'remove_from_cart',
          cartKey: target.cartKey,
          productId: target._id,
          productName: target.name,
          label: `Confirm Remove`,
        },
      };
    }
  }

  const qtyMatch = t.match(/\b(?:update|change|set)\s+(?:quantity|qty)\s+(?:to\s+)?(\d+)\b/i);
  if (qtyMatch && cartSummary.length) {
    const qty = Math.max(1, Math.min(10, parseInt(qtyMatch[1], 10)));
    const target = findMentionedProduct(t, cartSummary);
    if (target) {
      return {
        reply: `Should I update ${target.name} quantity to ${qty}?`,
        pendingAction: {
          type: 'update_qty',
          cartKey: target.cartKey,
          productName: target.name,
          qty,
          label: `Set Qty to ${qty}`,
        },
      };
    }
  }

  if (/\b(add|put|buy)\b/i.test(t) && /\b(cart|bag|it|one|this|that)\b/i.test(t) && pool.length) {
    const target = findMentionedProduct(t, pool);
    if (target) {
      if (target.stock <= 0) {
        return { reply: `Sorry, ${target.name} is currently sold out so I can't add it to your bag. Would you like me to suggest a similar available piece?` };
      }
      const sizeMatch = t.match(/\b(xs|s|m|l|xl|xxl)\b/i);
      const size = sizeMatch ? sizeMatch[1].toUpperCase() : discovery.size || 'M';
      const variants = target.variants || [];
      const colorMatch = variants.find(v => t.toLowerCase().includes((v.name || '').toLowerCase()));
      const color = colorMatch ? colorMatch.name : variants[0]?.name || 'Obsidian';
      const countMatch = t.match(/\b(\d+)\b/);
      const qty = countMatch && Number(countMatch[1]) <= 5 ? Math.max(1, Number(countMatch[1])) : 1;

      return {
        reply: `Ready to add ${qty} × ${target.name} (Size ${size} · ${color}, ${fmt(target.price * qty)}) to your bag — confirm below?`,
        pendingAction: {
          type: 'add_to_cart',
          product: brief(target),
          qty,
          size,
          color,
          label: `Confirm Add (${size} · ${color})`,
        },
      };
    }
  }

  return null;
}

function handleBuiltInConversation({
  text,
  history,
  memory,
  discovery,
  inStock,
  outOfStockMatches,
  complementary,
  lastProducts,
  orders,
  loggedIn,
  cartSummary,
}) {
  const t = text.trim();

  const casual = !ORDER_RX.test(t) && !CART_RX.test(t) ? handleCasualOrSupport({ text: t, history, memory }) : null;
  if (casual) return { ...casual, products: [] };

  // Order tracking, cancellation & after-sales support
  if (ORDER_RX.test(t)) {
    if (!loggedIn) {
      return {
        reply: "I can pull up your live order details once you're signed in. Standard delivery takes 3–5 days, 7-day returns apply after delivery, and orders can be cancelled anytime while they're still \"Placed\".",
        pendingAction: { type: 'navigate', path: '/login', label: 'Sign In to View Orders' },
        products: [],
      };
    }
    if (!orders.length) {
      return { reply: "You haven't placed any orders on this account yet. Once you place one, I can track every delivery milestone or help with cancellations right here.", products: [] };
    }

    if (/\bcancel\b/i.test(t)) {
      const codeMatch = t.match(/#?([a-f0-9]{6})\b/i);
      const targetOrder = codeMatch
        ? orders.find(o => String(o._id).slice(-6).toLowerCase() === codeMatch[1].toLowerCase())
        : orders[0];
      if (!targetOrder) {
        return { reply: "I couldn't find that order ID under your account. Want me to list your recent orders instead?", products: [] };
      }
      const shortId = String(targetOrder._id).slice(-6).toUpperCase();
      if (targetOrder.status !== 'Placed') {
        return {
          reply: `Order #${shortId} is currently "${targetOrder.status}", so it can't be self-cancelled online (cancellations are only open while status is "Placed"). For urgent help, reach out to support@thehox.atelier with #${shortId}.`,
          products: [],
        };
      }
      return {
        reply: `Order #${shortId} (${fmt(targetOrder.total)}) is still in "Placed" status and eligible for cancellation. Confirm below if you want me to cancel it and restore the items to stock.`,
        pendingAction: {
          type: 'cancel_order',
          orderId: targetOrder._id,
          orderCode: shortId,
          label: `Confirm Cancel #${shortId}`,
        },
        products: [],
      };
    }

    const lines = orders.map(
      o => `• #${String(o._id).slice(-6).toUpperCase()} — ${o.status} — ${fmt(o.total)} (${o.items.map(i => `${i.name} ×${i.qty}`).join(', ')})`
    );
    return {
      reply: `Here's the latest on your ${orders.length === 1 ? 'order' : 'orders'}:\n${lines.join('\n')}\n\nStandard delivery takes 3–5 days. Need to cancel a "Placed" order or have a return question?`,
      products: [],
    };
  }

  // Cart & Checkout assistant
  const cartResult = handleCartAssistant({ text: t, cartSummary, inStock, lastProducts, discovery });
  if (cartResult) return { ...cartResult, products: [] };

  // Side-by-side product comparison
  if (COMPARE_RX.test(t)) {
    const nonCompareWords = parseQuery(t).words.filter(w => !['them', 'these', 'those', 'both', 'two', 'three'].includes(w));
    const pool =
      lastProducts.length >= 2 && nonCompareWords.length === 0
        ? lastProducts
        : inStock.length >= 2
          ? inStock
          : [...lastProducts, ...inStock];
    const unique = [];
    const seen = new Set();
    for (const p of pool) {
      const id = String(p._id);
      if (!seen.has(id)) {
        seen.add(id);
        unique.push(p);
      }
    }
    const comparison = buildComparison(unique);
    if (comparison) {
      return {
        reply: `Here's a side-by-side comparison. ${comparison.summary} Which matters more to you here — budget or fabric/style?`,
        comparison,
        products: unique.slice(0, 3),
      };
    }
    return { reply: "Tell me which two pieces or categories you'd like to compare (for example, \"compare trench coat and blazer\") and I'll put them side by side.", products: [] };
  }

  // Out-of-stock apology + alternatives
  if (outOfStockMatches.length) {
    const oos = outOfStockMatches[0];
    if (inStock.length) {
      return {
        reply: `Sorry — ${oos.name} is currently out of stock. Here are the closest in-stock ${oos.category.toLowerCase()} alternatives available right now:`,
        products: inStock.slice(0, 3),
      };
    }
    return { reply: `Sorry, ${oos.name} is currently out of stock and I don't have an exact match in stock right now. Want to browse another category?`, products: [] };
  }

  // Color follow-up on discussed products
  if (COLOR_Q_RX.test(t) && (lastProducts.length || inStock.length)) {
    const nonColorWords = parseQuery(t).words.filter(w => !['color', 'colour', 'shade', 'finish', 'variant'].includes(w));
    const targetList = lastProducts.length && nonColorWords.length === 0 ? lastProducts : inStock.length ? inStock : lastProducts;
    if (targetList.length) {
      const summary = targetList
        .slice(0, 2)
        .map(p => `${p.name} comes in ${formatColorList(p)}`)
        .join(' · ');
      return {
        reply: `Available colors: ${summary}. Want me to add one of these to your bag, or check another shade?`,
        products: targetList.slice(0, 2),
      };
    }
  }

  // Size / fit guide
  if (SIZE_Q_RX.test(t) && !inStock.length) {
    const sizeNote = memory?.preferredSize ? `I've noted you usually wear ${memory.preferredSize}. ` : '';
    return {
      reply: `${sizeNote}We carry XS, S, M, L, XL, and XXL. Boxy hoodies and overshirts have a relaxed fit, while tailored blazers and poplin shirts run true to size.`,
      products: [],
    };
  }

  // Policies / promo info
  if (POLICY_RX.test(t) && !CATEGORY_HINTS.some(h => h.rx.test(t))) {
    if (/promo|coupon|code|discount|welcome|slikk|archive/i.test(t)) {
      return { reply: "Valid promo codes right now are WELCOME10, SLIKK200, and ARCHIVE20 (10% off up to ₹200). Orders above ₹499 also ship free.", products: [] };
    }
    return { reply: "Express shipping is free above ₹499 (₹49 flat below), arriving in 3–5 days. Cash/Pay/UPI on Delivery and 7-day returns or exchanges are supported.", products: [] };
  }

  // Specific detail follow-up ("first one", "tell me more")
  if (/\b(first|1st|second|2nd|third|3rd|tell me more|details|about it|that one)\b/i.test(t) && lastProducts.length) {
    const item = findMentionedProduct(t, lastProducts);
    if (item) {
      return {
        reply: `${item.name} — ${fmt(item.price)} (★ ${item.rating || 4.5}, ${item.stock} in stock).\n• Available colors: ${formatColorList(item)}\n• Details: ${item.description}\nWant me to add it to your bag or compare it with another option?`,
        products: [item],
      };
    }
  }

  // Broad discovery question when user names just a broad category without budget/use/color
  const parsed = parseQuery(t);
  const justBroadCategory =
    CATEGORY_HINTS.some(h => h.rx.test(t)) &&
    !parsed.max &&
    !parsed.min &&
    !discovery.budgetMax &&
    !discovery.useCase &&
    !discovery.color &&
    t.split(/\s+/).length <= 5 &&
    !/\b(all|show|recommend|suggest|best|trending|cheaper)\b/i.test(t);

  if (justBroadCategory && inStock.length) {
    const catName = CATEGORY_HINTS.find(h => h.rx.test(t)).category;
    return {
      reply: `Sure! For ${catName.toLowerCase()}, what's the occasion or vibe you're going for (casual everyday, office, or layering) — and roughly what budget do you have in mind?`,
      products: inStock.slice(0, 2),
    };
  }

  // Personalized recommendations with WHY + specs + complementary + offer
  if (inStock.length) {
    const top = inStock[0];
    const runner = inStock[1];
    const why = buildWhyReason(top, discovery);
    const lines = [
      `• **${top.name}** (${fmt(top.price)}, ★ ${top.rating || 4.5}, ${top.stock} in stock) — ${why}. Colors: ${formatColorList(top)}.`,
    ];
    if (runner) {
      lines.push(`• **${runner.name}** (${fmt(runner.price)}, ★ ${runner.rating || 4.5}) — great alternative if you want another silhouette.`);
    }
    const compHint = complementary && complementary._id.toString() !== top._id.toString()
      ? `\n\nPairs nicely with ${complementary.name} (${fmt(complementary.price)}) if you're building a full outfit.`
      : '';
    const offerHint = top.price > 499 ? ' Ships free, and code WELCOME10 takes 10% off (up to ₹200).' : '';

    return {
      reply: `Here's what fits best:\n${lines.join('\n')}${compHint}${offerHint}\n\nWant to compare these side-by-side or add one to your bag?`,
      products: inStock.slice(0, 3),
    };
  }

  if (parsed.max || parsed.min) {
    return {
      reply: `Nothing in stock right now matches that exact budget (${parsed.min ? `from ${fmt(parsed.min)}` : ''}${parsed.max ? ` under ${fmt(parsed.max)}` : ''}). Our pieces generally start at ₹1,690 — want me to show options near that price?`,
      products: [],
    };
  }

  return {
    reply: "Tell me a bit more about what you're after — category (hoodies, outerwear, shirts, denim, accessories), preferred colors, or budget — and I'll narrow down the best matches.",
    products: [],
  };
}

module.exports = {
  PROMO_CODES,
  VALID_SIZES,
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
  buildComparison,
  calculateCartTotals,
  formatColorList,
  formatCartText,
  buildSystemPrompt,
  handleBuiltInConversation,
};
