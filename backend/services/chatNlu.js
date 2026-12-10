const INTENTS = {
  GREETING: 'GREETING',
  CASUAL_CHAT: 'CASUAL_CHAT',
  PRODUCT_DISCOVERY: 'PRODUCT_DISCOVERY',
  PRODUCT_SEARCH: 'PRODUCT_SEARCH',
  PRODUCT_COMPARISON: 'PRODUCT_COMPARISON',
  PRODUCT_DETAILS: 'PRODUCT_DETAILS',
  PRICE_FILTER: 'PRICE_FILTER',
  CART_MANAGEMENT: 'CART_MANAGEMENT',
  CHECKOUT_ASSISTANCE: 'CHECKOUT_ASSISTANCE',
  ORDER_TRACKING: 'ORDER_TRACKING',
  CUSTOMER_SUPPORT: 'CUSTOMER_SUPPORT',
  GENERAL_QUESTION: 'GENERAL_QUESTION',
};

const STOP = new Set(
  'a an the i me my we you your is are am be to for of in on at with and or but suggest show find recommend recommendation good best top two three four five some any please can could would should want need looking look give tell what which who how do does did that this it its us under below over above than less more within upto up cheap cheaper budget around about suitable get buy one ones something hello hey between thanks thank hi yo okay ok come available option options detail details price cost much have got there them they make made work works mean really actually just even still compare comparison vs versus difference better another else other latest newest similar like'.split(
    ' '
  )
);

const TYPO_MAP = [
  [/\b(?:lower|less|cheaper)\s+prize\b/gi, 'lower price'],
  [/\bprize\b/gi, 'price'],
  [/\b(?:huddies|hoddies|hoodys|hoodies)\b/gi, 'hoodies'],
  [/\b(?:huddie|hoddie|hoody|huddy)\b/gi, 'hoodie'],
  [/\b(?:jakets|jackts)\b/gi, 'jackets'],
  [/\b(?:jaket|jackt|jcket)\b/gi, 'jacket'],
  [/\b(?:shrts)\b/gi, 'shirts'],
  [/\b(?:shrt)\b/gi, 'shirt'],
  [/\b(?:tsirts|tshrts|t-shrts)\b/gi, 'tshirts'],
  [/\b(?:tsirt|tshrt|t-shrt)\b/gi, 'tshirt'],
  [/\b(?:jeens|jens)\b/gi, 'jeans'],
  [/\b(?:snikers|snkrs|sneekers)\b/gi, 'sneakers'],
  [/\b(?:cheep|cheapr|cheper)\b/gi, 'cheaper'],
  [/\b(?:ovrsized|oversize|oversizd)\b/gi, 'oversized'],
  [/\b(?:blck|blk)\b/gi, 'black'],
  [/\b(?:wite|whit)\b/gi, 'white'],
  [/\b(?:beije|biege)\b/gi, 'beige'],
  [/\b(?:trenchcoat)\b/gi, 'trench coat'],
  [/\b(?:sweatshrt)\b/gi, 'sweatshirt'],
  [/\b(?:trouser|pnts)\b/gi, 'trousers'],
];

