const {
  INTENTS,
  COLOR_SYNONYMS,
  CATEGORY_HINTS,
  STYLING_RX,
  FORGET_RX,
  GREETING_RX,
  CASUAL_RX,
  THANKS_RX,
  BYE_RX,
  FRUSTRATED_RX,
  EXCITED_RX,
  CONFUSED_RX,
  normalizeInformalText,
  parseQuery,
  extractMemoryUpdates,
  mergeMemory,
  extractDiscoveryUpdates,
  classifyIntent,
} = require('./chatNlu');

const PROMO_CODES = new Set(['WELCOME10', 'SLIKK200', 'ARCHIVE20']);
const VALID_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const POLICY_RX = /\b(shipping|delivery fee|free shipping|return|exchange|cod|cash on delivery|upi|payment|promo|coupon|discount|code|welcome10|slikk200|archive20|refund)\b/i;
const HUMAN_SUPPORT_RX = /\b(human|agent|representative|support team|escalate|talk to someone|customer care|refund issue|payment failed|payment issue|damaged|wrong item)\b/i;

const COMPLEMENTARY_MAP = {
  Outerwear: 'T-Shirts',
  Hoodies: 'Denim & Trousers',
  Shirts: 'Denim & Trousers',
  'T-Shirts': 'Denim & Trousers',
  'Denim & Trousers': 'Shirts',
  Accessories: 'Outerwear',
};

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
  sizes: VALID_SIZES,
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
  return names.length ? names.join(', ') : '';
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

function matchesColorFilter(product, colorKey) {
  if (!colorKey) return true;
  const synonyms = COLOR_SYNONYMS[colorKey.toLowerCase()] || [colorKey.toLowerCase()];
  const variantText = (product.variants || []).map(v => (v.name || v.variantId || '').toLowerCase()).join(' ');
  const fullText = `${variantText} ${(product.name || '').toLowerCase()} ${(product.tags || []).join(' ').toLowerCase()}`;
  return synonyms.some(s => fullText.includes(s)) || fullText.includes(colorKey.toLowerCase());
}

function matchesFitFilter(product, fitKey) {
  if (!fitKey) return true;
  const hay = `${product.name || ''} ${product.description || ''} ${(product.tags || []).join(' ')}`.toLowerCase();
  if (fitKey === 'oversized') return /\b(oversized|boxy|drop-shoulder|wide-leg|relaxed|loose|baggy)\b/i.test(hay);
  if (fitKey === 'tailored') return /\b(tailored|double-breasted|pleated|structured|poplin|silk|blazer)\b/i.test(hay);
  if (fitKey === 'regular') return /\b(straight|classic|regular|everyday|crewneck|pullover)\b/i.test(hay);
  if (fitKey === 'heavyweight') return /\b(heavyweight|520gsm|420gsm|300gsm|fleece|wool|14oz)\b/i.test(hay);
  if (fitKey === 'washed') return /\b(washed|distressed|enzyme|pigment|faded|vintage)\b/i.test(hay);
  return hay.includes(fitKey.toLowerCase());
}

function expandTerms(words) {
  const expanded = new Set(words);
  for (const w of words) {
    if (COLOR_SYNONYMS[w]) COLOR_SYNONYMS[w].forEach(c => expanded.add(c));
  }
  return [...expanded];
}

function scoreProduct(p, terms, memory) {
  const colorText = (p.variants || []).map(v => v.name || v.variantId || '').join(' ');
  const hay = [p.name, p.category, p.description, colorText, ...(p.tags || [])].join(' ').toLowerCase();
  const wordHits = terms.filter(w => hay.includes(w)).length;
  let score = wordHits;
  if (memory?.favoriteCategories?.includes(p.category)) score += 0.35;
  if (memory?.favoriteColors?.some(c => matchesColorFilter(p, c))) score += 0.25;
  return { p, score, wordHits };
}

function sortMongoSpec(sortBy) {
  if (sortBy === 'price_asc') return { price: 1, rating: -1 };
  if (sortBy === 'price_desc') return { price: -1, rating: -1 };
  if (sortBy === 'latest') return { createdAt: -1 };
  return { rating: -1 };
}

