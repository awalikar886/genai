import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, X, Send, ArrowUpRight, RotateCcw } from 'lucide-react';
import { api, inr } from '../api.js';
import { useStore } from '../store.jsx';

const SUGGESTIONS = [
  'Hey! What hoodies do you recommend under ₹4,000?',
  'Best outerwear jackets for winter',
  'Where is my recent order?',
  "I'm bored — surprise me",
];

const CHAT_MSGS_KEY = 'hox_chat_msgs';
const CHAT_MEM_KEY = 'hox_chat_memory';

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
      ? `Hey ${first}! Looking for a specific outfit or vibe today, or just browsing around?`
      : 'Hey! Looking for a specific outfit or vibe today, or just browsing around?',
  };
}

export default function Chat() {
  const { token, user } = useStore();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [memory, setMemory] = useState(() => loadJson(CHAT_MEM_KEY, {}));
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
    try {
      localStorage.removeItem(CHAT_MSGS_KEY);
      localStorage.removeItem(CHAT_MEM_KEY);
      if (token) {
        await api('/chat/memory', { method: 'DELETE', token });
      }
    } catch {}
  };

  const send = async text => {
    text = (text ?? input).trim();
    if (!text || busy) return;

    const history = msgs.slice(1).slice(-12).map(({ role, content }) => ({ role, content }));
    const lastProductMsg = [...msgs].reverse().find(m => Array.isArray(m.products) && m.products.length > 0);
    const lastProductIds = lastProductMsg ? lastProductMsg.products.map(p => p._id) : [];

    setMsgs(m => [...m, { role: 'user', content: text }]);
    setInput('');
    setBusy(true);

    try {
      const d = await api('/chat', {
        method: 'POST',
        token,
        body: { message: text, history, memory, lastProductIds },
      });
      if (d.memory) setMemory(d.memory);
      setMsgs(m => [
        ...m,
        {
          role: 'assistant',
          content: d.reply,
          products: d.products,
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
              CONVERSATIONAL STYLIST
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

            {m.products && m.products.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, width: '92%' }}>
                {m.products.map(p => (
                  <Link
                    key={p._id}
                    to={`/product/${p._id}`}
                    onClick={() => setOpen(false)}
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
                    <img
                      src={p.image}
                      alt={p.name}
                      style={{ width: 44, height: 52, borderRadius: 6, objectFit: 'cover' }}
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
                      </div>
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
                    <ArrowUpRight size={14} style={{ color: 'var(--beige)' }} />
                  </Link>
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
          placeholder="Chat, ask about fit, colors, orders..."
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
