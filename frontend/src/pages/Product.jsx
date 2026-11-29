import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { api, inr, getProductDiscount } from '../api.js';
import { useStore } from '../store.jsx';
import { Card } from './Shop.jsx';

const SIZES = ['S', 'M', 'L', 'XL', 'XXL'];

export default function Product() {
  const { id } = useParams();
  const nav = useNavigate();
  const { add, toggleWishlist, isInWishlist } = useStore();

  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const [qty, setQty] = useState(1);
  const [selectedSize, setSelectedSize] = useState('M');
  const [activeTab, setActiveTab] = useState('specs');
  const [activeImgIndex, setActiveImgIndex] = useState(0);

  useEffect(() => {
    setD(null);
    setQty(1);
    setActiveImgIndex(0);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    api('/products/' + id)
      .then(setD)
      .catch(e => setErr(e.message));
  }, [id]);

  if (err) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 20px' }}>
        <h3 style={{ color: 'var(--slikk-maroon)' }}>Unable to load product</h3>
        <p className="muted">{err}</p>
        <Link to="/" className="hero-btn" style={{ margin: '14px auto 0' }}>
          &larr; Back to Shop
        </Link>
      </div>
    );
  }

  if (!d) {
    return (
      <div style={{ textAlign: 'center', padding: '80px 20px' }}>
        <div style={{ fontSize: 32, marginBottom: 12 }}>⚡</div>
        <p style={{ fontWeight: 600 }}>Loading product details...</p>
      </div>
    );
  }

  const { product: p, related = [] } = d;
  const wishlisted = isInWishlist(p._id);
  const { mrp, discountPercent } = getProductDiscount(p);
  const couponDiscount = Math.round(p.price * 0.1);
  const couponPrice = p.price - couponDiscount;

  // Mock multi-angle thumbnail list using seed variations
  const galleryImages = [
    p.image,
    `https://picsum.photos/seed/${encodeURIComponent(p.name + '-alt1')}/600/800`,
    `https://picsum.photos/seed/${encodeURIComponent(p.name + '-alt2')}/600/800`,
  ];

  const handleBuyNow = () => {
    add(p, qty);
    nav('/cart');
  };

  return (
    <>
      {/* Breadcrumb Navigation */}
      <nav style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--slikk-text-muted)', margin: '14px 0 20px' }}>
        <Link to="/" style={{ textDecoration: 'underline' }}>Home</Link>
        <span>/</span>
        <Link to={`/?category=${encodeURIComponent(p.category)}`} style={{ textDecoration: 'underline' }}>{p.category}</Link>
        <span>/</span>
        <span style={{ color: 'var(--slikk-text-primary)', fontWeight: 600 }}>{p.name}</span>
      </nav>

      {/* Main PDP Grid */}
      <div className="pdp-container">
        {/* Gallery Column */}
        <div className="pdp-gallery">
          <div style={{ position: 'relative' }}>
            <img
              src={galleryImages[activeImgIndex] || p.image}
              alt={p.name}
              className="pdp-main-image"
            />
            {/* Slikk Badge Overlays */}
            <span className="badge-try-buy" style={{ fontSize: 11, padding: '6px 14px' }}>
              ⚡ Try &amp; Buy Available
            </span>
            <button
              className="btn-wishlist"
              onClick={() => toggleWishlist(p)}
              style={{ width: 40, height: 40, fontSize: 20 }}
              title={wishlisted ? 'Saved' : 'Save to wishlist'}
            >
              {wishlisted ? '❤️' : '🤍'}
            </button>
          </div>

          {/* Thumbnails Row */}
          <div className="pdp-thumbnails">
            {galleryImages.map((imgUrl, i) => (
              <img
                key={i}
                src={imgUrl}
                alt=""
                className={`pdp-thumb ${activeImgIndex === i ? 'active' : ''}`}
                onClick={() => setActiveImgIndex(i)}
              />
            ))}
          </div>
        </div>

        {/* Product Info Column */}
        <div className="pdp-info">
          <div>
            <div className="pdp-brand-header">{p.category} • SLIKK CURATED</div>
            <h1 className="pdp-title">{p.name}</h1>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="pdp-rating-badge">
              <span>⭐ {p.rating || 4.4}</span>
              <span style={{ color: 'var(--slikk-text-muted)' }}>| 124 verified reviews</span>
            </div>
            <span style={{ fontSize: 12, color: p.stock > 0 ? 'var(--slikk-green)' : '#ef4444', fontWeight: 700 }}>
              {p.stock > 0 ? `● In Stock (${p.stock} available)` : '● Currently Out of Stock'}
            </span>
          </div>

          {/* Pricing Row */}
          <div className="pdp-price-wrap">
            <span className="pdp-price">{inr(p.price)}</span>
            {mrp > p.price && <span className="pdp-mrp">{inr(mrp)}</span>}
            {discountPercent > 0 && (
              <span className="pdp-discount-pill">{discountPercent}% OFF</span>
            )}
          </div>

          {/* Coupon Callout Banner */}
          <div className="pdp-coupon-callout">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span>🎟️</span>
              <span>Get this at <b>{inr(couponPrice)}</b> with coupon <b>WELCOME10</b></span>
            </div>
            <span style={{ fontSize: 11, textDecoration: 'underline', cursor: 'pointer' }}>Apply in Bag &gt;</span>
          </div>

          {/* Size Selector */}
          <div className="pdp-size-section">
            <div className="size-heading-row">
              <span>SELECT SIZE: <b>{selectedSize}</b></span>
              <span style={{ color: 'var(--slikk-blue-link)', cursor: 'pointer' }}>Size Guide</span>
            </div>
            <div className="size-pills-wrap">
              {SIZES.map(s => {
                const isSelected = selectedSize === s;
                return (
                  <button
                    key={s}
                    className={`size-pill ${isSelected ? 'selected' : ''}`}
                    onClick={() => setSelectedSize(s)}
                  >
                    {s}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quantity Stepper */}
          {p.stock > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ fontSize: 13, fontWeight: 600 }}>Quantity:</span>
              <div className="cart-qty-stepper">
                <button onClick={() => setQty(Math.max(1, qty - 1))}>−</button>
                <b style={{ minWidth: 20, textAlign: 'center' }}>{qty}</b>
                <button onClick={() => setQty(Math.min(p.stock, qty + 1))}>+</button>
              </div>
            </div>
          )}

          {/* Dual Action Buttons */}
          <div className="pdp-sticky-bar">
            <button
              className="btn-buy-now"
              disabled={!p.stock}
              onClick={handleBuyNow}
            >
              Buy Now
            </button>
            <button
              className="btn-add-bag"
              disabled={!p.stock}
              onClick={() => add(p, qty)}
            >
              + Add to Bag
            </button>
          </div>

          {/* Delivery Guarantees */}
          <div className="delivery-guarantee-box">
            <div className="guarantee-item">
              <span>⚡</span>
              <span><b>Delivery in 60 mins</b> to your doorstep in selected hubs</span>
            </div>
            <div className="guarantee-item">
              <span>👕</span>
              <span><b>Try &amp; Buy:</b> Try on delivery, pay only for what fits</span>
            </div>
            <div className="guarantee-item">
              <span>🔄</span>
              <span><b>7-Day Hassle-free Exchange:</b> Doorstep reverse pickup</span>
            </div>
          </div>

          {/* Specifications Box */}
          <div className="pdp-specs-box">
            <div className="specs-tabs-header">
              <button
                className={`specs-tab-btn ${activeTab === 'specs' ? 'active' : ''}`}
                onClick={() => setActiveTab('specs')}
              >
                Specifications
              </button>
              <button
                className={`specs-tab-btn ${activeTab === 'desc' ? 'active' : ''}`}
                onClick={() => setActiveTab('desc')}
              >
                Description
              </button>
            </div>

            {activeTab === 'specs' ? (
              <div className="specs-grid">
                <div className="spec-cell">
                  <span className="label">Category</span>
                  <span className="val">{p.category}</span>
                </div>
                <div className="spec-cell">
                  <span className="label">Fitting</span>
                  <span className="val">Regular / Tailored</span>
                </div>
                <div className="spec-cell">
                  <span className="label">Delivery Mode</span>
                  <span className="val">Express (60 Mins)</span>
                </div>
                <div className="spec-cell">
                  <span className="label">Trial Option</span>
                  <span className="val">Try &amp; Buy Enabled</span>
                </div>
                <div className="spec-cell">
                  <span className="label">Authenticity</span>
                  <span className="val">100% Verified</span>
                </div>
                <div className="spec-cell">
                  <span className="label">Tags</span>
                  <span className="val">{(p.tags || []).join(', ') || 'Fashion, Trendy'}</span>
                </div>
              </div>
            ) : (
              <div style={{ padding: 16, fontSize: 13, lineHeight: 1.6, color: 'var(--slikk-text-secondary)' }}>
                {p.description || 'Premium quality apparel and lifestyle collection curated for fast delivery.'}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* You May Also Like Section */}
      {related.length > 0 && (
        <section style={{ marginTop: 60 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 18 }}>
            <h2 style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>You May Also Like</h2>
            <Link to={`/?category=${encodeURIComponent(p.category)}`} style={{ fontSize: 13, color: 'var(--slikk-black)', fontWeight: 600, textDecoration: 'underline' }}>
              View More &rarr;
            </Link>
          </div>
          <div className="product-grid">
            {related.map(r => (
              <Card key={r._id} p={r} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