async function searchCatalog(Product, { text, memory = {}, discovery = {}, lastProducts = [] }) {
  const parsed = parseQuery(text);
  const lastPrices = lastProducts.map(p => Number(p.price)).filter(n => n > 0);
  const lastMinPrice = lastPrices.length ? Math.min(...lastPrices) : null;

  let effectiveMax = parsed.max || discovery.budgetMax || null;
  if (parsed.isCheaperQuery && lastMinPrice) {
    effectiveMax = effectiveMax ? Math.min(effectiveMax, lastMinPrice - 1) : lastMinPrice - 1;
  }
  const effectiveMin = parsed.min || discovery.budgetMin || null;

  const excludeSet = new Set((discovery.excludeIds || []).map(String));
  if (parsed.isCheaperQuery || parsed.isMoreOptions) {
    const prevIds = parsed.isMoreOptions ? (discovery.shownIds || []) : lastProducts.map(p => p._id);
    prevIds.forEach(id => excludeSet.add(String(id)));
  }

  const baseFilter = { stock: { $gt: 0 } };
  if (discovery.category) baseFilter.category = discovery.category;
  if (effectiveMin || effectiveMax) {
    baseFilter.price = {
      ...(effectiveMin && { $gte: effectiveMin }),
      ...(effectiveMax !== null && effectiveMax >= 0 && { $lte: effectiveMax }),
    };
  }
  if (excludeSet.size) {
    baseFilter._id = { $nin: [...excludeSet] };
  }

  const sortOrder = sortMongoSpec(parsed.sortBy || discovery.sortBy);
  const candidates = await Product.find(baseFilter).sort(sortOrder);
  const terms = expandTerms(parsed.words);

  // Filter strictly by color & fit when active in discovery
  let filtered = candidates.filter(p => matchesColorFilter(p, discovery.color) && matchesFitFilter(p, discovery.fit));

  // If keywords exist beyond category/color/fit, prefer keyword hits
  if (terms.length > 0) {
    const scored = filtered.map(p => scoreProduct(p, terms, memory));
    const hits = scored.filter(x => x.wordHits > 0);
    if (hits.length) {
      filtered = hits.sort((a, b) => (parsed.sortBy ? 0 : b.score - a.score)).map(x => x.p);
    } else {
      const outAll = await Product.find({ stock: { $lte: 0 } }).sort({ rating: -1 });
      const outHits = outAll
        .map(p => scoreProduct(p, terms, memory))
        .filter(x => x.wordHits > 0);
      if (outHits.length) {
        const outOfStockMatches = outHits.slice(0, 2).map(x => x.p);
        const altCategory = outOfStockMatches[0].category;
        const nearestFallback = await Product.find({ stock: { $gt: 0 }, category: altCategory }).sort({ rating: -1 }).limit(3);
        return { inStock: [], outOfStockMatches, nearestFallback, reason: 'out_of_stock', effectiveMax };
      }
      if (!discovery.category && !discovery.color && !discovery.fit) {
        filtered = [];
      }
    }
  }

  let inStock = filtered.slice(0, 4);
  let outOfStockMatches = [];
  let nearestFallback = [];
  let reason = '';

  // Handle "same in <color>" anchor product check
  if (parsed.isSameInColor && discovery.anchorProductId && discovery.color) {
    const anchor = lastProducts.find(p => String(p._id) === discovery.anchorProductId) || lastProducts[0];
    if (anchor && matchesColorFilter(anchor, discovery.color)) {
      inStock = [anchor, ...inStock.filter(p => String(p._id) !== String(anchor._id))].slice(0, 4);
      reason = 'same_product_has_color';
    }
  }

  // If strict filters yielded zero results, check out-of-stock or compute honest nearest fallback
  if (!inStock.length) {
    if (terms.length > 0) {
      const outAll = await Product.find({ stock: { $lte: 0 } }).sort({ rating: -1 });
      outOfStockMatches = outAll
        .map(p => scoreProduct(p, terms, memory))
        .filter(x => x.wordHits > 0)
        .slice(0, 2)
        .map(x => x.p);
      if (outOfStockMatches.length) {
        const altCategory = outOfStockMatches[0].category;
        nearestFallback = await Product.find({ stock: { $gt: 0 }, category: altCategory }).sort({ rating: -1 }).limit(3);
        reason = 'out_of_stock';
        return { inStock, outOfStockMatches, nearestFallback, reason, effectiveMax };
      }
    }

    // Check nearest alternatives in same category (ignoring budget/color/exclude if needed)
    if (parsed.isCheaperQuery) {
      reason = 'no_cheaper_in_filter';
      if (discovery.category) {
        const crossCat = await Product.find({
          stock: { $gt: 0 },
          ...(effectiveMax !== null && effectiveMax >= 0 && { price: { $lte: effectiveMax } }),
        })
          .sort({ price: 1 })
          .limit(3);
        nearestFallback = crossCat;
      }
    } else if (parsed.isMoreOptions && discovery.category) {
      reason = 'no_more_options';
    } else if (discovery.category) {
      reason = 'no_strict_match';
      const catPool = await Product.find({ stock: { $gt: 0 }, category: discovery.category }).sort({ price: 1 }).limit(3);
      nearestFallback = catPool;
    }
  }

  return { inStock, outOfStockMatches, nearestFallback, reason, effectiveMax };
}

