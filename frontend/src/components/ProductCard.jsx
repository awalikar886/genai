import { Link } from 'react-router-dom';
import { Heart, Eye } from 'lucide-react';
import { inr, getProductDiscount } from '../api.js';
import { useStore } from '../store.jsx';

export default function ProductCard({ p }) {
  const { add, toggleWishlist, isInWishlist, setBagOpen } = useStore();
  const wishlisted = isInWishlist(p._id);
  const { mrp, discountPercent } = getProductDiscount(p);
  const primaryImage = p.image || p.images?.[0] || '';
  const colors = Array.isArray(p.variants)
    ? p.variants
        .filter(v => v && (v.name || v.variantId))
        .map(v => ({ name: v.name || v.variantId, hex: v.colorHex || '#141414' }))
    : [];

  return (
    <article className="archive-card">
      <div className="archive-card-media">
        <Link to={`/product/${p._id}`}>
          <img src={primaryImage} alt={p.name} loading="lazy" />
        </Link>

        <span className="card-floating-tag">
          {p.stock > 0 ? (p.stock < 5 ? `Only ${p.stock} Left` : p.category) : 'Sold Out'}
        </span>

        <button
          type="button"
          className={`card-wishlist-btn ${wishlisted ? 'saved' : ''}`}
          onClick={e => {
            e.preventDefault();
            toggleWishlist(p);
          }}
          aria-label={wishlisted ? 'Remove from saved pieces' : 'Save piece'}
          title={wishlisted ? 'Saved' : 'Save piece'}
        >
          <Heart size={15} fill={wishlisted ? 'currentColor' : 'none'} />
        </button>

        <Link to={`/product/${p._id}`} className="card-quick-inspect">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Eye size={13} /> View Product
          </span>
        </Link>
      </div>

      <div className="archive-card-body">
        <div className="archive-card-cat">
          {p.category || 'ARCHIVE'} · ★ {p.rating || 4.3}
        </div>
        <Link to={`/product/${p._id}`}>
          <h3 className="archive-card-title" title={p.name}>
            {p.name}
          </h3>
        </Link>

        <div className="archive-card-pricing">
          <span className="price-current">{inr(p.price)}</span>
          {mrp > p.price && <span className="price-mrp">{inr(mrp)}</span>}
          {discountPercent > 0 && <span className="price-off">-{discountPercent}%</span>}
        </div>

        {colors.length > 1 && (
          <div className="card-color-row" aria-label={`Available colors: ${colors.map(c => c.name).join(', ')}`}>
            {colors.slice(0, 5).map(c => (
              <span
                key={c.name}
                className="card-color-dot"
                style={{ background: c.hex }}
                title={c.name}
              />
            ))}
            <span className="card-color-label">
              {colors.length} Colors
            </span>
          </div>
        )}

        <button
          type="button"
          className="archive-add-btn"
          disabled={!p.stock}
          onClick={() => {
            add(p, 1);
            setBagOpen(true);
          }}
        >
          {p.stock ? '+ Add to Bag' : 'Sold Out'}
        </button>
      </div>
    </article>
  );
}
