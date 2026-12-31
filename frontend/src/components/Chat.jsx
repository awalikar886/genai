import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sparkles, Shield, X, Send, ArrowUpRight, RotateCcw, ShoppingBag, Check, Package } from 'lucide-react';
import { api, inr } from '../api.js';
import { useStore } from '../store.jsx';

const USER_SUGGESTIONS = [
  'Show me hoodies under ₹4,000',
  'Build a streetwear outfit under ₹8,000',
  "What's in my bag right now?",
  'Where is my recent order?',
];

const ADMIN_SUGGESTIONS = [
  'Give me a store & revenue summary',
  'Show pending Placed orders',
  'Show low stock & out of stock items',
  'How many customers & orders do we have?',
];

function scopeStorageKeys(scopeKey) {
  return {
    msgs: `hox_chat_msgs_${scopeKey}`,
    mem: `hox_chat_mem_${scopeKey}`,
    disc: `hox_chat_disc_${scopeKey}`,
  };
}

function clearLegacyUnscopedStorage() {
  try {
    localStorage.removeItem('hox_chat_msgs');
    localStorage.removeItem('hox_chat_memory');
    localStorage.removeItem('hox_chat_discovery');
  } catch {}
}

function loadJson(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function renderMessageContent(text) {
  if (typeof text !== 'string' || !text.includes('**')) return text;
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
      <strong key={idx}>{part.slice(2, -2)}</strong>
    ) : (
      part
    )
  );
}

function makeWelcome(user, channel) {
  const first = user?.name ? user.name.split(' ')[0] : '';
  if (channel === 'admin') {
    return {
      role: 'assistant',
      content: first
        ? `Welcome, ${first}. This is your private Admin Copilot — ask about store revenue, pending orders, low stock alerts, or updating order statuses.`
        : 'Admin Copilot ready. Ask about store revenue, pending orders, or inventory alerts.',
    };
  }
  return {
    role: 'assistant',
    content: first
      ? `Hey ${first}! Good to see you — feel free to just chat, or tell me if you're hunting for a specific piece or outfit.`
      : "Hey! Feel free to just chat, or tell me if you're looking for a specific piece, outfit idea, or order help.",
  };
}