async function buildOutfitRecommendation(Product, { text, discovery = {}, lastProducts = [], memory = {} }) {
  const norm = normalizeInformalText(text).toLowerCase();
  const parsed = parseQuery(norm);
  const budget = parsed.max || discovery.budgetMax || memory.budgetMax || null;

  if (/\b(oversized vs regular|oversized or regular|between oversized and regular)\b/i.test(norm)) {
    return {
      reply:
        "Here's the quick breakdown:\n• **Oversized / Boxy**: Dropped shoulders and wider chest drape — best for relaxed streetwear layering over tees and wide-leg denim.\n• **Regular / Tailored**: Cleaner shoulder line and structured silhouette — sharper for office, dinners, or under blazers.\n\nIf you tell me the occasion or piece you're looking at, I can pull the best options in either fit.",
      products: [],
    };
  }

  if (/\b(colors go well|colours go well|which colou?rs)\b/i.test(norm)) {
    return {
      reply:
        "A few foolproof HOX palette pairings:\n• **Obsidian / Charcoal** + Raw Cream, Sandstone, or Raw Indigo\n• **Camel / Warm Umber** + Optic White, Charcoal, or Espresso\n• **Olive / Sage** + Natural Flax, Chalk White, or Washed Black\n\nWant me to put together pieces in one of these palettes?",
      products: [],
    };
  }

  // "What should I wear with this hoodie?" or "What goes well with black trousers?"
  if (/\b(wear with|pair with|goes well with|style this)\b/i.test(norm)) {
    const baseItem = lastProducts[0];
    const wantsBottom = /\b(hoodie|shirt|tshirt|t-shirt|tee|jacket|coat|blazer)\b/i.test(norm) ||
      (baseItem && ['Hoodies', 'Shirts', 'T-Shirts', 'Outerwear'].includes(baseItem.category));
    const targetCats = wantsBottom ? ['Denim & Trousers', 'Accessories'] : ['Shirts', 'T-Shirts', 'Outerwear'];

    const picks = [];
    for (const cat of targetCats) {
      const item = await Product.findOne({ stock: { $gt: 0 }, category: cat }).sort({ rating: -1 });
      if (item) picks.push(item);
    }

    if (picks.length) {
      const subject = baseItem ? baseItem.name : 'that piece';
      const lines = picks.map(p => `• **${p.name}** (${fmt(p.price)}, ★ ${p.rating || 4.5}) — ${p.category} in ${formatColorList(p)}`);
      return {
        reply: `To balance ${subject}, I'd pair it with:\n${lines.join('\n')}\n\nKeep contrast clean (e.g. dark top with sandstone/raw indigo, or neutral tones layered together).`,
        products: picks,
      };
    }
  }

  // Complete outfit / party / streetwear look (respecting budget like ₹8,000)
  const isPartyOrSmart = /\b(party|evening|date|office|formal)\b/i.test(norm);
  const targetCats = isPartyOrSmart
    ? ['Shirts', 'Denim & Trousers', 'Outerwear']
    : ['Hoodies', 'Denim & Trousers', 'Accessories'];

  const poolByCat = await Promise.all(
    targetCats.map(cat => Product.find({ stock: { $gt: 0 }, category: cat }).sort({ price: 1 }))
  );

  let outfit = [];
  for (const list of poolByCat) {
    if (list.length) outfit.push(list[0]);
  }

  // If budget given, try upgrading items within budget, or trim to stay <= budget
  if (budget && outfit.length) {
    let total = outfit.reduce((s, p) => s + p.price, 0);
    while (total > budget && outfit.length > 1) {
      outfit.sort((a, b) => b.price - a.price);
      outfit.shift();
      total = outfit.reduce((s, p) => s + p.price, 0);
    }
    if (total > budget) {
      // Fallback: pick cheapest items across Tees + Denim/Accessories under budget
      const cheapAll = await Product.find({ stock: { $gt: 0 }, price: { $lte: budget } }).sort({ price: 1 }).limit(6);
      outfit = [];
      let sum = 0;
      const usedCats = new Set();
      for (const item of cheapAll) {
        if (!usedCats.has(item.category) && sum + item.price <= budget) {
          outfit.push(item);
          usedCats.add(item.category);
          sum += item.price;
        }
        if (outfit.length >= 3) break;
      }
    }
  }

  if (!outfit.length) {
    return {
      reply: budget
        ? `It's tough to build a multi-piece outfit strictly under ${fmt(budget)} since single pieces start at ₹1,690. Want me to show our best standalone pieces under ${fmt(budget)} instead?`
        : "Tell me the occasion and rough budget, and I'll put together a full HOX look for you.",
      products: [],
    };
  }

  const total = outfit.reduce((s, p) => s + p.price, 0);
  const lookLabel = isPartyOrSmart ? 'sharp evening/smart look' : 'minimal streetwear outfit';
  const lines = outfit.map(p => `• **${p.name}** — ${fmt(p.price)} (${formatColorList(p)})`);
  const offer = total > 499 ? ' Code WELCOME10 saves up to ₹200 and shipping is free.' : '';

  return {
    reply: `Here's a ${lookLabel}${budget ? ` under ${fmt(budget)}` : ''}:\n${lines.join('\n')}\n\nTotal look: **${fmt(total)}**.${offer}`,
    products: outfit,
  };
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
      label: 'Material & Fit',
      values: items.map(p => (p.description ? p.description.split('.')[0].slice(0, 72) : (p.tags || []).slice(0, 3).join(', '))),
    },
  ];

  const sortedByPrice = [...items].sort((a, b) => a.price - b.price);
  const sortedByRating = [...items].sort((a, b) => (b.rating || 0) - (a.rating || 0));
  const bestValue = sortedByPrice[0];
  const topRated = sortedByRating[0];

  const summary =
    String(bestValue._id) === String(topRated._id)
      ? `${bestValue.name} offers both the lower price (${fmt(bestValue.price)}) and highest rating (★ ${bestValue.rating}).`
      : `${bestValue.name} is the better value pick at ${fmt(bestValue.price)}, while ${topRated.name} leads on customer rating at ★ ${topRated.rating}.`;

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

