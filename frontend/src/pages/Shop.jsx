import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, inr, getProductDiscount } from '../api.js';
import { useStore } from '../store.jsx';

// Category icon map for visual flair
const CATEGORY_AVATARS = {
  All: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=150&q=80',
  Phones: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=150&q=80',
  Laptops: 'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=150&q=80',
  Headphones: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=150&q=80',
  Watches: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=150&q=80',
  Accessories: 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=150&q=80',
};

export function Card({ p }) {
  const { add, toggleWishlist, isInWishlist } = useStore();
  const wishlisted = isInWishlist(p._id);
  const { mrp, discountPercent } = getProductDiscount(p);

  // Extract a clean brand label from title
  const brandName = p.category ? p.category.toUpperCase() : 'SLIKK EXCLUSIVE';

  return (
    <div className="product-card">
      {/* Image Wrap */}
      <div className="card-image-wrap">
        <Link to={`/product/${p._id}`}>
          <img src={p.image} alt={p.name} loading="lazy" />
        </Link>

        {/* Top-Right Quick View */}
        <Link to={`/product/${p._id}`} className="btn-quick-view" title="Quick view">
          👁
        </Link>

        {/* Bottom-Right Wishlist Heart Button */}
        <button
          className="btn-wishlist"
          onClick={e => {
            e.preventDefault();
            toggleWishlist(p);
          }}
          aria-label={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
        >
          {wishlisted ? '❤️' : '🤍'}
        </button>

        {/* Bottom-Left Slikk Try & Buy Pill */}
        <span className="badge-try-buy">⚡ Try & Buy</span>
      </div>

      {/* Card Details */}
      <div className="card-body">
        <div className="card-brand">{brandName}</div>
        <Link to={`/product/${p._id}`}>
          <h3 className="card-title" title={p.name}>
            {p.name}
          </h3>
        </Link>

        <div className="card-meta-row">
          <span>⭐ {p.rating || 4.2}</span>
          <span>•</span>
          <span>{p.stock > 0 ? (p.stock < 5 ? `Only ${p.stock} left` : 'In stock') : 'Sold out'}</span>
        </div>

        <div className="card-price-row">
          <span className="card-price">{inr(p.price)}</span>
          {mrp > p.price && <span className="card-mrp">{inr(mrp)}</span>}
          {discountPercent > 0 && (
            <span className="card-discount-ribbon">{discountPercent}% OFF</span>
          )}
        </div>

        <button
          className="card-add-btn"
          disabled={!p.stock}
          onClick={() => add(p)}
        >
          {p.stock ? '+ Add to Bag' : 'Out of Stock'}
        </button>
      </div>
    </div>
  );
}

export default function Shop() {
  const { token, wishlist } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const urlQ = searchParams.get('q') || '';
  const urlCat = searchParams.get('category') || '';
  const urlSort = searchParams.get('sort') || '';
  const urlMax = searchParams.get('max') || '';
  const isWishlistView = searchParams.get('view') === 'wishlist';

  const [q, setQ] = useState(urlQ);
  const [category, setCategory] = useState(urlCat);
  const [sort, setSort] = useState(urlSort);
  const [max, setMax] = useState(urlMax);

  const [cats, setCats] = useState([]);
  const [products, setProducts] = useState([]);
  const [rec, setRec] = useState({ products: [] });
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  // Sync state with URL query params
  useEffect(() => {
    setQ(searchParams.get('q') || '');
    setCategory(searchParams.get('category') || '');
    setSort(searchParams.get('sort') || '');
    setMax(searchParams.get('max') || '');
  }, [searchParams]);

  useEffect(() => {
    api('/products/categories')
      .then(setCats)
      .catch(() => {});
  }, []);

  useEffect(() => {
    api('/products/recommended', { token })
      .then(setRec)
      .catch(() => {});
  }, [token]);

  useEffect(() => {
    const t = setTimeout(() => {
      const qs = new URLSearchParams({
        ...(q && { q }),
        ...(category && { category }),
        ...(sort && { sort }),
        ...(max && { max }),
      });
      setLoading(true);
      api('/products?' + qs)
        .then(d => {
          setProducts(d);
          setErr('');
        })
        .catch(e => setErr(e.message))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(t);
  }, [q, category, sort, max]);

  const handleCategorySelect = c => {
    const nextCat = category === c ? '' : c;
    setCategory(nextCat);
    const newParams = new URLSearchParams(searchParams);
    if (nextCat) newParams.set('category', nextCat);
    else newParams.delete('category');
    newParams.delete('view');
    setSearchParams(newParams);
  };

  const handleClearFilters = () => {
    setQ('');
    setCategory('');
    setSort('');
    setMax('');
    setSearchParams({});
  };

  return (
    <>
      {/* Category Avatar Scroller */}
      <section className="category-scroller" aria-label="Quick Category Filter">
        <div
          className="category-avatar-pill"
          onClick={() => handleCategorySelect('')}
        >
          <div className={`avatar-circle ${!category && !isWishlistView ? 'active' : ''}`}>
            <img src={CATEGORY_AVATARS.All} alt="All Fits" />
          </div>
          <span className={`avatar-label ${!category && !isWishlistView ? 'active' : ''}`}>
            All Fits
          </span>
        </div>

        {cats.map(c => {
          const avatarUrl =
            CATEGORY_AVATARS[c] ||
            `https://picsum.photos/seed/${encodeURIComponent(c)}/150/150`;
          const isActive = category === c && !isWishlistView;
          return (
            <div
              key={c}
              className="category-avatar-pill"
              onClick={() => handleCategorySelect(c)}
            >
              <div className={`avatar-circle ${isActive ? 'active' : ''}`}>
                <img src={avatarUrl} alt={c} />
              </div>
              <span className={`avatar-label ${isActive ? 'active' : ''}`}>
                {c}
              </span>
            </div>
          );
        })}
      </section>

      {/* Hero Promotional Banner (Shown on default clean view) */}
      {!q && !category && !max && !isWishlistView && (
        <section className="hero-banner">
          <div className="hero-tag">
            <span>⚡ SliKK EXPRESS 60 MINS</span>
          </div>
          <h1 className="hero-title">
            TRENDING STREETWEAR &amp; TECH
          </h1>
          <p className="hero-sub">
            Get your entire look delivered in under an hour. Try before you pay with zero-risk home trial.
          </p>
          <button
            className="hero-btn"
            onClick={() => {
              const el = document.getElementById('catalog-grid');
              el?.scrollIntoView({ behavior: 'smooth' });
            }}
          >
            Explore Drops &rarr;
          </button>
        </section>
      )}

      {/* Filter and Sort Toolbar */}
      <section className="filter-sort-bar">
        <div className="filter-chips">
          <button
            className={`filter-chip ${!category && !isWishlistView ? 'active' : ''}`}
            onClick={() => handleCategorySelect('')}
          >
            All Items
          </button>
          {cats.map(c => (
            <button
              key={c}
              className={`filter-chip ${category === c ? 'active' : ''}`}
              onClick={() => handleCategorySelect(c)}
            >
              {c}
            </button>
          ))}
          {isWishlistView && (
            <span className="filter-chip active" style={{ background: 'var(--slikk-maroon)' }}>
              Saved Wishlist ({wishlist.length})
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <input
            type="number"
            placeholder="Max price ₹"
            value={max}
            onChange={e => setMax(e.target.value)}
            style={{ width: 130, padding: '6px 12px', fontSize: 12, borderRadius: 9999 }}
          />

          <select
            className="sort-select"
            value={sort}
            onChange={e => setSort(e.target.value)}
            aria-label="Sort products"
          >
            <option value="">Sort: Newest Drops</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating">Top Rated Picks</option>
          </select>

          {(q || category || max || sort || isWishlistView) && (
            <button
              onClick={handleClearFilters}
              style={{ fontSize: 12, color: 'var(--slikk-text-muted)', textDecoration: 'underline' }}
            >
              Reset
            </button>
          )}
        </div>
      </section>

      {/* Backend Connection Error */}
      {err && (
        <div style={{ background: '#fee2e2', color: '#991b1b', padding: 14, borderRadius: 12, marginBottom: 16 }}>
          <b>Connection Note:</b> {err} — is the backend server running?
        </div>
      )}

      {/* Dedicated Wishlist View */}
      {isWishlistView ? (
        <section>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '20px 0 16px' }}>
            <h2 style={{ fontSize: 20, fontWeight: 800, margin: 0 }}>My Saved Wishlist</h2>
            <button onClick={handleClearFilters} style={{ fontSize: 13, textDecoration: 'underline' }}>
              &larr; Back to Shop
            </button>
          </div>

          {wishlist.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '60px 20px', background: '#fff', borderRadius: 16 }}>
              <div style={{ fontSize: 48, marginBottom: 10 }}>🤍</div>
              <h3>Your wishlist is empty</h3>
              <p className="muted">Tap the heart on any product to save it for later.</p>
              <button className="hero-btn" onClick={handleClearFilters} style={{ margin: '16px auto 0' }}>
                Discover Products
              </button>
            </div>
          ) : (
            <div className="product-grid">
              {wishlist.map(p => (
                <Card key={p._id} p={p} />
              ))}
            </div>
          )}
        </section>
      ) : (
        <>
          {/* Curated Recommendations (Visible when no active search/category filter) */}
          {!q && !category && !max && rec.products.length > 0 && (
            <section style={{ marginBottom: 36 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 14 }}>
                <h2 style={{ fontSize: 20, fontWeight: 800, margin: 0 }}>
                  {rec.personalized ? '⚡ Curated For You' : '🔥 Trending & Top Rated'}
                </h2>
                <span style={{ fontSize: 12, color: 'var(--slikk-text-muted)', fontWeight: 600 }}>
                  Ready for 60-min dispatch
                </span>
              </div>
              <div className="product-grid">
                {rec.products.map(p => (
                  <Card key={p._id} p={p} />
                ))}
              </div>
            </section>
          )}

          {/* Main Catalog Grid */}
          <section id="catalog-grid">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 14 }}>
              <h2 style={{ fontSize: 20, fontWeight: 800, margin: 0 }}>
                {category ? `${category} Collection` : q ? `Search Results for "${q}"` : 'All Products'}
              </h2>
              <span style={{ fontSize: 12, color: 'var(--slikk-text-muted)' }}>
                {loading ? 'Refreshing...' : `${products.length} items`}
              </span>
            </div>

            {loading ? (
              <div className="product-grid">
                {[1, 2, 3, 4].map(n => (
                  <div
                    key={n}
                    style={{
                      height: 320,
                      background: 'var(--slikk-surface-soft)',
                      borderRadius: 16,
                      animation: 'pulse 1.5s infinite',
                    }}
                  />
                ))}
              </div>
            ) : products.length > 0 ? (
              <div className="product-grid">
                {products.map(p => (
                  <Card key={p._id} p={p} />
                ))}
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '60px 20px', background: '#fff', borderRadius: 16 }}>
                <div style={{ fontSize: 40, marginBottom: 10 }}>🔍</div>
                <h3>No matching products found</h3>
                <p className="muted">Try adjusting your filters, budget, or search query.</p>
                <button className="hero-btn" onClick={handleClearFilters} style={{ margin: '14px auto 0' }}>
                  Clear Filters
                </button>
              </div>
            )}
          </section>
        </>
      )}
    </>
  );
}
