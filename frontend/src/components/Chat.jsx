import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, inr } from '../api.js';
import { useStore } from '../store.jsx';

const SUGGESTIONS = [
  '⚡ Suggest top deals under ₹20,000',
  '💻 Best laptops for students & coding',
  '📦 Where is my recent order?',
  '🎧 Noise cancelling headphones recommendation',
];

export default function Chat() {
  const { token } = useStore();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [msgs, setMsgs] = useState([
    {
      role: 'assistant',
      content: "Hey! 👋 I'm your SliKK AI shopping assistant. Looking for outfit fits, specs, budget recommendations, or order tracking?",
    },
  ]);
  const endRef = useRef();

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [msgs, open]);

  const send = async text => {
    text = (text ?? input).trim();
    if (!text || busy) return;

    const history = msgs.slice(1).map(({ role, content }) => ({ role, content }));
    setMsgs(m => [...m, { role: 'user', content: text }]);
    setInput('');
    setBusy(true);

    try {
      const d = await api('/chat', {
        method: 'POST',
        token,
        body: { message: text, history },
      });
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
          content: 'Sorry, I hit a snag: ' + e.message,
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <button
        className="chat-fab-pulse"
        onClick={() => setOpen(true)}
        aria-label="Open AI Shopping Assistant"
      >
        <span className="pulse-dot" />
        <span>Ask SliKK AI</span>
        <span>✨</span>
      </button>
    );
  }

  return (
    <div className="chat-window">
      {/* Header */}
      <div className="chat-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div className="brand-logo-tile" style={{ width: 28, height: 28, fontSize: 14 }}>S</div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 13, letterSpacing: '-0.02em' }}>SliKK Concierge</div>
            <div style={{ fontSize: 10, color: 'var(--slikk-amber)', fontWeight: 600 }}>● Online &amp; Grounded in Live Store</div>
          </div>
        </div>
        <button
          onClick={() => setOpen(false)}
          style={{ color: '#fff', fontSize: 16, padding: '4px 8px', borderRadius: 4 }}
          aria-label="Close Chat"
        >
          ✕
        </button>
      </div>

      {/* Message Scroller */}
      <div className="chat-body-scroller">
        {msgs.map((m, i) => (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: m.role === 'user' ? 'flex-end' : 'flex-start' }}>
            <div className={`chat-bubble ${m.role}`}>{m.content}</div>

            {/* Embedded Recommended Product Cards */}
            {m.products && m.products.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, width: '90%', marginTop: 2 }}>
                {m.products.map(p => (
                  <Link
                    key={p._id}
                    to={'/product/' + p._id}
                    onClick={() => setOpen(false)}
                    style={{
                      display: 'flex',
                      gap: 10,
                      alignItems: 'center',
                      background: '#fff',
                      border: '1px solid var(--slikk-border-subtle)',
                      borderRadius: 10,
                      padding: 8,
                      textDecoration: 'none',
                      color: 'inherit',
                      boxShadow: 'var(--shadow-sm)',
                    }}
                  >
                    <img
                      src={p.image}
                      alt=""
                      style={{ width: 44, height: 44, borderRadius: 6, objectFit: 'cover' }}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {p.name}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, marginTop: 2 }}>
                        <b style={{ color: 'var(--slikk-black)' }}>{inr(p.price)}</b>
                        <span style={{ color: 'var(--slikk-text-muted)' }}>⭐ {p.rating || 4.2}</span>
                      </div>
                    </div>
                    <span style={{ fontSize: 12, color: 'var(--slikk-maroon)', fontWeight: 700 }}>View &rarr;</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        ))}

        {/* Suggestion Chips */}
        {msgs.length === 1 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
            <span style={{ fontSize: 11, color: 'var(--slikk-text-muted)', fontWeight: 600 }}>Try asking:</span>
            {SUGGESTIONS.map(s => (
              <button
                key={s}
                className="chat-suggest-chip"
                onClick={() => send(s)}
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {busy && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--slikk-text-muted)', fontSize: 12, padding: '4px 8px' }}>
            <span>⚡ SliKK AI is curating recommendations...</span>
          </div>
        )}

        <div ref={endRef} />
      </div>

      {/* Input Bar */}
      <form className="chat-input-bar" onSubmit={e => { e.preventDefault(); send(); }}>
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder="Ask about fits, products, budget or orders..."
          style={{ fontSize: 12, borderRadius: 9999, padding: '8px 14px' }}
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          style={{
            background: 'var(--slikk-black-pure)',
            color: '#fff',
            borderRadius: 9999,
            padding: '8px 16px',
            fontSize: 12,
            fontWeight: 700,
          }}
        >
          Send
        </button>
      </form>
    </div>
  );
}