function formatCartText(cartSummary = []) {
  if (!Array.isArray(cartSummary) || !cartSummary.length) return 'Cart is currently empty.';
  const totals = calculateCartTotals(cartSummary);
  const lines = cartSummary.map(
    i => `- ${i.name} (${i.size || 'M'} · ${i.color || 'Obsidian'}) ×${i.qty} = ${fmt(Number(i.price) * Number(i.qty))}`
  );
  lines.push(`Subtotal: ${fmt(totals.subtotal)} | Shipping: ${totals.shipping === 0 ? 'Free' : fmt(totals.shipping)} | Total: ${fmt(totals.total)}`);
  return lines.join('\n');
}

function findMentionedProduct(text, pool = []) {
  const t = text.toLowerCase();
  if (/\b(first|1st)\b/i.test(t) && pool[0]) return pool[0];
  if (/\b(second|2nd)\b/i.test(t) && pool[1]) return pool[1];
  if (/\b(third|3rd)\b/i.test(t) && pool[2]) return pool[2];
  return (
    pool.find(
      p => t.includes(p.name.toLowerCase()) || p.name.toLowerCase().split(' ').some(w => w.length > 3 && t.includes(w))
    ) ||
    pool[0] ||
    null
  );
}

function explainPreviousSimply(history) {
  const prevBot = [...history].reverse().find(m => m.role === 'assistant')?.content || '';
  if (/WELCOME10|promo|discount|SLIKK200/i.test(prevBot)) {
    return "In short: add items to your bag, type WELCOME10 at checkout, and it takes 10% off (up to ₹200). Plus, orders over ₹499 ship free.";
  }
  if (/order|status|placed|shipped|delivered|cancel/i.test(prevBot)) {
    return "Orders go through 4 stages: Placed → Shipped → Out for Delivery → Delivered. You can cancel anytime while it's still Placed, and delivery takes 3–5 days.";
  }
  if (/color|variant|size/i.test(prevBot)) {
    return "Each piece lists its available colors under Finish / Variant and sizes XS through XXL. Pick the color and size you want before adding to bag.";
  }
  return "Sorry if that was unclear! Which part should I break down — sizing, colors, pricing, promo codes, or orders?";
}

