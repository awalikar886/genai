import { useEffect, useState, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, X, ArrowUpRight } from 'lucide-react';
import { api, inr } from '../api.js';

const QUICK_TERMS = ['Jacket', 'Hoodie', 'Shirt', 'Trench', 'Denim', 'Sneakers'];

export default function SearchOverlay({ open, onClose }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef(null);
  const nav = useNavigate();

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 60);
      const onKey = e => {
        if (e.key === 'Escape') onClose();
      };
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    } else {
      setQuery('');
      setResults([]);
    }
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      return;
    }
    const t = setTimeout(() => {
      setLoading(true);
      api('/products?q=' + encodeURIComponent(trimmed))
        .then(d => setResults(d.slice(0, 6)))
        .catch(() => setResults([]))
        .finally(() => setLoading(false));
    }, 220);
    return () => clearTimeout(t);
  }, [query, open]);

  if (!open) return null;

  const submitSearch = e => {
    e.preventDefault();
    onClose();
    nav(query.trim() ? `/search?q=${encodeURIComponent(query.trim())}` : '/search');
  };

  return (
    <div
      className="checkout-modal-backdrop"
      style={{ alignItems: 'flex-start', paddingTop: 90 }}
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Search THE ARCHIVE"
    >
      <div
        className="checkout-modal-card"
        style={{ width: 'min(760px, 100%)', padding: 28 }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
          <span className="editorial-eyebrow" style={{ margin: 0 }}>
            Search THE HOX
          </span>
          <button
            type="button"
            className="glass-pill-btn glass-icon-btn"
            onClick={onClose}
            aria-label="Close Search"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={submitSearch} style={{ position: 'relative', marginBottom: 18 }}>
          <Search
            size={18}
            style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', color: 'var(--beige)' }}
          />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search pieces, categories, materials, tags..."
            style={{ paddingLeft: 46, paddingRight: 110, height: 50, borderRadius: 9999 }}
          />
          <button
            type="submit"
            className="btn-luxury-primary"
            style={{ position: 'absolute', right: 5, top: 5, padding: '10px 18px', fontSize: 11 }}
          >
            Search
          </button>
        </form>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 20 }}>
          {QUICK_TERMS.map(term => (
            <button
              key={term}
              type="button"
              className="menu-cat-chip"
              onClick={() => setQuery(term)}
            >
              {term}
            </button>
          ))}
        </div>

        {loading && (
          <div style={{ color: 'var(--text-muted)', fontSize: 13, padding: '12px 0' }}>
            Scanning archive catalog...
          </div>
        )}

        {!loading && query.trim() && results.length === 0 && (
          <div style={{ color: 'var(--text-muted)', fontSize: 13, padding: '12px 0' }}>
            No matching pieces found for &ldquo;{query}&rdquo;.
          </div>
        )}

        {results.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12 }}>
            {results.map(p => (
              <Link
                key={p._id}
                to={`/product/${p._id}`}
                onClick={onClose}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: 10,
                  borderRadius: 10,
                  background: 'var(--bg-charcoal)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <img
                  src={p.image}
                  alt={p.name}
                  style={{ width: 52, height: 64, objectFit: 'cover', borderRadius: 6 }}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--cream)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {p.name}
                  </div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--beige)', marginTop: 4 }}>
                    {inr(p.price)}
                  </div>
                </div>
                <ArrowUpRight size={14} style={{ color: 'var(--text-muted)' }} />
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
