import { useEffect, useState, useMemo } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  Heart,
  Minus,
  Plus,
  ChevronDown,
  ChevronUp,
  Truck,
  ShieldCheck,
  RefreshCw,
  ShoppingBag,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  RotateCw,
  Image as ImageIcon,
  Film,
} from 'lucide-react';
import { api, inr, getProductDiscount } from '../api.js';
import { useStore, ARCHIVE_SIZES } from '../store.jsx';
import Product360Viewer from '../components/Product360Viewer.jsx';
import ProductCard from '../components/ProductCard.jsx';

export default function Product() {
  const { id } = useParams();
  const nav = useNavigate();
  const { add, toggleWishlist, isInWishlist, setBagOpen } = useStore();

  const [d, setD] = useState(null);
  const [mediaSets, setMediaSets] = useState([]);
  const [err, setErr] = useState('');
  const [qty, setQty] = useState(1);
  const [selectedSize, setSelectedSize] = useState('M');
  const [selectedColor, setSelectedColor] = useState(null);
  const [activeMediaTab, setActiveMediaTab] = useState('auto'); // '360' | 'front' | 'back' | 'side' | 'gallery' | 'video'
  const [galleryIdx, setGalleryIdx] = useState(0);
  const [openAccordion, setOpenAccordion] = useState('details');

  useEffect(() => {
    setD(null);
    setMediaSets([]);
    setQty(1);
    setActiveMediaTab('auto');
    setGalleryIdx(0);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    Promise.all([
      api('/products/' + id),
      api('/products/' + id + '/media').catch(() => ({ media: [] })),
    ])
      .then(([prodRes, mediaRes]) => {
        setD(prodRes);
        const sets = mediaRes?.media || [];
        setMediaSets(sets);
        const firstVariant = prodRes?.product?.variants?.[0];
        const firstColor = firstVariant
          ? {
              name: firstVariant.name || firstVariant.variantId,
              hex: firstVariant.colorHex || '#141414',
              image: firstVariant.image || '',
            }
          : null;
        setSelectedColor(firstColor);
      })
      .catch(e => setErr(e.message));
  }, [id]);

  // Select variant-specific 360° media if available, otherwise fall back to default 360° media
  const active360Media = useMemo(() => {
    const validSets = mediaSets.filter(m => m.mediaType === '360_spin' && m.frames?.length > 0);
    if (!validSets.length) return null;
    const match = validSets.find(
      m => m.variantId?.toLowerCase() === selectedColor?.name?.toLowerCase()
    );
    return match || validSets.find(m => m.variantId === 'default') || validSets[0];
  }, [mediaSets, selectedColor]);

  const activeVideoMedia = useMemo(
    () => mediaSets.find(m => Boolean(m.videoUrl)),
    [mediaSets]
  );

  // Resolve active tab automatically based on whether 360° photography exists
  const resolvedTab = useMemo(() => {
    if (activeMediaTab !== 'auto') {
      if (activeMediaTab === '360' && !active360Media) return 'front';
      if (activeMediaTab === 'side' && !(active360Media?.frames?.length >= 4)) return 'front';
      if (activeMediaTab === 'back' && !(active360Media?.frames?.length >= 4)) return 'front';
      return activeMediaTab;
    }
    return active360Media ? '360' : 'front';
  }, [activeMediaTab, active360Media]);

  if (err) {
    return (
      <div className="page-shell" style={{ textAlign: 'center', paddingTop: 140 }}>
        <h2 style={{ fontFamily: 'var(--font-editorial)', fontSize: 34 }}>Piece Unavailable</h2>
        <p style={{ color: 'var(--text-muted)', marginBottom: 24 }}>{err}</p>
        <Link to="/" className="btn-luxury-primary">
          Return to Showroom
        </Link>
      </div>
    );
  }

  if (!d) {
    return (
      <div className="page-shell" style={{ textAlign: 'center', paddingTop: 150 }}>
        <div className="editorial-eyebrow">Preparing Product Studio...</div>
        <p style={{ color: 'var(--text-muted)' }}>Loading product media &amp; specifications</p>
      </div>
    );
  }

  const { product: p, related = [] } = d;
  const wishlisted = isInWishlist(p._id);
  const { mrp, discountPercent } = getProductDiscount(p);
  const couponPrice = Math.round(p.price * 0.9);

  const colorOptions = Array.isArray(p.variants)
    ? p.variants
        .filter(v => v && (v.name || v.variantId))
        .map(v => ({
          name: v.name || v.variantId,
          hex: v.colorHex || '#141414',
          image: v.image || '',
        }))
    : [];
  const hasOtherColors = colorOptions.length > 1;
  const activeColor = selectedColor || colorOptions[0] || null;

  // Derive Front / Side / Back views from published 360° frames or distinct variant photos
  const frames = active360Media?.frames || [];
  const frontUrl = frames[0]?.url || activeColor?.image || p.image;
  const sideUrl = frames.length >= 4 ? frames[Math.floor(frames.length * 0.25)]?.url || '' : '';
  const backUrl = frames.length >= 4 ? frames[Math.floor(frames.length * 0.5)]?.url || '' : '';
  const hasDistinctSide = Boolean(sideUrl && sideUrl !== frontUrl);
  const hasDistinctBack = Boolean(backUrl && backUrl !== frontUrl);

  const extraProductImages = Array.isArray(p.images) ? p.images.filter(Boolean) : [];
  const variantImages = colorOptions.map(c => c.image).filter(Boolean);
  const galleryImages = [
    ...new Set([frontUrl, ...extraProductImages, sideUrl, backUrl, ...variantImages, p.image].filter(Boolean)),
  ];
  const hasGallery = galleryImages.length > 1;
  const safeGalleryIdx = Math.min(galleryIdx, Math.max(0, galleryImages.length - 1));

  const angleViewMap = {
    front: frontUrl,
    side: sideUrl,
    back: backUrl,
    gallery: galleryImages[safeGalleryIdx] || frontUrl,
  };

  const stepGallery = delta => {
    if (!galleryImages.length) return;
    const baseIdx =
      resolvedTab === 'gallery'
        ? safeGalleryIdx
        : Math.max(0, galleryImages.indexOf(angleViewMap[resolvedTab] || frontUrl));
    const nextIdx = (baseIdx + delta + galleryImages.length) % galleryImages.length;
    setGalleryIdx(nextIdx);
    setActiveMediaTab('gallery');
  };

  const handleAddToBag = () => {
    add(p, qty, { size: selectedSize, color: activeColor?.name || '' });
    setBagOpen(true);
  };

  const handleBuyNow = () => {
    add(p, qty, { size: selectedSize, color: activeColor?.name || '' });
    nav('/checkout');
  };

  return (
    <div className="page-shell">
      {/* Breadcrumb */}
      <nav
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          fontFamily: 'var(--font-mono)',
          fontSize: 11,
          letterSpacing: '0.12em',
          textTransform: 'uppercase',
          color: 'var(--text-muted)',
          marginBottom: 24,
          flexWrap: 'wrap',
        }}
      >
        <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--beige)' }}>
          <ArrowLeft size={13} /> Showroom
        </Link>
        <span>/</span>
        <Link to={`/collection?category=${encodeURIComponent(p.category)}`} style={{ color: 'var(--beige)' }}>
          {p.category}
        </Link>
        <span>/</span>
        <span style={{ color: 'var(--cream)' }}>{p.name}</span>
      </nav>

      {/* Split-Screen Product Media + Information */}
      <div className="pdp-showroom-grid">
        {/* LEFT COLUMN: Universal 360° Product Viewer & Angle Views */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* Media Navigation Tabs */}
          <div className="archive-chip-row" role="tablist" aria-label="Product Media Views">
            {active360Media && (
              <button
                type="button"
                role="tab"
                aria-selected={resolvedTab === '360'}
                className={`archive-chip ${resolvedTab === '360' ? 'active' : ''}`}
                onClick={() => setActiveMediaTab('360')}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <RotateCw size={13} /> Interactive View ({active360Media.frameCount}f)
              </button>
            )}

            <button
              type="button"
              role="tab"
              aria-selected={resolvedTab === 'front'}
              className={`archive-chip ${resolvedTab === 'front' ? 'active' : ''}`}
              onClick={() => setActiveMediaTab('front')}
            >
              Front View
            </button>

            {hasDistinctSide && (
              <button
                type="button"
                role="tab"
                aria-selected={resolvedTab === 'side'}
                className={`archive-chip ${resolvedTab === 'side' ? 'active' : ''}`}
                onClick={() => setActiveMediaTab('side')}
              >
                Side View
              </button>
            )}

            {hasDistinctBack && (
              <button
                type="button"
                role="tab"
                aria-selected={resolvedTab === 'back'}
                className={`archive-chip ${resolvedTab === 'back' ? 'active' : ''}`}
                onClick={() => setActiveMediaTab('back')}
              >
                Back View
              </button>
            )}

            {hasGallery && (
              <button
                type="button"
                role="tab"
                aria-selected={resolvedTab === 'gallery'}
                className={`archive-chip ${resolvedTab === 'gallery' ? 'active' : ''}`}
                onClick={() => setActiveMediaTab('gallery')}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <ImageIcon size={13} /> Gallery ({galleryImages.length})
              </button>
            )}

            {activeVideoMedia && (
              <button
                type="button"
                role="tab"
                aria-selected={resolvedTab === 'video'}
                className={`archive-chip ${resolvedTab === 'video' ? 'active' : ''}`}
                onClick={() => setActiveMediaTab('video')}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <Film size={13} /> Video
              </button>
            )}
          </div>

          {/* Active Viewer Content */}
          {resolvedTab === '360' && active360Media ? (
            <Product360Viewer
              frames={active360Media.frames}
              direction={active360Media.config?.rotationDirection || 'cw'}
              startFrame={active360Media.config?.startFrame || 0}
              background={active360Media.config?.background || 'transparent'}
              productName={p.name}
              fallbackImage={p.image}
            />
          ) : resolvedTab === 'video' && activeVideoMedia ? (
            <div className="pdp-viewer-stage">
              <video
                src={activeVideoMedia.videoUrl}
                controls
                playsInline
                style={{ width: '100%', maxHeight: 560, background: 'var(--bg-void)' }}
              />
            </div>
          ) : (
            <div className="pdp-viewer-stage">
              <div
                className="pdp-canvas-box"
                style={{
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 24,
                  cursor: 'default',
                }}
              >
                {hasGallery && (
                  <button
                    type="button"
                    className="glass-pill-btn glass-icon-btn"
                    onClick={() => stepGallery(-1)}
                    aria-label="Previous image"
                    style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', zIndex: 2 }}
                  >
                    <ChevronLeft size={16} />
                  </button>
                )}

                <img
                  src={angleViewMap[resolvedTab] || p.image}
                  alt={`${p.name} ${resolvedTab}`}
                  style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', borderRadius: 12 }}
                />

                {hasGallery && (
                  <button
                    type="button"
                    className="glass-pill-btn glass-icon-btn"
                    onClick={() => stepGallery(1)}
                    aria-label="Next image"
                    style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)', zIndex: 2 }}
                  >
                    <ChevronRight size={16} />
                  </button>
                )}
              </div>

              {hasGallery && (
                <div className="pdp-gallery-strip">
                  {galleryImages.map((src, idx) => {
                    const currentDisplayed = angleViewMap[resolvedTab] || p.image;
                    const isActiveThumb =
                      resolvedTab === 'gallery' ? safeGalleryIdx === idx : currentDisplayed === src && idx === 0;
                    return (
                      <button
                        key={src}
                        type="button"
                        className={`pdp-strip-thumb ${isActiveThumb ? 'active' : ''}`}
                        onClick={() => {
                          setGalleryIdx(idx);
                          setActiveMediaTab('gallery');
                        }}
                      >
                        <img src={src} alt={`${p.name} view ${idx + 1}`} />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Product Information Panel */}
        <div className="pdp-panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
            <div>
              <span className="editorial-eyebrow" style={{ marginBottom: 4 }}>
                {p.brand || 'THE HOX'} · {p.category} {p.sku ? `· ${p.sku}` : ''}
              </span>
              <h1 className="pdp-title-lg">{p.name}</h1>
            </div>

            <button
              type="button"
              className="glass-pill-btn glass-icon-btn"
              onClick={() => toggleWishlist(p)}
              aria-label={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
              style={{
                background: wishlisted ? 'var(--cream)' : undefined,
                color: wishlisted ? 'var(--bg-void)' : undefined,
              }}
            >
              <Heart size={16} fill={wishlisted ? 'currentColor' : 'none'} />
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontFamily: 'var(--font-mono)', fontSize: 12, flexWrap: 'wrap' }}>
            <span style={{ color: 'var(--beige)' }}>★ {p.rating || 4.4} / 5.0</span>
            <span style={{ color: 'var(--border-strong)' }}>|</span>
            <span style={{ color: p.stock > 0 ? 'var(--success-text)' : 'var(--danger-text)' }}>
              {p.stock > 0 ? `IN STOCK (${p.stock} AVAILABLE)` : 'SOLD OUT'}
            </span>
            {active360Media && (
              <>
                <span style={{ color: 'var(--border-strong)' }}>|</span>
                <span style={{ color: 'var(--cream)' }}>STUDIO VERIFIED</span>
              </>
            )}
          </div>

          {/* Price & Discount */}
          <div>
            <div className="pdp-price-row">
              <span className="pdp-price-lg">{inr(p.price)}</span>
              {mrp > p.price && (
                <span className="price-mrp" style={{ fontSize: 16 }}>
                  {inr(mrp)}
                </span>
              )}
              {discountPercent > 0 && <span className="pdp-discount-tag">{discountPercent}% OFF</span>}
            </div>
            <div
              style={{
                marginTop: 10,
                padding: '10px 14px',
                borderRadius: 10,
                background: 'rgba(120, 84, 59, 0.16)',
                border: '1px solid rgba(214, 197, 174, 0.22)',
                fontSize: 12,
                color: 'var(--cream)',
              }}
            >
              Unlock at <strong style={{ fontFamily: 'var(--font-mono)' }}>{inr(couponPrice)}</strong> with code{' '}
              <strong style={{ fontFamily: 'var(--font-mono)', color: 'var(--beige)' }}>WELCOME10</strong> at checkout.
            </div>
          </div>

          <p style={{ fontSize: 14, lineHeight: 1.65, color: 'var(--text-secondary)', margin: 0 }}>
            {p.description || 'Curated architectural product with verified stock and fast dispatch.'}
          </p>

          {/* Available Product Colors / Finish (only shown when multiple colors exist) */}
          {hasOtherColors && (
            <div>
              <div className="pdp-variant-label">
                <span>Finish / Variant · Available Colors ({colorOptions.length})</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--cream)' }}>
                  <span
                    className="swatch-dot"
                    style={{ width: 11, height: 11, background: activeColor?.hex || '#141414', display: 'inline-block' }}
                  />
                  {activeColor?.name}
                </span>
              </div>
              <div className="color-swatch-row">
                {colorOptions.map(color => {
                  const isSelected = activeColor?.name === color.name;
                  return (
                    <button
                      key={color.name}
                      type="button"
                      className={`color-swatch-btn ${isSelected ? 'selected' : ''}`}
                      onClick={() => {
                        setSelectedColor(color);
                        setGalleryIdx(0);
                        if (color.image && !active360Media) setActiveMediaTab('front');
                      }}
                      title={`Available color: ${color.name}`}
                      aria-pressed={isSelected}
                    >
                      <span className="swatch-dot" style={{ background: color.hex }} />
                      <span>{color.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Size Selector */}
          <div>
            <div className="pdp-variant-label">
              <span>Select Size / Spec</span>
              <span>Selected: {selectedSize}</span>
            </div>
            <div className="size-grid">
              {ARCHIVE_SIZES.map(sz => (
                <button
                  key={sz}
                  type="button"
                  className={`size-btn ${selectedSize === sz ? 'selected' : ''}`}
                  onClick={() => setSelectedSize(sz)}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>

          {/* Quantity & Actions */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {p.stock > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span className="pdp-variant-label" style={{ margin: 0 }}>
                  Quantity
                </span>
                <div className="qty-stepper">
                  <button type="button" onClick={() => setQty(q => Math.max(1, q - 1))} aria-label="Decrease quantity">
                    <Minus size={14} />
                  </button>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 14, minWidth: 22, textAlign: 'center' }}>
                    {qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQty(q => Math.min(p.stock, q + 1))}
                    aria-label="Increase quantity"
                  >
                    <Plus size={14} />
                  </button>
                </div>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <button type="button" className="btn-luxury-primary" disabled={!p.stock} onClick={handleAddToBag}>
                <ShoppingBag size={15} />
                {p.stock ? 'Add to Bag' : 'Sold Out'}
              </button>

              <button type="button" className="btn-luxury-outline" disabled={!p.stock} onClick={handleBuyNow}>
                Buy Now
              </button>
            </div>
          </div>

          {/* Accordions */}
          <div className="archive-accordion">
            <div className="accordion-item">
              <button
                type="button"
                className="accordion-trigger"
                onClick={() => setOpenAccordion(a => (a === 'details' ? '' : 'details'))}
              >
                <span>Product Details &amp; Specifications</span>
                {openAccordion === 'details' ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </button>
              {openAccordion === 'details' && (
                <div className="accordion-body">
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <div>
                      <div style={{ color: 'var(--beige)', fontSize: 11, fontFamily: 'var(--font-mono)' }}>CATEGORY</div>
                      <div>{p.category}</div>
                    </div>
                    <div>
                      <div style={{ color: 'var(--beige)', fontSize: 11, fontFamily: 'var(--font-mono)' }}>BRAND</div>
                      <div>{p.brand || 'THE HOX'}</div>
                    </div>
                    {hasOtherColors && (
                      <div>
                        <div style={{ color: 'var(--beige)', fontSize: 11, fontFamily: 'var(--font-mono)' }}>AVAILABLE COLORS</div>
                        <div>{colorOptions.map(c => c.name).join(', ')}</div>
                      </div>
                    )}
                    <div>
                      <div style={{ color: 'var(--beige)', fontSize: 11, fontFamily: 'var(--font-mono)' }}>TAGS</div>
                      <div>{(p.tags || []).join(', ') || 'Curated, Verified'}</div>
                    </div>
                    <div>
                      <div style={{ color: 'var(--beige)', fontSize: 11, fontFamily: 'var(--font-mono)' }}>STUDIO MEDIA</div>
                      <div>{active360Media ? `${active360Media.frameCount} interactive frames` : 'Standard Gallery'}</div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="accordion-item">
              <button
                type="button"
                className="accordion-trigger"
                onClick={() => setOpenAccordion(a => (a === 'shipping' ? '' : 'shipping'))}
              >
                <span>Shipping &amp; Returns</span>
                {openAccordion === 'shipping' ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </button>
              {openAccordion === 'shipping' && (
                <div className="accordion-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Truck size={15} style={{ color: 'var(--beige)' }} />
                    <span>Complimentary express shipping on orders above ₹499 (₹49 flat below).</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <RefreshCw size={15} style={{ color: 'var(--beige)' }} />
                    <span>7-day effortless exchanges &amp; order cancellation while status is &ldquo;Placed&rdquo;.</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <ShieldCheck size={15} style={{ color: 'var(--beige)' }} />
                    <span>Cash / Pay on Delivery supported with live order milestone tracking.</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Related Products */}
      {related.length > 0 && (
        <section style={{ marginTop: 80 }}>
          <div className="editorial-header">
            <div>
              <span className="editorial-eyebrow">Companion Pieces</span>
              <h2 className="editorial-h1">Also In {p.category}</h2>
            </div>
            <Link to={`/collection?category=${encodeURIComponent(p.category)}`} className="btn-luxury-outline">
              Explore {p.category} →
            </Link>
          </div>
          <div className="archive-product-grid">
            {related.map(r => (
              <ProductCard key={r._id} p={r} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
