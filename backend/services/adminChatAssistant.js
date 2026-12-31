const { brief, fmt } = require('./chatAssistant');

const LOW_STOCK_THRESHOLD = 5;

const STATUS_ALIASES = [
  { status: 'Out for Delivery', rx: /\bout\s+for\s+delivery\b/i },
  { status: 'Placed', rx: /\bplaced\b/i },
  { status: 'Shipped', rx: /\bshipped\b/i },
  { status: 'Delivered', rx: /\bdelivered\b/i },
  { status: 'Cancelled', rx: /\bcancell?ed\b|\bcancel\b/i },
];

const GREETING_RX = /^(hi|hey|hello|good\s*(morning|afternoon|evening)|yo|help|menu|what can you do)\b[!.?]*$/i;
const ORDER_UPDATE_RX = /\b(mark|set|update|change|move|cancel)\b.*\b(order|#?[a-f0-9]{6,24})\b|\b(order\s*#?[a-f0-9]{6,24}|#[a-f0-9]{6,24})\b.*\b(placed|shipped|out for delivery|delivered|cancelled|cancel)\b/i;
const STOCK_UPDATE_RX = /\b(restock|set\s+stock|update\s+stock|change\s+stock)\b/i;
const LOW_STOCK_RX = /\b(low\s*stock|out\s*of\s*stock|oos|stock\s*alert|need\s*restock|restock|inventory|stock\s*levels?)\b/i;
const ORDER_LIST_RX = /\b(orders?|pending|placed|shipped|out for delivery|delivered|cancelled|fulfill|dispatch)\b/i;
const CUSTOMER_RX = /\b(customers?|users?|accounts?|signups?|registered)\b/i;
const OVERVIEW_RX = /\b(overview|summary|revenue|sales|earnings|income|dashboard|stats?|report|metrics?|kpi|how.*store|doing)\b/i;

function orderCode(o) {
  return String(o._id).slice(-6).toUpperCase();
}

function summarizeOrder(o) {
  return {
    _id: String(o._id),
    code: orderCode(o),
    status: o.status,
    total: o.total || 0,
    customerName: o.user?.name || 'Customer',
    customerEmail: o.user?.email || '',
    itemCount: (o.items || []).reduce((s, it) => s + (it.qty || 1), 0),
    itemsSummary: (o.items || []).map(it => `${it.name} ×${it.qty}`).join(', '),
    createdAt: o.createdAt,
  };
}

async function buildAdminSnapshot({ Product, Order, User }) {
  const [products, orders, users] = await Promise.all([
    Product.find({}).sort({ stock: 1, createdAt: -1 }),
    Order.find({}).populate('user', 'name email').sort({ createdAt: -1 }),
    User.find({}).select('name email role createdAt'),
  ]);

  const statusCounts = { Placed: 0, Shipped: 0, 'Out for Delivery': 0, Delivered: 0, Cancelled: 0 };
  let activeRevenue = 0;
  let cancelledValue = 0;
  for (const o of orders) {
    statusCounts[o.status] = (statusCounts[o.status] || 0) + 1;
    if (o.status === 'Cancelled') cancelledValue += Number(o.total || 0);
    else activeRevenue += Number(o.total || 0);
  }

  const outOfStock = products.filter(p => (p.stock || 0) <= 0);
  const lowStock = products.filter(p => (p.stock || 0) > 0 && p.stock <= LOW_STOCK_THRESHOLD);
  const totalUnits = products.reduce((s, p) => s + Math.max(0, Number(p.stock || 0)), 0);

  const customers = users.filter(u => u.role !== 'admin');
  const admins = users.filter(u => u.role === 'admin');

  return {
    products,
    orders,
    users,
    metrics: {
      totalProducts: products.length,
      totalUnits,
      outOfStockCount: outOfStock.length,
      lowStockCount: lowStock.length,
      totalOrders: orders.length,
      activeRevenue,
      cancelledValue,
      statusCounts,
      customerCount: customers.length,
      adminCount: admins.length,
    },
    outOfStock,
    lowStock,
  };
}

function findOrderByMention(text, orders) {
  const match = text.match(/#?([a-f0-9]{6,24})\b/i);
  if (!match) return null;
  const raw = match[1].toUpperCase();
  return (
    orders.find(o => String(o._id).toUpperCase() === raw) ||
    orders.find(o => orderCode(o) === raw) ||
    null
  );
}

function detectTargetStatus(text) {
  for (const entry of STATUS_ALIASES) {
    if (entry.rx.test(text)) return entry.status;
  }
  return null;
}

function findProductMention(text, products) {
  const lower = text.toLowerCase();
  const bySku = products.find(p => p.sku && lower.includes(p.sku.toLowerCase()));
  if (bySku) return bySku;

  const cleaned = lower
    .replace(/\b(restock|set|update|change|stock|of|for|to|units?|pieces?|product)\b/g, ' ')
    .replace(/\d+/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .trim();
  const tokens = cleaned.split(/\s+/).filter(w => w.length >= 3);
  if (!tokens.length) return null;

  let best = null;
  let bestHits = 0;
  for (const p of products) {
    const hay = `${p.name} ${p.category} ${p.sku || ''}`.toLowerCase();
    const hits = tokens.filter(t => hay.includes(t)).length;
    if (hits > bestHits) {
      bestHits = hits;
      best = p;
    }
  }
  return bestHits > 0 ? best : null;
}

function handleAdminConversation({ text, snapshot, adminUser }) {
  const { products, orders, metrics, outOfStock, lowStock } = snapshot;
  const first = adminUser?.name ? adminUser.name.split(' ')[0] : 'Admin';

  if (GREETING_RX.test(text.trim())) {
    return {
      intent: 'ADMIN_HELP',
      reply:
        `Hello ${first} — you're in your private Admin Copilot. I have live visibility into ${metrics.totalOrders} orders (${fmt(metrics.activeRevenue)} net revenue), ${metrics.totalProducts} products (${metrics.lowStockCount} low stock, ${metrics.outOfStockCount} out of stock), and ${metrics.customerCount} customer accounts.\n\nTry asking:\n• "Store & revenue summary"\n• "Show pending Placed orders"\n• "Show low stock items"\n• "Mark order #CODE as Shipped"`,
      products: [],
      orders: [],
      pendingAction: null,
    };
  }

  // 1. Order status update proposal
  if (ORDER_UPDATE_RX.test(text)) {
    const targetOrder = findOrderByMention(text, orders);
    const targetStatus = detectTargetStatus(text);
    if (!targetOrder) {
      return {
        intent: 'ADMIN_ORDER_UPDATE',
        reply: 'Please include the 6-character order code (for example: "Mark order #A1B2C3 as Shipped") so I can look it up.',
        products: [],
        orders: orders.slice(0, 4).map(summarizeOrder),
        pendingAction: null,
      };
    }
    if (!targetStatus) {
      return {
        intent: 'ADMIN_ORDER_UPDATE',
        reply: `Order #${orderCode(targetOrder)} is currently "${targetOrder.status}". Which status should I set? (Placed, Shipped, Out for Delivery, Delivered, or Cancelled)`,
        products: [],
        orders: [summarizeOrder(targetOrder)],
        pendingAction: null,
      };
    }
    if (targetOrder.status === targetStatus) {
      return {
        intent: 'ADMIN_ORDER_UPDATE',
        reply: `Order #${orderCode(targetOrder)} is already marked as "${targetStatus}".`,
        products: [],
        orders: [summarizeOrder(targetOrder)],
        pendingAction: null,
      };
    }
    return {
      intent: 'ADMIN_ORDER_UPDATE',
      reply: `Confirm updating order #${orderCode(targetOrder)} (${targetOrder.user?.name || 'Customer'}, ${fmt(targetOrder.total)}) from "${targetOrder.status}" to "${targetStatus}"?`,
      products: [],
      orders: [summarizeOrder(targetOrder)],
      pendingAction: {
        type: 'admin_update_order_status',
        label: `Set #${orderCode(targetOrder)} → ${targetStatus}`,
        orderId: String(targetOrder._id),
        orderCode: orderCode(targetOrder),
        status: targetStatus,
      },
    };
  }

  // 2. Stock update proposal
  if (STOCK_UPDATE_RX.test(text)) {
    const qtyMatch = text.match(/\bto\s+(\d+)\b/i) || text.match(/\b(\d+)\s*(?:units?|pcs?|pieces?)?\s*$/i);
    const targetQty = qtyMatch ? Number(qtyMatch[1]) : null;
    const product = findProductMention(text, products);

    if (product && targetQty !== null && Number.isFinite(targetQty) && targetQty >= 0) {
      return {
        intent: 'ADMIN_STOCK_UPDATE',
        reply: `Confirm updating stock for "${product.name}" (currently ${product.stock} units) to ${targetQty} units?`,
        products: [brief(product)],
        orders: [],
        pendingAction: {
          type: 'admin_update_stock',
          label: `Set stock to ${targetQty}`,
          productId: String(product._id),
          productName: product.name,
          stock: targetQty,
        },
      };
    }
  }

  // 3. Specific order lookup by code
  const specificOrder = findOrderByMention(text, orders);
  if (specificOrder) {
    const s = summarizeOrder(specificOrder);
    return {
      intent: 'ADMIN_ORDERS',
      reply: `Order #${s.code} (${s.status}) for ${s.customerName}${s.customerEmail ? ` (${s.customerEmail})` : ''} — ${fmt(s.total)} across ${s.itemCount} item(s): ${s.itemsSummary}.`,
      products: [],
      orders: [s],
      pendingAction: null,
    };
  }

  // 4. Low stock / inventory alerts
  if (LOW_STOCK_RX.test(text)) {
    const alerted = [...outOfStock, ...lowStock];
    if (!alerted.length) {
      return {
        intent: 'ADMIN_INVENTORY',
        reply: `Inventory is healthy across all ${metrics.totalProducts} products (${metrics.totalUnits} total units in stock, 0 low-stock alerts).`,
        products: products.slice(0, 4).map(brief),
        orders: [],
        pendingAction: null,
      };
    }
    return {
      intent: 'ADMIN_INVENTORY',
      reply: `Inventory Alert: ${outOfStock.length} out-of-stock and ${lowStock.length} low-stock (≤${LOW_STOCK_THRESHOLD} units) product(s) out of ${metrics.totalProducts} total SKUs (${metrics.totalUnits} units total).`,
      products: alerted.slice(0, 4).map(brief),
      orders: [],
      pendingAction: null,
    };
  }

  // 5. Order queue / status filter
  if (ORDER_LIST_RX.test(text)) {
    const requestedStatus = detectTargetStatus(text);
    const isPendingQuery = /\bpending\b|\bfulfill\b|\bdispatch\b/i.test(text);
    const filtered = requestedStatus
      ? orders.filter(o => o.status === requestedStatus)
      : isPendingQuery
        ? orders.filter(o => ['Placed', 'Shipped', 'Out for Delivery'].includes(o.status))
        : orders;

    if (!filtered.length) {
      return {
        intent: 'ADMIN_ORDERS',
        reply: requestedStatus
          ? `There are currently no orders with status "${requestedStatus}".`
          : 'There are currently no orders matching that filter.',
        products: [],
        orders: [],
        pendingAction: null,
      };
    }

    const label = requestedStatus ? `"${requestedStatus}"` : isPendingQuery ? 'active/pending' : 'recent';
    return {
      intent: 'ADMIN_ORDERS',
      reply: `Found ${filtered.length} ${label} order(s). Showing the latest ${Math.min(5, filtered.length)} below (click any order to manage in Admin).`,
      products: [],
      orders: filtered.slice(0, 5).map(summarizeOrder),
      pendingAction: null,
    };
  }

  // 6. Customer & account stats
  if (CUSTOMER_RX.test(text)) {
    return {
      intent: 'ADMIN_CUSTOMERS',
      reply: `THE HOX currently has ${metrics.customerCount} registered customer account(s) and ${metrics.adminCount} admin account(s), with ${metrics.totalOrders} total orders placed.`,
      products: [],
      orders: [],
      pendingAction: null,
    };
  }

  // 7. Store overview / revenue summary
  if (OVERVIEW_RX.test(text)) {
    const sc = metrics.statusCounts;
    return {
      intent: 'ADMIN_OVERVIEW',
      reply:
        `Store Operations Summary:\n` +
        `• Net Revenue: ${fmt(metrics.activeRevenue)} across ${metrics.totalOrders - sc.Cancelled} active orders (${fmt(metrics.cancelledValue)} cancelled)\n` +
        `• Order Pipeline: ${sc.Placed} Placed · ${sc.Shipped} Shipped · ${sc['Out for Delivery']} Out for Delivery · ${sc.Delivered} Delivered · ${sc.Cancelled} Cancelled\n` +
        `• Catalog Health: ${metrics.totalProducts} products (${metrics.totalUnits} units) · ${metrics.lowStockCount} low stock · ${metrics.outOfStockCount} out of stock\n` +
        `• Customers: ${metrics.customerCount} registered`,
      products: [],
      orders: orders.slice(0, 3).map(summarizeOrder),
      pendingAction: null,
    };
  }

  // 8. Product catalog lookup fallback for admin
  const matchedProduct = findProductMention(text, products);
  if (matchedProduct) {
    return {
      intent: 'ADMIN_PRODUCT_LOOKUP',
      reply: `${matchedProduct.name} (${matchedProduct.sku || matchedProduct.category}) — ${fmt(matchedProduct.price)}, stock: ${matchedProduct.stock} unit(s), rating: ${matchedProduct.rating}.`,
      products: [brief(matchedProduct)],
      orders: [],
      pendingAction: null,
    };
  }

  return {
    intent: 'ADMIN_OVERVIEW',
    reply:
      `Store snapshot: ${fmt(metrics.activeRevenue)} net revenue, ${metrics.statusCounts.Placed} Placed order(s) awaiting dispatch, and ${metrics.outOfStockCount + metrics.lowStockCount} low/out-of-stock alert(s). Ask me about revenue, pending orders, low stock, or updating an order status.`,
    products: [],
    orders: [],
    pendingAction: null,
  };
}

function buildAdminSystemPrompt({ adminUser, snapshot }) {
  const { metrics, orders, outOfStock, lowStock } = snapshot;
  const orderLines = orders
    .slice(0, 8)
    .map(
      o =>
        `- #${orderCode(o)} | ${o.status} | ${fmt(o.total)} | ${o.user?.name || 'Customer'} (${o.user?.email || 'n/a'}) | ${(o.items || []).map(i => `${i.name} x${i.qty}`).join(', ')}`
    )
    .join('\n') || 'none';
  const alertLines = [...outOfStock, ...lowStock]
    .slice(0, 8)
    .map(p => `- ${p.name} (${p.sku || p.category}) | stock: ${p.stock} | ${fmt(p.price)}`)
    .join('\n') || 'none';

  return `You are THE HOX Admin Copilot — a private store operations assistant exclusively for store administrator ${adminUser?.name || 'Admin'}.
You are strictly separate from customer shopping chats. Help the admin inspect store revenue, order pipeline, inventory alerts, and customer stats using ONLY the live facts below. Never fabricate orders, customers, or numbers. Keep answers crisp and actionable.

LIVE METRICS:
- Active Revenue: ${fmt(metrics.activeRevenue)} (Cancelled: ${fmt(metrics.cancelledValue)})
- Total Orders: ${metrics.totalOrders} (Placed: ${metrics.statusCounts.Placed}, Shipped: ${metrics.statusCounts.Shipped}, Out for Delivery: ${metrics.statusCounts['Out for Delivery']}, Delivered: ${metrics.statusCounts.Delivered}, Cancelled: ${metrics.statusCounts.Cancelled})
- Products: ${metrics.totalProducts} (${metrics.totalUnits} units), Out of Stock: ${metrics.outOfStockCount}, Low Stock (<= ${LOW_STOCK_THRESHOLD}): ${metrics.lowStockCount}
- Customers: ${metrics.customerCount}, Admins: ${metrics.adminCount}

RECENT ORDERS:
${orderLines}

LOW / OUT OF STOCK ALERTS:
${alertLines}`;
}

module.exports = {
  buildAdminSnapshot,
  handleAdminConversation,
  buildAdminSystemPrompt,
};
