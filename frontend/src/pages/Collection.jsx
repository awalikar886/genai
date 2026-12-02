import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useStore } from '../store.jsx';
import ProductCard from '../components/ProductCard.jsx';

export default function Collection({ mode = 'collection' }) {
  const { wishlist } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const isWishlistPage = mode === 'wishlist' || searchParams.get('view') === 'wishlist';
  const isSearchPage = mode === 'search';

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState(searchParams.get('category') || '');
  const [sort, setSort] = useState(searchParams.get('sort') || '');
  const [max, setMax] = useState(searchParams.get('max') || '');

  const [cats, setCats] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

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
    if (isWishlistPage) {
      setLoading(false);
      return;
    }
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
    }, 180);
    return () => clearTimeout(t);
  }, [q, category, sort, max, isWishlistPage]);

  const selectCategory = c => {
    const nextCat = category === c ? '' : c;
    setCategory(nextCat);
    const next = new URLSearchParams(searchParams);
    if (nextCat) next.set('category', nextCat);
    else next.delete('category');
    setSearchParams(next);
  };

  const resetAll = () => {
    setQ('');
    setCategory('');
    setSort('');
    setMax('');
    setSearchParams({});
  };

  return (
    <div className="page-shell">
      <div className="editorial-header">
        <div>
          <span className="editorial-eyebrow">
            {isWishlistPage ? 'Private Curation' : isSearchPage ? 'Archive Search' : 'Curated Catalog'}
          </span>
          <h1 className="editorial-h1">
            {isWishlistPage
              ? 'Saved Archive Pieces'
              : isSearchPage
                ? q
                  ? `Search: "${q}"`
                  : 'Search The Archive'
                : category
                  ? `${category} Collection`
                  : 'All Collections'}
          </h1>
          <p className="editorial-sub">
            {isWishlistPage
              ? 'Pieces you bookmarked from THE ARCHIVE showroom and product studio.'
              : 'Live catalog connected directly to inventory. Select any piece to enter the 3D studio.'}
          </p>
        </div>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-muted)' }}>
          {loading ? 'LOADING...' : `${isWishlistPage ? wishlist.length : products.length} PIECES`}
        </span>
      </div>

      {!isWishlistPage && (
        <div className="archive-toolbar">
          <div className="archive-chip-row">
            <button
              type="button"
              className={`archive-chip ${!category ? 'active' : ''}`}
              onClick={() => selectCategory('')}
            >
              All
            </button>
            {cats.map(c => (
              <button
                key={c}
                type="button"
                className={`archive-chip ${category === c ? 'active' : ''}`}
                onClick={() => selectCategory(c)}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="archive-controls-row">
            <input
              type="search"
              className="archive-input-sm"
              style={{ width: isSearchPage ? 240 : 170 }}
              placeholder="Search keyword..."
              value={q}
              onChange={e => setQ(e.target.value)}
            />
            <input
              type="number"
              className="archive-input-sm"
              placeholder="Max ₹"
              value={max}
              onChange={e => setMax(e.target.value)}
            />
            <select
              className="archive-select-sm"
              value={sort}
              onChange={e => setSort(e.target.value)}
              aria-label="Sort products"
            >
              <option value="">Sort: Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="rating">Top Rated</option>
            </select>
            {(q || category || max || sort) && (
              <button
                type="button"
                onClick={resetAll}
                style={{ fontSize: 12, color: 'var(--beige)', textDecoration: 'underline' }}
              >
                Reset
              </button>
            )}
          </div>
        </div>
      )}

      {err && (
        <div
          style={{
            background: 'rgba(224, 82, 82, 0.14)',
            border: '1px solid rgba(224, 82, 82, 0.4)',
            color: 'var(--danger-text)',
            padding: 14,
            borderRadius: 10,
            marginBottom: 20,
          }}
        >
          {err}
        </div>
      )}

      {isWishlistPage ? (
        wishlist.length ? (
          <div className="archive-product-grid">
            {wishlist.map(p => (
              <ProductCard key={p._id} p={p} />
            ))}
          </div>
        ) : (
          <div className="glass-card" style={{ textAlign: 'center', padding: '64px 20px' }}>
            <h2 style={{ fontFamily: 'var(--font-editorial)', fontSize: 32, margin: '0 0 10px' }}>
              Your Archive Wishlist is Empty
            </h2>
            <p style={{ color: 'var(--text-muted)', marginBottom: 24 }}>
              Tap the heart icon on any piece to save it here.
            </p>
            <Link to="/collection" className="btn-luxury-primary">
              Browse Collections
            </Link>
          </div>
        )
      ) : loading ? (
        <div className="archive-product-grid">
          {[1, 2, 3, 4].map(n => (
            <div key={n} style={{ height: 390, borderRadius: 14, background: 'var(--bg-charcoal)', opacity: 0.55 }} />
          ))}
        </div>
      ) : products.length ? (
        <div className="archive-product-grid">
          {products.map(p => (
            <ProductCard key={p._id} p={p} />
          ))}
        </div>
      ) : (
        <div className="glass-card" style={{ textAlign: 'center', padding: '64px 20px' }}>
          <h2 style={{ fontFamily: 'var(--font-editorial)', fontSize: 32, margin: '0 0 10px' }}>
            No Pieces Found
          </h2>
          <p style={{ color: 'var(--text-muted)', marginBottom: 24 }}>
            Try adjusting your keyword, category, or budget filter.
          </p>
          <button type="button" className="btn-luxury-primary" onClick={resetAll}>
            Clear Filters
          </button>
        </div>
      )}
    </div>
  );
}