const ORDER_RX = /\b(order|orders|track|tracking|deliver|delivery|shipment|shipped|status|cancel.*order|my order|package)\b/i;
const SUPPORT_RX = /\b(refund|return|replace|replacement|payment issue|payment failed|damaged|wrong item|defective|human|agent|representative|support team|escalate|talk to someone|customer care|shipping policy|return policy|delivery charge|delivery fee)\b/i;
const CHECKOUT_RX = /\b(checkout|pay now|complete order|place order|payment method|promo|coupon|discount code|welcome10|slikk200|archive20)\b/i;
const CART_RX = /\b(cart|bag|add to bag|add to cart|remove from|delete from|update quantity|change quantity|qty|subtotal|add this|add it|put in bag|put in cart)\b/i;
const COMPARE_RX = /\b(compare|comparison|versus|vs\.?|difference between|which is better|which one should i)\b/i;
const DETAILS_RX = /\b(tell me more|more details|details about|specifications|specs|material|fabric|what colors|what colours|available colors|available colours|what sizes|in stock)\b/i;
const STYLING_RX = /\b(wear with|pair with|goes well with|go well together|colors go well|colours go well|complete outfit|build.*outfit|outfit for|streetwear look|party look|office look|date look|oversized vs regular|oversized or regular|style this|how to style)\b/i;
const FORGET_RX = /\b(forget|clear memory|wipe memory|reset memory|erase memory|don'?t remember)\b/i;

const GREETING_RX = /^(?:hi+|hey+|hello+|yo+|namaste|hola|sup|howdy|good (?:morning|afternoon|evening))(?:\s+(?:there|again|everyone|all))?[!.,?\s]*$/i;
const CASUAL_RX =
  /\b(how are you|how'?s it going|how r u|how are things|how you doing|what are you doing|whatcha doing|what u doing|just want to chat|want to chat|wanna chat|talk to me|chat with me|nothing much|nm|bored|nothing to do|entertain me|tell me a joke|make me laugh|are you an? ai|are you human|are you a robot|who are you)\b/i;
const THANKS_RX = /^(?:thanks|thank you|thx|tysm|appreciate it|cheers|cool thanks|got it thanks|awesome thanks)[!.\s]*$/i;
const BYE_RX = /^(?:bye|goodbye|see ya|later|cya|take care|good night|gn)[!.\s]*$/i;
const FRUSTRATED_RX = /\b(frustrated|annoyed|angry|upset|hate|worst|terrible|bad day|stressed|tired|ugh|sucks|disappointed)\b/i;
const EXCITED_RX = /\b(excited|awesome|amazing|got a job|birthday|celebrat|happy)\b/i;
const CONFUSED_RX = /\b(i don'?t understand|don'?t get it|confused|explain again|what do you mean|make sense|simpler)\b/i;

const PRICE_REFINEMENT_RX =
  /\b(lower price|less price|cheaper|cheapest|budget|under|below|less than|within|above|over|more than|between|premium|best value|affordable)\b|(?:₹|rs\.?|inr)\s*[\d,]+|\b\d+(?:\.\d+)?k\b/i;

const COLOR_SYNONYMS = {
  black: ['obsidian', 'faded black', 'washed black', 'charcoal', 'studio charcoal'],
  dark: ['obsidian', 'charcoal', 'studio charcoal', 'midnight navy', 'espresso', 'oxblood', 'deep navy', 'faded black'],
  white: ['chalk white', 'optic white', 'raw cream', 'ivory', 'pearl ivory'],
  cream: ['raw cream', 'ivory', 'pearl ivory', 'oatmeal', 'natural flax', 'champagne'],
  brown: ['warm umber', 'camel', 'espresso', 'cocoa', 'cognac tan', 'warm taupe', 'khaki twill'],
  blue: ['midnight navy', 'powder blue', 'raw indigo', 'vintage blue', 'deep navy'],
  green: ['olive drab', 'olive', 'sage', 'sage green', 'forest moss', 'washed moss', 'waxed olive'],
  grey: ['charcoal', 'studio charcoal', 'ash heather', 'slate grey', 'graphite', 'heather grey', 'ash stone'],
  gray: ['charcoal', 'studio charcoal', 'ash heather', 'slate grey', 'graphite', 'heather grey', 'ash stone'],
  red: ['oxblood', 'burgundy', 'terracotta'],
  tan: ['camel', 'sandstone', 'cognac tan', 'khaki twill', 'stone'],
};

const CATEGORY_HINTS = [
  { rx: /\b(coat|coats|trench|jacket|jackets|blazer|blazers|outerwear|moto|biker)\b/i, category: 'Outerwear' },
  { rx: /\b(hoodie|hoodies|sweatshirt|sweatshirts|pullover|knit|knitwear|fleece|sweater)\b/i, category: 'Hoodies' },
  { rx: /\b(shirt|shirts|overshirt|blouse|poplin|linen|satin)\b/i, category: 'Shirts' },
  { rx: /\b(t-?shirt|t-?shirts|tshirt|tshirts|tee|tees)\b/i, category: 'T-Shirts' },
  { rx: /\b(denim|jeans|trouser|trousers|pants|co-?ord)\b/i, category: 'Denim & Trousers' },
  { rx: /\b(bag|bags|tote|crossbody|sneaker|sneakers|shoe|shoes|footwear|scarf|accessories)\b/i, category: 'Accessories' },
];

const FIT_STYLE_HINTS = [
  { rx: /\b(oversized|boxy|drop-shoulder|loose|baggy|relaxed|wide-leg)\b/i, fit: 'oversized' },
  { rx: /\b(tailored|slim|structured|formal|double-breasted|pleated|fitted)\b/i, fit: 'tailored' },
  { rx: /\b(regular|classic|straight|everyday)\b/i, fit: 'regular' },
  { rx: /\b(heavyweight|520gsm|300gsm|420gsm|thick|fleece|wool)\b/i, fit: 'heavyweight' },
  { rx: /\b(washed|distressed|vintage|faded)\b/i, fit: 'washed' },
];

const USE_CASE_HINTS = [
  { rx: /\b(office|work|formal|meeting|interview|tailored|blazer)\b/i, useCase: 'office / smart-tailored' },
  { rx: /\b(winter|cold|warm|layering|rain)\b/i, useCase: 'winter / layering' },
  { rx: /\b(summer|breathable|hot|lightweight|linen)\b/i, useCase: 'warm-weather / breathable' },
  { rx: /\b(casual|everyday|streetwear|weekend|college|travel|chill)\b/i, useCase: 'casual / everyday' },
  { rx: /\b(party|evening|date|dinner|celebrat)\b/i, useCase: 'evening / occasion' },
];

const num = (s, k) => parseFloat(String(s).replace(/,/g, '')) * (k ? 1000 : 1);

function normalizeInformalText(text) {
  let out = String(text || '').trim();
  for (const [rx, repl] of TYPO_MAP) {
    out = out.replace(rx, repl);
  }
  return out;
}

function parseQuery(rawText) {
  const t = normalizeInformalText(rawText).toLowerCase();
  let max;
  let min;

  let m = t.match(
    /(?:under|below|less than|within|upto|up to|max(?:imum)?|budget(?: of| around)?|around|<)\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d+)?)\s*(k)?/
  );
  if (m) max = num(m[1], m[2]);

  m = t.match(/(?:above|over|more than|at least|min(?:imum)?|>)\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d+)?)\s*(k)?/);
  if (m) min = num(m[1], m[2]);

  m = t.match(/between\s*(?:₹|rs\.?)?\s*([\d,]+(?:\.\d+)?)\s*(k)?\s*(?:and|to|-)\s*(?:₹|rs\.?)?\s*([\d,]+(?:\.\d+)?)\s*(k)?/);
  if (m) {
    min = num(m[1], m[2]);
    max = num(m[3], m[4] || m[2]);
  }

  // Standalone short budget like "₹2,500" or "2.5k"
  if (!max && !min && /^(?:around|maybe|about)?\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d+)?)\s*(k)?[.\s]*$/i.test(t)) {
    const sm = t.match(/([\d,]+(?:\.\d+)?)\s*(k)?/);
    if (sm) {
      const val = num(sm[1], sm[2]);
      if (val >= 200) max = val;
    }
  }

  const isCheaperQuery = /\b(lower price|less price|cheaper|something cheaper|any cheaper|more affordable)\b/i.test(t);
  const isCheapestFirst = /\b(cheapest|lowest price|least expensive)\b/i.test(t);
  const isPremium = /\b(premium|luxury|high end|expensive|finest)\b/i.test(t);
  const isBestValue = /\b(best value|value for money|worth it)\b/i.test(t);
  const isLatest = /\b(latest|newest|new arrivals|new in|just dropped)\b/i.test(t);
  const isMoreOptions = /\b(more options|another one|show more|other options|anything else|more like|different ones)\b/i.test(t);
  const isNotThis = /\b(not this|not that|different|skip this|except this)\b/i.test(t);
  const isSimilar = /\b(similar to|like this|like that|close to this)\b/i.test(t);
  const isSameInColor = /\b(same in|this in|that in|in another color)\b/i.test(t);

  let sortBy = '';
  if (isCheaperQuery || isCheapestFirst) sortBy = 'price_asc';
  else if (isPremium) sortBy = 'price_desc';
  else if (isLatest) sortBy = 'latest';
  else if (isBestValue) sortBy = 'rating';

  const words = t
    .replace(/₹|rs\.?/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 2 && !STOP.has(w) && !/^\d+k?$/.test(w))
    .map(w => (w === 'hoodies' ? 'hoodie' : w.replace(/(ies)$/i, 'y').replace(/(es|s)$/, '')));

  return {
    min,
    max,
    words,
    sortBy,
    isCheaperQuery,
    isCheapestFirst,
    isPremium,
    isBestValue,
    isLatest,
    isMoreOptions,
    isNotThis,
    isSimilar,
    isSameInColor,
  };
}

