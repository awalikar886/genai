import { useRef, useState, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ArrowUpRight, RotateCw, Sparkles } from 'lucide-react';
import { inr, getProductDiscount } from '../api.js';
import { archiveAudio } from '../utils/audio.js';
import Product360Viewer from './Product360Viewer.jsx';

export default function Showroom360({ products = [], mediaSummary = {}, loading }) {
  const railRef = useRef(null);
  const nav = useNavigate();

  const [activeIndex, setActiveIndex] = useState(0);
  const [hasDragged, setHasDragged] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [live360Product, setLive360Product] = useState(null);

  const dragRef = useRef({
    down: false,
    startX: 0,
    scrollLeft: 0,
    moved: 0,
    lastX: 0,
    velocity: 0,
  });
  const rafRef = useRef(0);

  const displayProducts = products.slice(0, 16);

  const syncActiveFromScroll = useCallback(() => {
    const el = railRef.current;
    if (!el || !displayProducts.length) return;
    const center = el.scrollLeft + el.clientWidth / 2;
    const children = Array.from(el.children);
    let bestIdx = 0;
    let bestDist = Infinity;
    children.forEach((child, idx) => {
      const childCenter = child.offsetLeft + child.offsetWidth / 2;
      const d = Math.abs(center - childCenter);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = idx;
      }
    });
    setActiveIndex(prev => (prev === bestIdx ? prev : bestIdx));
  }, [displayProducts.length]);

  const scrollToIndex = useCallback(
    idx => {
      const el = railRef.current;
      if (!el || !displayProducts.length) return;
      const clamped = Math.max(0, Math.min(displayProducts.length - 1, idx));
      const targetChild = el.children[clamped];
      if (targetChild) {
        const left = targetChild.offsetLeft - el.clientWidth / 2 + targetChild.offsetWidth / 2;
        el.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
      }
      setActiveIndex(clamped);
      archiveAudio.playTone(440 + clamped * 20, 0.07, 0.02);
    },
    [displayProducts.length]
  );

  useEffect(() => {
    const el = railRef.current;
    if (!el) return;
    const onScroll = () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(syncActiveFromScroll);
    };
    syncActiveFromScroll();
    el.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      el.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [syncActiveFromScroll]);

  useEffect(() => {
    if (!live360Product) return undefined;
    const onKey = e => {
      if (e.key === 'Escape') setLive360Product(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [live360Product]);

  useEffect(() => {
    if (!isDragging) return undefined;

    const onWindowMouseMove = e => {
      const el = railRef.current;
      if (!dragRef.current.down || !el) return;
      e.preventDefault();
      const x = e.pageX - el.offsetLeft;
      const dx = x - dragRef.current.lastX;
      dragRef.current.velocity = dx;
      dragRef.current.lastX = x;
      const walk = (x - dragRef.current.startX) * 1.15;
      dragRef.current.moved += Math.abs(dx);
      if (dragRef.current.moved > 8) setHasDragged(true);
      el.scrollLeft = dragRef.current.scrollLeft - walk;
    };

    const onWindowMouseUp = () => {
      const el = railRef.current;
      const v = dragRef.current.velocity;
      const moved = dragRef.current.moved;
      dragRef.current.down = false;
      dragRef.current.velocity = 0;
      setIsDragging(false);

      if (el && moved > 8 && Math.abs(v) > 1.5) {
        el.scrollBy({ left: -v * 10, behavior: 'smooth' });
      }
    };

    window.addEventListener('mousemove', onWindowMouseMove);
    window.addEventListener('mouseup', onWindowMouseUp);
    return () => {
      window.removeEventListener('mousemove', onWindowMouseMove);
      window.removeEventListener('mouseup', onWindowMouseUp);
    };
  }, [isDragging]);

  const onMouseDown = e => {
    if (e.button !== 0) return;
    const el = railRef.current;
    if (!el) return;
    const x = e.pageX - el.offsetLeft;
    dragRef.current.down = true;
    dragRef.current.startX = x;
    dragRef.current.lastX = x;
    dragRef.current.scrollLeft = el.scrollLeft;
    dragRef.current.moved = 0;
    dragRef.current.velocity = 0;
    setIsDragging(true);
  };

  const openProduct = product => {
    if (!product?._id) return;
    archiveAudio.playTone(620, 0.1, 0.03);
    nav(`/product/${product._id}`);
  };

  const featuredProduct = displayProducts[activeIndex];
  const featured360 = featuredProduct ? mediaSummary[featuredProduct._id] : null;
  const discountMeta = featuredProduct ? getProductDiscount(featuredProduct) : { mrp: 0, discountPercent: 0 };

  return (
    <section className="showroom-hero" aria-label="THE HOX Product Showroom">
      {/* Architectural Warm Concrete & Spotlight Wall Branding */}
      <div className="showroom-wall-branding">
        <div className="showroom-wall-eyebrow">SEASON 01 · CONTEMPORARY APPAREL STUDIO</div>
        <h1 className="showroom-wall-title">THE HOX</h1>
        <div className="showroom-wall-sub">Trending Editorial Outerwear, Streetwear &amp; Studio Inspection</div>
      </div>

      {/* Horizontal Boutique Product Rail (Clear Spacing Below Title) */}
      <div className="fallback-rail-stage">
        <div
          ref={railRef}
          className={`fallback-rail-bar ${isDragging ? 'dragging' : ''}`}
          tabIndex={0}
          aria-label="Product showcase rail"
          style={{
            cursor: isDragging ? 'grabbing' : 'grab',
            scrollbarWidth: 'none',
          }}
          onMouseDown={onMouseDown}
          onTouchStart={() => setHasDragged(true)}
          onKeyDown={e => {
            if (e.key === 'ArrowLeft') {
              e.preventDefault();
              scrollToIndex(activeIndex - 1);
            } else if (e.key === 'ArrowRight') {
              e.preventDefault();
              scrollToIndex(activeIndex + 1);
            }
          }}
        >
          {displayProducts.map((p, idx) => {
            const has360 = Boolean(mediaSummary[p._id]?.frames?.length);
            const isCenter = idx === activeIndex;
            return (
              <div
                key={p._id}
                className={`fallback-garment-card ${isCenter ? 'is-center' : ''}`}
                style={{
                  borderColor: isCenter ? 'var(--beige)' : 'var(--border-subtle)',
                  boxShadow: isCenter ? 'var(--shadow-editorial)' : 'none',
                  position: 'relative',
                }}
              >
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    if (dragRef.current.moved < 10) openProduct(p);
                  }}
                  onKeyDown={e => {
                    if (e.key === 'Enter') openProduct(p);
                  }}
                  style={{ cursor: 'pointer', position: 'relative' }}
                >
                  <img
                    src={p.image}
                    alt={p.name}
                    draggable={false}
                  />
                  {has360 && (
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        setLive360Product({ product: p, media: mediaSummary[p._id] });
                      }}
                      style={{
                        position: 'absolute',
                        top: 10,
                        right: 10,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        padding: '5px 10px',
                        borderRadius: 9999,
                        background: 'var(--bg-badge-overlay)',
                        border: '1px solid var(--beige)',
                        color: 'var(--cream)',
                        fontFamily: 'var(--font-mono)',
                        fontSize: 10,
                        fontWeight: 600,
                      }}
                      title="Open Interactive View"
                    >
                      <RotateCw size={11} /> Spin
                    </button>
                  )}
                </div>

                <div
                  style={{ padding: 14, cursor: 'pointer' }}
                  onClick={() => {
                    if (dragRef.current.moved < 10) openProduct(p);
                  }}
                >
                  <div className="archive-card-cat">{p.category}</div>
                  <div
                    style={{
                      fontSize: 13,
                      fontWeight: 600,
                      color: 'var(--cream)',
                      margin: '4px 0 6px',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {p.name}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 13 }}>{inr(p.price)}</span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--beige)' }}>
                      {has360 ? 'SPIN VIEW →' : 'VIEW →'}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Active Product Spotlight HUD */}
      {featuredProduct && (
        <div className="showroom-active-card">
          <img
            src={featuredProduct.image}
            alt={featuredProduct.name}
            className="showroom-active-thumb"
          />
          <div className="showroom-active-meta">
            <div className="showroom-active-cat">
              {featuredProduct.category} · {activeIndex + 1}/{displayProducts.length}
              {featured360 ? ' · STUDIO READY' : ''}
            </div>
            <div className="showroom-active-name">{featuredProduct.name}</div>
            <div className="showroom-active-price">
              <span>{inr(featuredProduct.price)}</span>
              {discountMeta.mrp > featuredProduct.price && (
                <span className="showroom-active-mrp">{inr(discountMeta.mrp)}</span>
              )}
            </div>
          </div>
          {featured360 ? (
            <button
              type="button"
              className="showroom-inspect-cta"
              onClick={() => setLive360Product({ product: featuredProduct, media: featured360 })}
            >
              <RotateCw size={13} />
              <span>Inspect</span>
            </button>
          ) : (
            <button
              type="button"
              className="showroom-inspect-cta"
              onClick={() => openProduct(featuredProduct)}
            >
              <span>View</span>
              <ArrowUpRight size={13} />
            </button>
          )}
        </div>
      )}

      {loading && !displayProducts.length && (
        <div className="showroom-active-card">
          <Sparkles size={18} style={{ color: 'var(--beige)' }} />
          <div style={{ fontSize: 13, color: 'var(--beige)' }}>Loading product catalog...</div>
        </div>
      )}

      {/* Rail Stepper Controls */}
      {displayProducts.length > 1 && (
        <div className="showroom-rail-controls">
          <button
            type="button"
            className="rail-nav-btn"
            onClick={() => scrollToIndex(activeIndex - 1)}
            disabled={activeIndex <= 0}
            aria-label="Previous product"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            className="rail-nav-btn"
            onClick={() => scrollToIndex(activeIndex + 1)}
            disabled={activeIndex >= displayProducts.length - 1}
            aria-label="Next product"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      )}

      {/* Scroll Down Cue */}
      <a href="#archive-catalog" className="scroll-archive-cue">
        Scroll For Full Catalog ↓
      </a>

      {/* Discovery Instruction */}
      <div className="discovery-instruction" style={{ opacity: hasDragged ? 0.55 : 1 }}>
        <span>←</span>
        <span>SWIPE THE RAIL TO EXPLORE</span>
        <span>→</span>
      </div>

      {/* Bottom Promotional Ticker */}
      <div className="promo-ticker-bar" aria-label="Promotional Offer">
        <div className="promo-ticker-track">
          {[0, 1].map(loop => (
            <div key={loop} style={{ display: 'flex' }}>
              {Array.from({ length: 8 }).map((_, idx) => (
                <span key={idx} className="promo-ticker-item">
                  <span>SALE 20%</span>
                  <span>•</span>
                  <span>CODE WELCOME10</span>
                  <span>•</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Quick 360° Modal Directly From Showroom */}
      {live360Product && (
        <div
          className="checkout-modal-backdrop"
          onClick={e => {
            if (e.target === e.currentTarget) setLive360Product(null);
          }}
        >
          <div className="checkout-modal-card" style={{ width: 'min(760px, 100%)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div>
                <span className="editorial-eyebrow">Interactive Studio View</span>
                <h2 style={{ fontFamily: 'var(--font-editorial)', fontSize: 28, margin: 0 }}>
                  {live360Product.product.name}
                </h2>
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  type="button"
                  className="btn-luxury-primary"
                  onClick={() => openProduct(live360Product.product)}
                >
                  Open Product Page
                </button>
                <button
                  type="button"
                  className="glass-pill-btn"
                  onClick={() => setLive360Product(null)}
                >
                  Close
                </button>
              </div>
            </div>
            <Product360Viewer
              frames={live360Product.media.frames}
              direction={live360Product.media.direction}
              productName={live360Product.product.name}
              fallbackImage={live360Product.product.image}
            />
          </div>
        </div>
      )}
    </section>
  );
}
