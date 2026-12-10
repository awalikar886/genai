import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sparkles, X, Send, ArrowUpRight, RotateCcw, ShoppingBag, Check } from 'lucide-react';
import { api, inr } from '../api.js';
import { useStore } from '../store.jsx';

const SUGGESTIONS = [
  'Show me hoodies under ₹4,000',
  'Build a streetwear outfit under ₹8,000',
  "What's in my bag right now?",
  'Where is my recent order?',
];

const CHAT_MSGS_KEY = 'hox_chat_msgs';
const CHAT_MEM_KEY = 'hox_chat_memory';
const CHAT_DISC_KEY = 'hox_chat_discovery';

function loadJson(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function makeWelcome(user) {
  const first = user?.name ? user.name.split(' ')[0] : '';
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

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const sendingRef = useRef(false);
  const [memory, setMemory] = useState(() => loadJson(CHAT_MEM_KEY, {}));
  const [discovery, setDiscovery] = useState(() => loadJson(CHAT_DISC_KEY, {}));
  const [msgs, setMsgs] = useState(() => {
    const saved = loadJson(CHAT_MSGS_KEY, null);
    return Array.isArray(saved) && saved.length ? saved : [makeWelcome(user)];
  });
  const endRef = useRef();
  const inputRef = useRef();

  useEffect(() => {
    try {
      localStorage.setItem(CHAT_MSGS_KEY, JSON.stringify(msgs.slice(-30)));
    } catch {}
  }, [msgs]);

  useEffect(() => {
    try {
      localStorage.setItem(CHAT_MEM_KEY, JSON.stringify(memory || {}));
    } catch {}
  }, [memory]);

  useEffect(() => {
    try {
      localStorage.setItem(CHAT_DISC_KEY, JSON.stringify(discovery || {}));
    } catch {}
  }, [discovery]);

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
    setMsgs([makeWelcome(user)]);
    setMemory({});
    setDiscovery({});
    try {
      localStorage.removeItem(CHAT_MSGS_KEY);
      localStorage.removeItem(CHAT_MEM_KEY);
      localStorage.removeItem(CHAT_DISC_KEY);
      if (token) {
        await api('/chat/memory', { method: 'DELETE', token });
      }
    } catch {}
  };

  const resolvePendingAction = async (msgIdx, action, accepted) => {
    setMsgs(prev =>
      prev.map((m, idx) => (idx === msgIdx ? { ...m, actionHandled: accepted ? 'confirmed' : 'dismissed' } : m))
    );
    if (!accepted) {
      setMsgs(prev => [...prev, { role: 'assistant', content: 'No problem — skipped that. What would you like to do instead?' }]);
      return;
    }

    try {
      if (action.type === 'add_to_cart' && action.product) {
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

    const history = msgs.slice(1).slice(-12).map(({ role, content }) => ({ role, content }));
    const lastProductMsg = [...msgs].reverse().find(m => Array.isArray(m.products) && m.products.length > 0);
    const lastProductIds = lastProductMsg ? lastProductMsg.products.slice(0, 4).map(p => p._id) : [];
    const cartSummary = cart.map(i => ({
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
        body: { message: text, history, memory, discovery, cartSummary, lastProductIds },
      });
      if (d.memory) setMemory(d.memory);
      if (d.discovery) setDiscovery(d.discovery);
      setMsgs(m => [
        ...m,
        {
          role: 'assistant',
          content: d.reply,
          products: d.products,
          comparison: d.comparison,
          pendingAction: d.pendingAction,
        },
      ]);
    } catch (e) {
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
        className="archive-chat-fab"
        onClick={() => setOpen(true)}
        aria-label="Open HOX AI Concierge"
      >
        <span className="archive-chat-dot" />
        <span>HOX AI</span>
        <Sparkles size={14} />
      </button>
    );
  }

  return (
    <div className="archive-chat-window" role="dialog" aria-label="HOX AI Concierge">
      <div className="archive-chat-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="archive-chat-dot" />
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 12, fontWeight: 700, letterSpacing: '0.16em' }}>
              HOX CONCIERGE
            </div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--beige)', opacity: 0.75 }}>
              SHOPPING &amp; SUPPORT EXPERT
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
            <div className={`chat-msg ${m.role}`}>{m.content}</div>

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

            {/* Recommended product cards */}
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
                      to={`/product/${p._id}`}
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
                          {inr(p.price)} · ★ {p.rating || 4.2}
                          {Array.isArray(p.sizes) && p.sizes.length > 0 ? ` · ${p.sizes[0]}–${p.sizes[p.sizes.length - 1]}` : ''}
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
                        {p.variants?.length > 0 && (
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
                    {p.stock > 0 && (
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
              TRY ASKING
            </span>
            {SUGGESTIONS.map(s => (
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
          placeholder="Ask, compare, manage bag or orders..."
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