function detectColor(text) {
  const t = normalizeInformalText(text).toLowerCase();
  for (const key of Object.keys(COLOR_SYNONYMS)) {
    if (new RegExp(`\\b${key}\\b`, 'i').test(t)) return key;
  }
  return '';
}

function detectCategory(text) {
  const t = normalizeInformalText(text);
  return CATEGORY_HINTS.find(h => h.rx.test(t))?.category || '';
}

function detectFit(text) {
  const t = normalizeInformalText(text);
  return FIT_STYLE_HINTS.find(h => h.rx.test(t))?.fit || '';
}

function extractMemoryUpdates(text) {
  const norm = normalizeInformalText(text);
  const updates = {};
  const nameMatch = norm.match(/\b(?:[Mm]y name is|[Cc]all me|[Ii]'?m)\s+([A-Z][a-z]{1,20})\b/);
  if (nameMatch && !['Bored', 'Looking', 'Interested', 'Good', 'Fine', 'Great', 'Happy', 'Sad', 'Just'].includes(nameMatch[1])) {
    updates.preferredName = nameMatch[1];
  }
  const sizeMatch = norm.match(/\b(?:my size is|i wear|size)\s*(xs|s|m|l|xl|xxl)\b/i);
  if (sizeMatch) updates.preferredSize = sizeMatch[1].toUpperCase();

  const { max } = parseQuery(norm);
  if (max && max >= 500 && max <= 100000) updates.budgetMax = max;

  const col = detectColor(norm);
  if (col) updates.favoriteColors = [col];

  const cat = detectCategory(norm);
  if (cat) updates.favoriteCategories = [cat];

  const brandMatch = norm.match(/\b(THE HOX|HOX)\b/i);
  if (brandMatch) updates.favoriteBrands = ['THE HOX'];

  return updates;
}

function mergeMemory(base = {}, updates = {}) {
  return {
    preferredName: updates.preferredName || base.preferredName || '',
    preferredSize: updates.preferredSize || base.preferredSize || '',
    budgetMax: updates.budgetMax || base.budgetMax || null,
    favoriteColors: [...new Set([...(base.favoriteColors || []), ...(updates.favoriteColors || [])])].slice(-4),
    favoriteCategories: [...new Set([...(base.favoriteCategories || []), ...(updates.favoriteCategories || [])])].slice(-3),
    favoriteBrands: [...new Set([...(base.favoriteBrands || []), ...(updates.favoriteBrands || [])])].slice(-2),
    notes: [...(base.notes || [])].slice(-5),
    updatedAt: new Date(),
  };
}

function extractDiscoveryUpdates(text, prev = {}, lastProducts = []) {
  const norm = normalizeInformalText(text);
  const parsed = parseQuery(norm);
  const newCat = detectCategory(norm);
  const newColor = detectColor(norm);
  const newFit = detectFit(norm);
  const newUse = USE_CASE_HINTS.find(h => h.rx.test(norm))?.useCase || '';
  const sizeMatch = norm.match(/\b(xs|s|m|l|xl|xxl)\b/i);

  // When user switches to a different category, reset previous category-specific fit/exclude/shown lists
  const switchingCat = newCat && prev.category && newCat !== prev.category;
  const next = switchingCat
    ? {
        category: newCat,
        budgetMax: parsed.max || prev.budgetMax || null,
        budgetMin: parsed.min || null,
        excludeIds: [],
        shownIds: [],
      }
    : { ...prev };

  if (newCat) next.category = newCat;
  if (newUse) next.useCase = newUse;
  if (newColor) next.color = newColor;
  if (newFit) next.fit = newFit;
  if (sizeMatch) next.size = sizeMatch[1].toUpperCase();
  if (parsed.max) next.budgetMax = parsed.max;
  if (parsed.min) next.budgetMin = parsed.min;
  if (parsed.sortBy) next.sortBy = parsed.sortBy;

  if (parsed.isNotThis && lastProducts.length) {
    const prevExcludes = Array.isArray(next.excludeIds) ? next.excludeIds : [];
    next.excludeIds = [...new Set([...prevExcludes, String(lastProducts[0]._id)])].slice(-12);
  }

  if (parsed.isSameInColor && lastProducts.length && !newCat) {
    next.category = lastProducts[0].category || next.category;
    next.anchorProductId = String(lastProducts[0]._id);
  }

  if (parsed.isSimilar && lastProducts.length && !newCat) {
    next.category = lastProducts[0].category;
    next.similarToId = String(lastProducts[0]._id);
  }

  return next;
}

function classifyIntent({ text, history = [], discovery = {}, lastProducts = [] }) {
  const norm = normalizeInformalText(text).trim();
  if (!norm) return INTENTS.GENERAL_QUESTION;

  if (FORGET_RX.test(norm)) return INTENTS.CASUAL_CHAT;
  if (GREETING_RX.test(norm)) return INTENTS.GREETING;

  if (ORDER_RX.test(norm)) return INTENTS.ORDER_TRACKING;
  if (SUPPORT_RX.test(norm)) return INTENTS.CUSTOMER_SUPPORT;
  if (CHECKOUT_RX.test(norm) && !CART_RX.test(norm)) return INTENTS.CHECKOUT_ASSISTANCE;
  if (CART_RX.test(norm)) return INTENTS.CART_MANAGEMENT;
  if (COMPARE_RX.test(norm)) return INTENTS.PRODUCT_COMPARISON;

  // Explicit casual / emotional / gratitude / farewell messages without product keywords
  const hasProductSignal =
    Boolean(detectCategory(norm)) ||
    Boolean(detectColor(norm)) ||
    Boolean(detectFit(norm)) ||
    STYLING_RX.test(norm) ||
    PRICE_REFINEMENT_RX.test(norm) ||
    /\b(product|catalog|catalogue|catalogue|show me|find me|recommend|suggest|latest|new arrivals|more options|another one|not this)\b/i.test(norm);

  if (!hasProductSignal && (CASUAL_RX.test(norm) || THANKS_RX.test(norm) || BYE_RX.test(norm) || CONFUSED_RX.test(norm))) {
    return INTENTS.CASUAL_CHAT;
  }

  const prevBot = [...history].reverse().find(m => m.role === 'assistant')?.content || '';
  if (!hasProductSignal && (/bored|random|chat|chill|what's on your mind/i.test(prevBot) || FRUSTRATED_RX.test(norm) || EXCITED_RX.test(norm))) {
    return INTENTS.CASUAL_CHAT;
  }

  if (DETAILS_RX.test(norm) && lastProducts.length > 0 && !detectCategory(norm)) {
    return INTENTS.PRODUCT_DETAILS;
  }

  if (PRICE_REFINEMENT_RX.test(norm) && !detectCategory(norm)) {
    return INTENTS.PRICE_FILTER;
  }

  if (STYLING_RX.test(norm)) {
    return INTENTS.PRODUCT_DISCOVERY;
  }

  if (hasProductSignal) {
    const parsed = parseQuery(norm);
    const broadOnly =
      Boolean(detectCategory(norm)) &&
      !parsed.max &&
      !parsed.min &&
      !detectColor(norm) &&
      !detectFit(norm) &&
      !discovery.useCase &&
      norm.split(/\s+/).length <= 4 &&
      !/\b(show|recommend|suggest|all|best|cheapest|latest)\b/i.test(norm);
    return broadOnly ? INTENTS.PRODUCT_DISCOVERY : INTENTS.PRODUCT_SEARCH;
  }

  // Short follow-ups during an active search context (e.g. "oversized", "M", "yes")
  if (discovery.category && norm.split(/\s+/).length <= 3 && !CASUAL_RX.test(norm)) {
    return INTENTS.PRODUCT_SEARCH;
  }

  return INTENTS.GENERAL_QUESTION;
}

module.exports = {
  INTENTS,
  STOP,
  COLOR_SYNONYMS,
  CATEGORY_HINTS,
  FIT_STYLE_HINTS,
  USE_CASE_HINTS,
  ORDER_RX,
  SUPPORT_RX,
  CHECKOUT_RX,
  CART_RX,
  COMPARE_RX,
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
  detectColor,
  detectCategory,
  detectFit,
  extractMemoryUpdates,
  mergeMemory,
  extractDiscoveryUpdates,
  classifyIntent,
};