export default function Chat() {
  const { token, user, cart, add, setQty, setBagOpen, showToast } = useStore();
  const nav = useNavigate();

  const chatChannel = user?.role === 'admin' ? 'admin' : 'user';
  const isAdminBot = chatChannel === 'admin';
  const userId = user?.id || user?._id || '';
  const chatScopeKey = userId ? `${chatChannel}:${userId}` : 'guest';
  const storageKeys = scopeStorageKeys(chatScopeKey);

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const sendingRef = useRef(false);
  const activeScopeRef = useRef(chatScopeKey);
  const [memory, setMemory] = useState(() => loadJson(storageKeys.mem, {}));
  const [discovery, setDiscovery] = useState(() => loadJson(storageKeys.disc, {}));
  const [msgs, setMsgs] = useState(() => {
    const saved = loadJson(storageKeys.msgs, null);
    return Array.isArray(saved) && saved.length ? saved : [makeWelcome(user, chatChannel)];
  });
  const endRef = useRef();
  const inputRef = useRef();

  useEffect(() => {
    clearLegacyUnscopedStorage();
  }, []);

  // Isolate and hydrate chat session whenever the active user or role changes
  useEffect(() => {
    activeScopeRef.current = chatScopeKey;
    sendingRef.current = false;
    setBusy(false);
    setInput('');

    const keys = scopeStorageKeys(chatScopeKey);
    const localMsgs = loadJson(keys.msgs, null);
    const localMem = loadJson(keys.mem, {});
    const localDisc = loadJson(keys.disc, {});

    setMsgs(Array.isArray(localMsgs) && localMsgs.length ? localMsgs : [makeWelcome(user, chatChannel)]);
    setMemory(localMem && typeof localMem === 'object' ? localMem : {});
    setDiscovery(localDisc && typeof localDisc === 'object' ? localDisc : {});

    if (!token || !userId) return undefined;

    let cancelled = false;
    api(`/chat/session?channel=${chatChannel}`, { token })
      .then(d => {
        if (cancelled || activeScopeRef.current !== chatScopeKey) return;
        const welcome = makeWelcome(user, chatChannel);
        const serverMsgs = Array.isArray(d.messages) ? d.messages : [];
        const hydrated = serverMsgs.length ? [welcome, ...serverMsgs] : [welcome];
        setMsgs(hydrated);
        if (d.memory && typeof d.memory === 'object') setMemory(d.memory);
        if (d.discovery && typeof d.discovery === 'object') setDiscovery(d.discovery);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [chatScopeKey, chatChannel, token, userId]);

  useEffect(() => {
    try {
      const keys = scopeStorageKeys(chatScopeKey);
      localStorage.setItem(keys.msgs, JSON.stringify(msgs.slice(-41)));
    } catch {}
  }, [msgs, chatScopeKey]);

  useEffect(() => {
    try {
      const keys = scopeStorageKeys(chatScopeKey);
      localStorage.setItem(keys.mem, JSON.stringify(memory || {}));
    } catch {}
  }, [memory, chatScopeKey]);

  useEffect(() => {
    try {
      const keys = scopeStorageKeys(chatScopeKey);
      localStorage.setItem(keys.disc, JSON.stringify(discovery || {}));
    } catch {}
  }, [discovery, chatScopeKey]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [msgs, open, busy]);

  useEffect(() => {
    if (!open) return undefined;
    const t = setTimeout(() => inputRef.current?.focus(), 60);
    const onKey = e => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const resetChat = async () => {
    const keys = scopeStorageKeys(chatScopeKey);
    setMsgs([makeWelcome(user, chatChannel)]);
    setMemory({});
    setDiscovery({});
    try {
      localStorage.removeItem(keys.msgs);
      localStorage.removeItem(keys.mem);
      localStorage.removeItem(keys.disc);
      if (token) {
        await api(`/chat/memory?channel=${chatChannel}`, { method: 'DELETE', token });
      }
    } catch {}
  };

  const resolvePendingAction = async (msgIdx, action, accepted) => {
    const statusLabel = accepted ? 'confirmed' : 'dismissed';
    setMsgs(prev =>
      prev.map((m, idx) => (idx === msgIdx ? { ...m, actionHandled: statusLabel } : m))
    );
    if (token && msgIdx > 0) {
      api('/chat/session', {
        method: 'PATCH',
        token,
        body: { channel: chatChannel, messageIndex: msgIdx - 1, actionHandled: statusLabel },
      }).catch(() => {});
    }

    if (!accepted) {
      setMsgs(prev => [...prev, { role: 'assistant', content: 'No problem — skipped that. What would you like to do instead?' }]);
      return;
    }

    try {
      if (action.type === 'admin_update_order_status') {
        await api(`/orders/${action.orderId}/status`, {
          method: 'PUT',
          token,
          body: { status: action.status },
        });
        showToast(`Order #${action.orderCode} updated to ${action.status}`, 'success');
        setMsgs(prev => [
          ...prev,
          {
            role: 'assistant',
            content: `Updated order #${action.orderCode} status to "${action.status}".`,
          },
        ]);
      } else if (action.type === 'admin_update_stock') {
        await api(`/products/${action.productId}`, {
          method: 'PUT',
          token,
          body: { stock: action.stock },
        });
        showToast(`Stock for ${action.productName} set to ${action.stock}`, 'success');
        setMsgs(prev => [
          ...prev,
          {
            role: 'assistant',
            content: `Updated stock for "${action.productName}" to ${action.stock} unit(s).`,
          },
        ]);
      } else if (action.type === 'add_to_cart' && action.product) {
        add(action.product, action.qty || 1, { size: action.size || 'M', color: action.color });
        setBagOpen(true);
        setMsgs(prev => [
          ...prev,
          {
            role: 'assistant',
            content: `Added ${action.qty || 1} × ${action.product.name} (${action.size || 'M'} · ${action.color}) to your bag.`,
          },
        ]);
      } else if (action.type === 'remove_from_cart') {
        setQty(action.cartKey || action.productId, 0);
        showToast(`Removed ${action.productName} from Bag`, 'info');
        setMsgs(prev => [...prev, { role: 'assistant', content: `Removed ${action.productName} from your bag.` }]);
      } else if (action.type === 'update_qty') {
        setQty(action.cartKey, action.qty);
        showToast(`Updated ${action.productName} quantity to ${action.qty}`, 'success');
        setMsgs(prev => [...prev, { role: 'assistant', content: `Updated ${action.productName} quantity to ${action.qty}.` }]);
      } else if (action.type === 'cancel_order') {
        await api(`/orders/${action.orderId}/cancel`, { method: 'PUT', token });
        showToast(`Order #${action.orderCode} cancelled`, 'info');
        setMsgs(prev => [
          ...prev,
          {
            role: 'assistant',
            content: `Confirmed — order #${action.orderCode} has been cancelled and the items were returned to stock.`,
          },
        ]);
      } else if (action.type === 'navigate' && action.path) {
        setOpen(false);
        nav(action.path);
      }
    } catch (e) {
      setMsgs(prev => [
        ...prev,
        { role: 'assistant', content: `Couldn't complete that action: ${e.message}` },
      ]);
    }
  };

  const send = async text => {
    text = (text ?? input).trim();
    if (!text || busy || sendingRef.current) return;
    sendingRef.current = true;
    const sentScope = chatScopeKey;

    const history = msgs.slice(1).slice(-12).map(({ role, content }) => ({ role, content }));
    const lastProductMsg = [...msgs].reverse().find(m => Array.isArray(m.products) && m.products.length > 0);
    const lastProductIds = lastProductMsg ? lastProductMsg.products.slice(0, 4).map(p => p._id) : [];
    const cartSummary = isAdminBot
      ? []
      : cart.map(i => ({
          _id: i._id,
          cartKey: i.cartKey,
          name: i.name,
          price: i.price,
          qty: i.qty,
          size: i.size,
          color: i.color,
        }));

    setMsgs(m => [...m, { role: 'user', content: text }]);
    setInput('');
    setBusy(true);

    try {
      const d = await api('/chat', {
        method: 'POST',
        token,
        body: {
          channel: chatChannel,
          message: text,
          history,
          memory,
          discovery,
          cartSummary,
          lastProductIds,
        },
      });
      if (activeScopeRef.current !== sentScope) return;
      if (d.memory) setMemory(d.memory);
      if (d.discovery) setDiscovery(d.discovery);
      setMsgs(m => [
        ...m,
        {
          role: 'assistant',
          content: d.reply,
          products: d.products,
          orders: d.orders,
          comparison: d.comparison,
          pendingAction: d.pendingAction,
        },
      ]);
    } catch (e) {
      if (activeScopeRef.current !== sentScope) return;
      setMsgs(m => [
        ...m,
        {
          role: 'assistant',
          content: "Sorry, I couldn't connect right now (" + e.message + '). Try again in a moment!',
        },
      ]);
    } finally {
      sendingRef.current = false;
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        className={`archive-chat-fab ${isAdminBot ? 'is-admin' : ''}`}
        onClick={() => setOpen(true)}
        aria-label={isAdminBot ? 'Open Admin Copilot' : 'Open HOX AI Concierge'}
      >
        <span className={`archive-chat-dot ${isAdminBot ? 'is-admin' : ''}`} />
        <span>{isAdminBot ? 'ADMIN AI' : 'HOX AI'}</span>
        {isAdminBot ? <Shield size={14} /> : <Sparkles size={14} />}
      </button>
    );
  }

  const suggestions = isAdminBot ? ADMIN_SUGGESTIONS : USER_SUGGESTIONS;
  const ownerBadge = isAdminBot
    ? 'ADMIN'
    : user?.name
      ? user.name.split(' ')[0].toUpperCase()
      : 'GUEST';

  return (
    <div
      className={`archive-chat-window ${isAdminBot ? 'is-admin' : ''}`}
      role="dialog"
      aria-label={isAdminBot ? 'Admin Copilot' : 'HOX AI Concierge'}
    >
      <div className="archive-chat-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className={`archive-chat-dot ${isAdminBot ? 'is-admin' : ''}`} />
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontFamily: 'var(--font-display)', fontSize: 12, fontWeight: 700, letterSpacing: '0.16em' }}>
                {isAdminBot ? 'ADMIN COPILOT' : 'HOX CONCIERGE'}
              </span>
              <span className={`chat-role-badge ${isAdminBot ? 'is-admin' : ''}`}>{ownerBadge}</span>
            </div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--beige)', opacity: 0.75 }}>
              {isAdminBot ? 'STORE OPERATIONS · PRIVATE ADMIN CHAT' : 'SHOPPING & SUPPORT EXPERT'}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            onClick={resetChat}
            style={{ color: 'var(--text-muted)', padding: 4 }}
            aria-label="Start new conversation"
            title="New conversation & clear memory"
          >
            <RotateCcw size={14} />
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            style={{ color: 'var(--cream)', padding: 4 }}
            aria-label="Close Chat"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      <div className="archive-chat-body">
        {msgs.map((m, i) => (
          <div
            key={i}
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              alignItems: m.role === 'user' ? 'flex-end' : 'flex-start',
            }}
          >
            <div className={`chat-msg ${m.role}`}>{renderMessageContent(m.content)}</div>

            {/* Admin Order Summary Cards */}
            {isAdminBot && Array.isArray(m.orders) && m.orders.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, width: '94%' }}>
                {m.orders.map(o => (
                  <Link
                    key={o._id}
                    to="/admin"
                    onClick={() => setOpen(false)}
                    className="chat-admin-order-card"
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontFamily: 'var(--font-mono)', fontSize: 11, fontWeight: 700, color: 'var(--cream)' }}>
                        <Package size={12} /> #{o.code}
                      </span>
                      <span className={`status-badge ${o.status}`} style={{ fontSize: 10, padding: '2px 8px' }}>
                        {o.status}
                      </span>
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--beige)', marginTop: 4 }}>
                      {o.customerName} · {inr(o.total)} · {o.itemCount} item(s)
                    </div>
                    {o.itemsSummary && (
                      <div style={{ fontSize: 10.5, color: 'var(--text-muted)', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {o.itemsSummary}
                      </div>
                    )}
                  </Link>
                ))}
              </div>
            )}

            {/* Side-by-side comparison table */}
            {m.comparison && m.comparison.products?.length >= 2 && (
              <div className="chat-compare-wrap">
                <table className="chat-compare-table">
                  <thead>
                    <tr>
                      <th>Spec</th>
                      {m.comparison.products.map(cp => (
                        <th key={cp._id}>{cp.name}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {m.comparison.rows.map(row => (
                      <tr key={row.label}>
                        <td className="chat-compare-label">{row.label}</td>
                        {row.values.map((val, vi) => (
                          <td key={vi}>{val}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Confirmation / Action buttons */}
            {m.pendingAction && !m.actionHandled && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', maxWidth: '92%' }}>
                <button
                  type="button"
                  className="btn-luxury-primary"
                  style={{ padding: '7px 14px', fontSize: 10 }}
                  onClick={() => resolvePendingAction(i, m.pendingAction, true)}
                >
                  <Check size={12} /> {m.pendingAction.label || 'Confirm'}
                </button>
                {m.pendingAction.type !== 'navigate' && (
                  <button
                    type="button"
                    className="btn-luxury-outline"
                    style={{ padding: '7px 12px', fontSize: 10 }}
                    onClick={() => resolvePendingAction(i, m.pendingAction, false)}
                  >
                    Cancel
                  </button>
                )}
              </div>
            )}

            {/* Recommended / Inventory product cards */}
            {m.products && m.products.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, width: '94%' }}>
                {m.products.map(p => (
                  <div
                    key={p._id}
                    style={{
                      display: 'flex',
                      gap: 10,
                      alignItems: 'center',
                      background: 'var(--bg-subtle-surface)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 10,
                      padding: 8,
                    }}
                  >
                    <Link
                      to={isAdminBot ? '/admin' : `/product/${p._id}`}
                      onClick={() => setOpen(false)}
                      style={{ display: 'flex', gap: 10, alignItems: 'center', flex: 1, minWidth: 0 }}
                    >
                      <img
                        src={p.image}
                        alt={p.name}
                        style={{ width: 44, height: 52, borderRadius: 6, objectFit: 'cover', flexShrink: 0 }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: 12,
                            fontWeight: 600,
                            color: 'var(--cream)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {p.name}
                        </div>
                        <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--beige)', marginTop: 2 }}>
                          {inr(p.price)} · {isAdminBot ? `Stock: ${p.stock}` : `★ ${p.rating || 4.2}`}
                          {!isAdminBot && Array.isArray(p.sizes) && p.sizes.length > 0
                            ? ` · ${p.sizes[0]}–${p.sizes[p.sizes.length - 1]}`
                            : ''}
                        </div>
                        {p.description && (
                          <div
                            style={{
                              fontSize: 10,
                              color: 'var(--text-muted)',
                              marginTop: 2,
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {p.description}
                          </div>
                        )}
                        {!isAdminBot && p.variants?.length > 1 && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 4 }}>
                            {p.variants.slice(0, 4).map(v => (
                              <span
                                key={v.name || v.variantId}
                                title={v.name || v.variantId}
                                style={{
                                  width: 8,
                                  height: 8,
                                  borderRadius: '50%',
                                  background: v.colorHex || '#141414',
                                  border: '1px solid var(--swatch-border)',
                                }}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                      <ArrowUpRight size={14} style={{ color: 'var(--beige)', flexShrink: 0 }} />
                    </Link>
                    {!isAdminBot && p.stock > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          add(p, 1);
                          setBagOpen(true);
                        }}
                        title={`Add ${p.name} to Bag`}
                        aria-label={`Add ${p.name} to Bag`}
                        style={{
                          padding: '6px 9px',
                          borderRadius: 9999,
                          border: '1px solid var(--border-strong)',
                          color: 'var(--cream)',
                          fontSize: 10,
                          fontFamily: 'var(--font-mono)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          flexShrink: 0,
                        }}
                      >
                        <ShoppingBag size={11} /> +
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}

        {msgs.length === 1 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--text-muted)', letterSpacing: '0.12em' }}>
              {isAdminBot ? 'ADMIN OPERATIONS' : 'TRY ASKING'}
            </span>
            {suggestions.map(s => (
              <button
                key={s}
                type="button"
                onClick={() => send(s)}
                style={{
                  textAlign: 'left',
                  padding: '9px 12px',
                  borderRadius: 10,
                  border: '1px solid var(--border-subtle)',
                  background: 'var(--bg-subtle-surface)',
                  color: 'var(--beige)',
                  fontSize: 12,
                }}
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {busy && (
          <div className="chat-typing" aria-label="Typing">
            <span />
            <span />
            <span />
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={e => {
          e.preventDefault();
          send();
        }}
        style={{
          display: 'flex',
          gap: 8,
          padding: 12,
          borderTop: '1px solid var(--border-subtle)',
          background: 'var(--bg-void)',
        }}
      >
        <input
          ref={inputRef}
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder={
            isAdminBot
              ? 'Ask about revenue, orders, stock, or updates...'
              : 'Ask, compare, manage bag or orders...'
          }
          style={{ borderRadius: 9999, padding: '9px 14px', fontSize: 12 }}
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          className="btn-luxury-primary"
          style={{ padding: '0 14px', height: 38 }}
          aria-label="Send Message"
        >
          <Send size={14} />
        </button>
      </form>
    </div>
  );
}
