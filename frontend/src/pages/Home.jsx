import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useStore } from '../store.jsx';
import Showroom360 from '../components/Showroom360.jsx';
import ProductCard from '../components/ProductCard.jsx';

export default function Home() {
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

  const [showroomProducts, setShowroomProducts] = useState([]);
  const [mediaSummary, setMediaSummary] = useState({});
  const [products, setProducts] = useState([]);
  const [cats, setCats] = useState([]);
  const [rec, setRec] = useState({ products: [] });
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  useEffect(() => {
    setQ(searchParams.get('q') || '');
    setCategory(searchParams.get('category') || '');
    setSort(searchParams.get('sort') || '');
    setMax(searchParams.get('max') || '');
  }, [searchParams]);

  useEffect(() => {
    api('/products')
      .then(setShowroomProducts)
      .catch(() => {});
    api('/products/media-summary')
      .then(setMediaSummary)
      .catch(() => {});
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
    }, 200);
    return () => clearTimeout(t);
  }, [q, category, sort, max]);

  const handleCategorySelect = c => {
    const nextCat = category === c ? '' : c;
    setCategory(nextCat);
    const next = new URLSearchParams(searchParams);
    if (nextCat) next.set('category', nextCat);
    else next.delete('category');
    next.delete('view');
    setSearchParams(next);
  };

  const handleClear = () => {
    setQ('');
    setCategory('');
    setSort('');
    setMax('');
    setSearchParams({});
  };

  return (
    <>
      {/* Full-Screen 360° Product Showroom (Zero 3D Models) */}
      <Showroom360 products={showroomProducts} mediaSummary={mediaSummary} loading={loading} />

      {/* Below-the-Fold Curated Archive Catalog */}
      <div id="archive-catalog" className="section-container">
        {err && (
          <div
            style={{
              background: 'rgba(201, 37, 37, 0.16)',
              border: '1px solid rgba(201, 37, 37, 0.45)',
              color: 'var(--danger-text)',
              padding: '14px 18px',
              borderRadius: 12,
              marginBottom: 28,
              fontSize: 13,
            }}
          >
            <strong>Backend Notice:</strong> {err} — verify the API server is running on port 5000.
          </div>
        )}

        {/* Curated Recommendations */}
        {!q && !category && !max && !isWishlistView && rec.products?.length > 0 && (
          <section style={{ marginBottom: 64 }}>
            <div className="editorial-header">
              <div>
                <span className="editorial-eyebrow">
                  {rec.personalized ? 'Personalized Selection' : 'Curator Highlights'}
                </span>
                <h2 className="editorial-h1">
                  {rec.personalized ? 'Curated For Your Profile' : 'Spotlight Pieces'}
                </h2>
              </div>
              <Link to="/collection" className="btn-luxury-outline">
                Full Lookbook →
              </Link>
            </div>
            <div className="archive-product-grid">
              {rec.products.map(p => (
                <ProductCard key={p._id} p={p} />
              ))}
            </div>
          </section>
        )}

        {/* Main Archive Filter + Grid */}
        <section>
          <div className="editorial-header">
            <div>
              <span className="editorial-eyebrow">Season Archive · Live Inventory</span>
              <h2 className="editorial-h1">
                {isWishlistView
                  ? 'Saved Archive Pieces'
                  : category
                    ? `${category} Collection`
                    : q
                      ? `Results for "${q}"`
                      : 'The Complete Collection'}
              </h2>
            </div>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-muted)' }}>
              {loading ? 'SYNCHRONIZING...' : `${isWishlistView ? wishlist.length : products.length} PIECES`}
            </span>
          </div>

          <div className="archive-toolbar">
            <div className="archive-chip-row">
              <button
                type="button"
                className={`archive-chip ${!category && !isWishlistView ? 'active' : ''}`}
                onClick={() => handleCategorySelect('')}
              >
                All Pieces
              </button>
              {cats.map(c => (
                <button
                  key={c}
                  type="button"
                  className={`archive-chip ${category === c && !isWishlistView ? 'active' : ''}`}
                  onClick={() => handleCategorySelect(c)}
                >
                  {c}
                </button>
              ))}
            </div>

            <div className="archive-controls-row">
              <input
                type="search"
                className="archive-input-sm"
                placeholder="Filter keyword..."
                value={q}
                onChange={e => setQ(e.target.value)}
                aria-label="Filter by keyword"
              />
              <input
                type="number"
                className="archive-input-sm"
                placeholder="Max price ₹"
                value={max}
                onChange={e => setMax(e.target.value)}
                aria-label="Maximum price"
              />
              <select
                className="archive-select-sm"
                value={sort}
                onChange={e => setSort(e.target.value)}
                aria-label="Sort collection"
              >
                <option value="">Sort: Newest Archive</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="rating">Highest Rated</option>
              </select>
              {(q || category || max || sort || isWishlistView) && (
                <button
                  type="button"
                  onClick={handleClear}
                  style={{ fontSize: 12, color: 'var(--beige)', textDecoration: 'underline' }}
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          {isWishlistView ? (
            wishlist.length ? (
              <div className="archive-product-grid">
                {wishlist.map(p => (
                  <ProductCard key={p._id} p={p} />
                ))}
              </div>
            ) : (
              <div className="glass-card" style={{ textAlign: 'center', padding: '64px 20px' }}>
                <h3 style={{ fontFamily: 'var(--font-editorial)', fontSize: 28, margin: '0 0 8px' }}>
                  No Saved Pieces Yet
                </h3>
                <p style={{ color: 'var(--text-muted)', marginBottom: 20 }}>
                  Save items from the 3D showroom or catalog to curate your private archive.
                </p>
                <button type="button" className="btn-luxury-primary" onClick={handleClear}>
                  Explore Collection
                </button>
              </div>
            )
          ) : loading ? (
            <div className="archive-product-grid">
              {[1, 2, 3, 4].map(n => (
                <div
                  key={n}
                  style={{
                    height: 390,
                    borderRadius: 14,
                    background: 'var(--bg-charcoal)',
                    border: '1px solid var(--border-subtle)',
                    opacity: 0.6,
                  }}
                />
              ))}
            </div>
          ) : products.length > 0 ? (
            <div className="archive-product-grid">
              {products.map(p => (
                <ProductCard key={p._id} p={p} />
              ))}
            </div>
          ) : (
            <div className="glass-card" style={{ textAlign: 'center', padding: '64px 20px' }}>
              <h3 style={{ fontFamily: 'var(--font-editorial)', fontSize: 28, margin: '0 0 8px' }}>
                No Matching Pieces
              </h3>
              <p style={{ color: 'var(--text-muted)', marginBottom: 20 }}>
                Adjust your search term, category, or budget filter.
              </p>
              <button type="button" className="btn-luxury-primary" onClick={handleClear}>
                Reset Filters
              </button>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
