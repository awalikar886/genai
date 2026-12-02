import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, X, Send, ArrowUpRight } from 'lucide-react';
import { api, inr } from '../api.js';
import { useStore } from '../store.jsx';

const SUGGESTIONS = [
  'Suggest trending hoodies under ₹4,000',
  'Best outerwear jackets for winter',
  'Where is my recent order?',
  'Show relaxed shirts & denim',
];

export default function Chat() {
  const { token } = useStore();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [msgs, setMsgs] = useState([
    {
      role: 'assistant',
      content: 'Welcome to THE HOX Concierge. Ask for tailored outfit curation, budget picks, or live order tracking.',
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
          content: 'Unable to reach concierge: ' + e.message,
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
        aria-label="Open Archive AI Concierge"
      >
        <span className="archive-chat-dot" />
        <span>HOX AI</span>
        <Sparkles size={14} />
      </button>
    );
  }

  return (
    <div className="archive-chat-window" role="dialog" aria-label="Archive AI Concierge">
      <div className="archive-chat-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="archive-chat-dot" />
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 12, fontWeight: 700, letterSpacing: '0.16em' }}>
              HOX CONCIERGE
            </div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--beige)', opacity: 0.75 }}>
              LIVE CATALOG CURATION
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          style={{ color: 'var(--cream)', padding: 4 }}
          aria-label="Close Chat"
        >
          <X size={16} />
        </button>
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
              SUGGESTED PROMPTS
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
          <div style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
            Curating pieces...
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
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder="Ask about pieces, budget, orders..."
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