function handleCasualOrGreeting({ intent, text, history, memory, user }) {
  const t = normalizeInformalText(text).trim();
  const firstName = memory?.preferredName || (user?.name ? user.name.split(' ')[0] : '');
  const prevBot = [...history].reverse().find(m => m.role === 'assistant')?.content || '';

  if (FORGET_RX.test(t)) {
    return { reply: "Done — I've cleared your saved preferences. Fresh start!", forgot: true, products: [] };
  }

  if (intent === INTENTS.GREETING || GREETING_RX.test(t)) {
    const hi = firstName
      ? [`Hey ${firstName}! What's up? How's your day going?`, `Hey ${firstName}! Good to see you — how's your day going?`]
      : ["Hey! What's up? How's your day going?", "Hey there! How's your day going so far?"];
    return { reply: pick(hi, t), products: [] };
  }

  if (/\b(what are you doing|whatcha doing|what u doing)\b/i.test(t)) {
    return { reply: "Just hanging out here at HOX, ready for a good conversation. What about you?", products: [] };
  }

  if (/\b(just want to chat|want to chat|wanna chat|talk to me|chat with me)\b/i.test(t)) {
    return { reply: "Haha, absolutely! No shopping pressure here. What's on your mind?", products: [] };
  }

  if (/\b(are you an? ai|are you human|are you a robot|who are you)\b/i.test(t)) {
    return { reply: "I'm HOX AI — an AI assistant built to chat naturally and help you shop at THE HOX whenever you need.", products: [] };
  }

  if (/\b(?:(?:i'?m|i am|im|so|feeling|pretty|really)\s+)?bored\b|\b(?:nothing to do|entertain me)\b/i.test(t)) {
    return { reply: "One of those days? Want to talk about something random or hear a quick joke?", products: [] };
  }

  if (/bored|something random|hear a quick joke/i.test(prevBot)) {
    if (/\b(joke|yes|sure|yeah|random|chat|talk)\b/i.test(t)) {
      return {
        reply: /\bjoke\b/i.test(t)
          ? "Why did the minimalist wardrobe refuse to argue? It didn't want any extra baggage."
          : "I'm down! Anything interesting happening this week — work, a side project, or just taking a breather?",
        products: [],
      };
    }
  }

  if (/\b(how are you|how'?s it going|how r u|how are things|how you doing)\b/i.test(t)) {
    return { reply: "Doing great, thanks for asking! How's your day treating you?", products: [] };
  }

  if (/\b(tell me a joke|joke|make me laugh|funny)\b/i.test(t)) {
    return {
      reply: pick(
        [
          "Why did the minimalist wardrobe refuse to argue? Because it didn't want any extra baggage.",
          "I tried organizing my closet by color and mood, and somehow ended up with 14 black t-shirts staring back at me.",
        ],
        t
      ),
      products: [],
    };
  }

  if (CONFUSED_RX.test(t)) return { reply: explainPreviousSimply(history), products: [] };
  if (THANKS_RX.test(t)) return { reply: pick(["Anytime!", "You got it — glad to help!", "Happy to help!"], t), products: [] };
  if (BYE_RX.test(t)) return { reply: firstName ? `Catch you later, ${firstName}!` : "Catch you later — take care!", products: [] };
  if (FRUSTRATED_RX.test(t)) {
    return { reply: "Sorry you're dealing with a rough day — want to vent or is there something I can help sort out?", products: [] };
  }
  if (EXCITED_RX.test(t)) {
    return { reply: "That's awesome — congrats! Sounds like a great mood today.", products: [] };
  }

  return { reply: "I'm here! What's on your mind?", products: [] };
}

function handleCartOrCheckout({ text, cartSummary, inStock, lastProducts, discovery }) {
  const t = normalizeInformalText(text).trim();
  const pool = inStock.length ? inStock : lastProducts;

  if (/\b(go to checkout|open checkout|proceed to checkout|checkout now|complete checkout|complete order)\b/i.test(t)) {
    if (!cartSummary.length) {
      return { reply: "Your shopping bag is empty right now. Tell me what you're looking for if you'd like recommendations first." };
    }
    const totals = calculateCartTotals(cartSummary);
    return {
      reply: `Your bag has ${cartSummary.reduce((s, i) => s + i.qty, 0)} item(s) totaling ${fmt(totals.total)} (${totals.shipping === 0 ? 'free shipping' : fmt(totals.shipping) + ' shipping'}). Tap below to go to checkout.`,
      pendingAction: { type: 'navigate', path: '/checkout', label: 'Proceed to Checkout' },
    };
  }

  if (/\b(open bag|open my bag|view bag|show bag|what'?s in my (?:cart|bag)|my cart total|cart total|calculate total)\b/i.test(t)) {
    if (!cartSummary.length) {
      return { reply: "Your bag is empty right now." };
    }
    const promoMatch = t.toUpperCase().match(/\b(WELCOME10|SLIKK200|ARCHIVE20)\b/);
    const totals = calculateCartTotals(cartSummary, promoMatch ? promoMatch[1] : '');
    const itemsLine = cartSummary.map(i => `• ${i.name} (${i.size || 'M'} · ${i.color || 'Obsidian'}) ×${i.qty} — ${fmt(i.price * i.qty)}`).join('\n');
    const promoLine = totals.promoApplied ? `\n• Promo (${totals.promoCode}): −${fmt(totals.discount)}` : '';
    return {
      reply: `Here's your bag:\n${itemsLine}\n• Shipping: ${totals.shipping === 0 ? 'Free' : fmt(totals.shipping)}${promoLine}\n• Total: ${fmt(totals.total)}`,
      pendingAction: { type: 'navigate', path: '/cart', label: 'Open Full Bag' },
    };
  }

  const promoOnly = t.toUpperCase().match(/\b(WELCOME10|SLIKK200|ARCHIVE20)\b/);
  if (promoOnly || /\b(apply.*coupon|apply.*promo|apply.*code|my coupon)\b/i.test(t)) {
    const code = promoOnly ? promoOnly[1] : 'WELCOME10';
    if (!cartSummary.length) {
      return { reply: `Code ${code} gives 10% off (up to ₹200) once you have items in your bag.` };
    }
    const totals = calculateCartTotals(cartSummary, code);
    return {
      reply: `With ${code} applied, you save ${fmt(totals.discount)} — your total becomes ${fmt(totals.total)} (shipping: ${totals.shipping === 0 ? 'Free' : fmt(totals.shipping)}).`,
      pendingAction: { type: 'navigate', path: '/checkout', label: `Use ${code} at Checkout` },
    };
  }

  if (/\b(remove|delete)\b/i.test(t) && cartSummary.length) {
    const target = findMentionedProduct(t, cartSummary);
    if (target) {
      return {
        reply: `Confirm removing ${target.name} (${target.size || 'M'} · ${target.color || 'Obsidian'}) from your bag?`,
        pendingAction: {
          type: 'remove_from_cart',
          cartKey: target.cartKey,
          productId: target._id,
          productName: target.name,
          label: 'Confirm Remove',
        },
      };
    }
  }

  const qtyWordMap = { one: 1, two: 2, three: 3, four: 4, five: 5 };
  const normalizedQtyText = t.replace(/\b(one|two|three|four|five)\b/gi, m => qtyWordMap[m.toLowerCase()]);
  const qtyMatch = normalizedQtyText.match(/\b(?:update|change|set)\s+(?:quantity|qty)\s+(?:to\s+)?(\d+)\b/i);
  if (qtyMatch && cartSummary.length) {
    const qty = Math.max(1, Math.min(10, parseInt(qtyMatch[1], 10)));
    const target = findMentionedProduct(t, cartSummary);
    if (target) {
      return {
        reply: `Update ${target.name} quantity to ${qty}?`,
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
        return { reply: `Sorry, ${target.name} is sold out right now so I can't add it.` };
      }
      const sizeMatch = t.match(/\b(xs|s|m|l|xl|xxl)\b/i);
      const size = sizeMatch ? sizeMatch[1].toUpperCase() : discovery.size || 'M';
      const variants = target.variants || [];
      const colorMatch = variants.find(v => t.toLowerCase().includes((v.name || '').toLowerCase()));
      const color = colorMatch ? colorMatch.name : variants[0]?.name || 'Obsidian';
      const countMatch = normalizedQtyText.match(/\b(\d+)\b/);
      const qty = countMatch && Number(countMatch[1]) <= 5 ? Math.max(1, Number(countMatch[1])) : 1;

      return {
        reply: `Add ${qty} × ${target.name} (Size ${size} · ${color}, ${fmt(target.price * qty)}) to your bag?`,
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

function handleOrderOrSupport({ intent, text, orders, loggedIn }) {
  const t = normalizeInformalText(text).trim();

  if (intent === INTENTS.CUSTOMER_SUPPORT) {
    if (HUMAN_SUPPORT_RX.test(t)) {
      return {
        reply:
          "If you need a human specialist for a refund, payment issue, or delivery change, contact support@thehox.atelier with your order ID (or share the details here so I can check what's possible right away).",
        products: [],
      };
    }
    if (POLICY_RX.test(t)) {
      return {
        reply:
          "Express shipping is free above ₹499 (₹49 flat below), arriving in 3–5 days. Cash/Pay/UPI on Delivery and 7-day returns or exchanges are supported.",
        products: [],
      };
    }
  }

  if (!loggedIn) {
    return {
      reply:
        "Please sign in first so I can pull up your private order details. Delivery usually takes 3–5 days, and orders can be cancelled while they're still in \"Placed\" status.",
      pendingAction: { type: 'navigate', path: '/login', label: 'Sign In to View Orders' },
      products: [],
    };
  }
  if (!orders.length) {
    return { reply: "You don't have any orders on this account yet.", products: [] };
  }

  if (/\bcancel\b/i.test(t)) {
    const codeMatch = t.match(/#?([a-f0-9]{6})\b/i);
    const targetOrder = codeMatch
      ? orders.find(o => String(o._id).slice(-6).toLowerCase() === codeMatch[1].toLowerCase())
      : orders[0];
    if (!targetOrder) {
      return { reply: "I couldn't find that order ID on your account.", products: [] };
    }
    const shortId = String(targetOrder._id).slice(-6).toUpperCase();
    if (targetOrder.status !== 'Placed') {
      return {
        reply: `Order #${shortId} is currently "${targetOrder.status}", so self-cancellation isn't available anymore (only "Placed" orders can be cancelled). Reach out to support@thehox.atelier with #${shortId} for manual help.`,
        products: [],
      };
    }
    return {
      reply: `Order #${shortId} (${fmt(targetOrder.total)}) is in "Placed" status. Confirm below to cancel it and restore the items to stock.`,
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
    reply: `Here's where your ${orders.length === 1 ? 'order stands' : 'orders stand'}:\n${lines.join('\n')}`,
    products: [],
  };
}

function formatSearchResponse({ text, parsed, discovery, searchResult, lastProducts }) {
  const { inStock, outOfStockMatches, nearestFallback, reason, effectiveMax } = searchResult;

  if (outOfStockMatches.length) {
    const oos = outOfStockMatches[0];
    if (nearestFallback.length) {
      return {
        reply: `Sorry, ${oos.name} is currently out of stock. Here are the closest in-stock ${oos.category.toLowerCase()} options available right now:`,
        products: nearestFallback.slice(0, 3),
      };
    }
    return { reply: `Sorry, ${oos.name} is currently out of stock and there aren't similar pieces in stock right now.`, products: [] };
  }

  if (reason === 'same_product_has_color' && inStock.length) {
    const p = inStock[0];
    return {
      reply: `${p.name} (${fmt(p.price)}) is available in ${discovery.color} — its full color lineup is ${formatColorList(p)}.`,
      products: [p],
    };
  }

  if (!inStock.length) {
    if (reason === 'no_cheaper_in_filter') {
      const catLabel = discovery.category || 'this selection';
      const minShown = lastProducts.length ? Math.min(...lastProducts.map(p => p.price)) : null;
      if (nearestFallback.length) {
        return {
          reply: `${minShown ? `${fmt(minShown)} is already the lowest price in ${catLabel}` : `Nothing cheaper is available in ${catLabel}`} right now. If you're open to other categories, these are our most affordable options:`,
          products: nearestFallback.slice(0, 3),
        };
      }
      return { reply: `Nothing cheaper is available in ${catLabel} right now — you've already seen the lowest-priced match.`, products: [] };
    }

    if (reason === 'no_more_options') {
      return { reply: `You've seen all available ${discovery.category || 'matching'} options for those filters right now. Want to loosen the price or color filter?`, products: [] };
    }

    if (nearestFallback.length) {
      const cheapest = nearestFallback[0];
      const filterDesc = [
        discovery.fit,
        discovery.color,
        discovery.category ? discovery.category.toLowerCase() : 'pieces',
        effectiveMax ? `under ${fmt(effectiveMax)}` : '',
      ]
        .filter(Boolean)
        .join(' ');
      return {
        reply: `No ${filterDesc} matched right now — ${discovery.category || 'these'} currently start at ${fmt(cheapest.price)} (${cheapest.name}). Here are the closest options in stock:`,
        products: nearestFallback.slice(0, 3),
      };
    }

    return {
      reply: "I couldn't find an exact match in stock for those filters. Want to adjust the budget, color, or category?",
      products: [],
    };
  }

  // Build crisp, non-repetitive recommendation message
  const shown = inStock.slice(0, 3);
  const filterTags = [discovery.fit, discovery.color, discovery.category].filter(Boolean);
  const header = parsed.isCheaperQuery
    ? `Here ${shown.length === 1 ? 'is a cheaper option' : 'are cheaper options'} matching your filters:`
    : parsed.isLatest
      ? 'Here are the latest arrivals matching that:'
      : filterTags.length
        ? `Here's what matches (${filterTags.join(' · ')}${effectiveMax ? ` · under ${fmt(effectiveMax)}` : ''}):`
        : 'Here are the best matches from the catalog:';

  const lines = shown.map(p => {
    const snippet = p.description ? p.description.split('.')[0] : '';
    const colors = formatColorList(p);
    return `• **${p.name}** — ${fmt(p.price)} (★ ${p.rating || 4.5}, ${p.stock} in stock)${colors ? ` · Colors: ${colors}` : ''}${snippet ? ` — ${snippet}` : ''}`;
  });

  return {
    reply: `${header}\n${lines.join('\n')}`,
    products: shown,
  };
}

function buildSystemPrompt({ intent, user, memory, discovery, catalog, outOfStockText, ordersText, cartText }) {
  const userName = memory?.preferredName || (user?.name ? user.name.split(' ')[0] : '');
  const memBits = [];
  if (userName) memBits.push(`Customer first name: ${userName}`);
  if (memory?.preferredSize) memBits.push(`Preferred size: ${memory.preferredSize}`);
  if (memory?.favoriteColors?.length) memBits.push(`Preferred colors: ${memory.favoriteColors.join(', ')}`);
  if (memory?.favoriteCategories?.length) memBits.push(`Favorite categories: ${memory.favoriteCategories.join(', ')}`);
  if (memory?.budgetMax) memBits.push(`Budget ceiling: ${fmt(memory.budgetMax)}`);
  if (discovery?.category) memBits.push(`Active category: ${discovery.category}`);
  if (discovery?.color) memBits.push(`Active color filter: ${discovery.color}`);
  if (discovery?.fit) memBits.push(`Active fit filter: ${discovery.fit}`);
  if (discovery?.budgetMax) memBits.push(`Active max budget: ${fmt(discovery.budgetMax)}`);

  return `You are HOX AI, a friendly, stylish, intelligent AI shopping companion and fashion consultant for THE HOX (contemporary Indian fashion store; INR ₹).

DETECTED CONVERSATION MODE: ${intent}

CORE RULES:
1. If mode is GREETING or CASUAL_CHAT: respond warmly, casually, and concisely like a real human conversation. DO NOT recommend products, pitch sales, or list catalog items.
2. Never sound robotic, scripted, or overly formal. Avoid repeating greetings or ending every reply with a question or sales pitch.
3. Understand informal phrasing, typos, and cumulative context (category, price, color, fit) without repeating questions already answered.
4. Only cite real products, prices, colors, ratings, and stock from the catalog below. Never invent products, prices, or order status.
5. Never claim a cart or order action succeeded unless confirmed, and never ask for passwords, OTPs, or full card details.

STORE FACTS:
- Sizes: XS, S, M, L, XL, XXL | Shipping: Free > ₹499 (₹49 flat below), 3–5 days
- Returns: 7-day returns/exchanges; COD/UPI on delivery; cancel allowed while order is "Placed"
- Promos: WELCOME10, SLIKK200, ARCHIVE20 (10% off up to ₹200) | Human escalation: support@thehox.atelier

CUSTOMER PROFILE & CONTEXT:
${memBits.length ? memBits.join(' | ') : 'Guest / no active filters'}

SHOPPING BAG:
${cartText}

MATCHING CATALOG DATA:
${catalog}

OUT-OF-STOCK MATCHES:
${outOfStockText}

CUSTOMER ORDERS:
${ordersText}`;
}

async function handleBuiltInConversation({
  intent,
  text,
  history,
  memory,
  discovery,
  searchResult,
  outfitResult,
  lastProducts,
  orders,
  loggedIn,
  cartSummary,
  user,
}) {
  const norm = normalizeInformalText(text).trim();
  const parsed = parseQuery(norm);

  const sensitive = detectSensitiveData(text);
  if (sensitive) return { reply: sensitive, products: [] };

  // 1. Strict isolation for GREETING and CASUAL_CHAT
  if (intent === INTENTS.GREETING || intent === INTENTS.CASUAL_CHAT) {
    return handleCasualOrGreeting({ intent, text: norm, history, memory, user });
  }

  // 2. Orders & Customer Support
  if (intent === INTENTS.ORDER_TRACKING || intent === INTENTS.CUSTOMER_SUPPORT) {
    return handleOrderOrSupport({ intent, text: norm, orders, loggedIn });
  }

  // 3. Cart & Checkout assistance
  if (intent === INTENTS.CART_MANAGEMENT || intent === INTENTS.CHECKOUT_ASSISTANCE) {
    const cartRes = handleCartOrCheckout({
      text: norm,
      cartSummary,
      inStock: searchResult.inStock,
      lastProducts,
      discovery,
    });
    if (cartRes) return { ...cartRes, products: [] };
  }

  // 4. Fashion Styling Intelligence
  if (outfitResult) {
    return outfitResult;
  }

  // 5. Product Comparison
  if (intent === INTENTS.PRODUCT_COMPARISON) {
    const pronounRef = /\b(them|these|those|both)\b/i.test(norm);
    const nonCompareWords = parsed.words.filter(
      w => !['them', 'these', 'those', 'both', 'two', 'three', 'hoodie', 'hoodies', 'shirt', 'shirts', 'jacket', 'jackets', 'trouser', 'trousers', 'piece', 'pieces'].includes(w)
    );
    const pool =
      lastProducts.length >= 2 && (pronounRef || nonCompareWords.length === 0)
        ? lastProducts
        : searchResult.inStock.length >= 2
          ? searchResult.inStock
          : [...lastProducts, ...searchResult.inStock];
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
        reply: `Here's a side-by-side comparison. ${comparison.summary}`,
        comparison,
        products: unique.slice(0, 3),
      };
    }
    return {
      reply: "Tell me which two pieces or categories you'd like to compare (for example, \"compare trench coat and blazer\").",
      products: [],
    };
  }

  // 6. Product Details / Color / Size follow-up
  if (intent === INTENTS.PRODUCT_DETAILS && (lastProducts.length || searchResult.inStock.length)) {
    const pool = lastProducts.length ? lastProducts : searchResult.inStock;
    if (/\b(color|colour|shade|finish|variant)\b/i.test(norm)) {
      const summary = pool
        .slice(0, 2)
        .map(p => {
          const colors = formatColorList(p);
          return colors ? `${p.name} comes in ${colors}` : `${p.name} comes in the shown single finish`;
        })
        .join(' · ');
      return { reply: `Available colors: ${summary}.`, products: pool.slice(0, 2) };
    }
    const item = findMentionedProduct(norm, pool);
    if (item) {
      const itemColors = formatColorList(item);
      return {
        reply: `${item.name} — ${fmt(item.price)} (★ ${item.rating || 4.5}, ${item.stock} in stock).${itemColors ? `\n• Colors: ${itemColors}` : ''}\n• Sizes: ${VALID_SIZES.join(', ')}\n• Details: ${item.description}`,
        products: [item],
      };
    }
  }

  // 7. Broad Product Discovery
  if (intent === INTENTS.PRODUCT_DISCOVERY) {
    const cat = discovery.category || CATEGORY_HINTS.find(h => h.rx.test(norm))?.category || 'pieces';
    return {
      reply: `Sure! For ${cat.toLowerCase()}, what kind of vibe are you going for (casual everyday, smart/office, or layering) — and roughly what budget do you have in mind?`,
      products: [],
    };
  }

  // 8. Product Search & Price Filter
  if (intent === INTENTS.PRODUCT_SEARCH || intent === INTENTS.PRICE_FILTER) {
    return formatSearchResponse({ text: norm, parsed, discovery, searchResult, lastProducts });
  }

  // 9. General Questions (off-catalog items, size guide, general policy)
  if (/\b(phones?|iphones?|laptops?|macbooks?|headphones?|earbuds?|tvs?|televisions?|electronics|gadgets?)\b/i.test(norm)) {
    return {
      reply: "THE HOX focuses on contemporary fashion & accessories rather than electronics — if you're looking for hoodies, outerwear, shirts, denim, bags, or sneakers, I can pull options right away.",
      products: [],
    };
  }

  if (/\b(size|sizes|sizing|fit)\b/i.test(norm)) {
    return {
      reply: "All HOX pieces come in XS through XXL. Boxy hoodies and overshirts have a relaxed fit, while blazers and poplin shirts run true to size.",
      products: [],
    };
  }

  if (POLICY_RX.test(norm)) {
    return {
      reply: "Express shipping is free above ₹499 (₹49 flat below) and takes 3–5 days. Cash/UPI on Delivery, 7-day returns, and promo codes like WELCOME10 (10% off up to ₹200) are supported.",
      products: [],
    };
  }

  return {
    reply: "I'm happy to chat or help you find something — tell me what vibe, category, or budget you have in mind whenever you feel like browsing.",
    products: [],
  };
}

module.exports = {
  INTENTS,
  PROMO_CODES,
  VALID_SIZES,
  fmt,
  brief,
  formatColorList,
  formatCartText,
  parseQuery,
  extractMemoryUpdates,
  mergeMemory,
  extractDiscoveryUpdates,
  classifyIntent,
  searchCatalog,
  buildOutfitRecommendation,
  buildComparison,
  calculateCartTotals,
  buildSystemPrompt,
  handleBuiltInConversation,
  STYLING_RX,
  FORGET_RX,
};
