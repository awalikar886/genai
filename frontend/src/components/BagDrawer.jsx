import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { X, Minus, Plus, Trash2, ArrowRight, ShoppingBag, Tag } from 'lucide-react';
import { useStore, ARCHIVE_SIZES } from '../store.jsx';
import { inr, getProductDiscount } from '../api.js';

export default function BagDrawer() {
  const { cart, setQty, updateCartVariant, bagOpen, setBagOpen } = useStore();
  const [coupon, setCoupon] = useState('');
  const [couponApplied, setCouponApplied] = useState(false);
  const [couponErr, setCouponErr] = useState('');
  const nav = useNavigate();

  useEffect(() => {
    if (!bagOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = e => {
      if (e.key === 'Escape') setBagOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [bagOpen, setBagOpen]);

  if (!bagOpen) return null;

  const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const shipping = subtotal === 0 || subtotal > 499 ? 0 : 49;
  const discount = couponApplied ? Math.min(200, Math.round(subtotal * 0.1)) : 0;
  const total = Math.max(0, subtotal + shipping - discount);

  const handleApplyCoupon = e => {
    e.preventDefault();
    const code = coupon.trim().toUpperCase();
    if (code === 'WELCOME10' || code === 'SLIKK200' || code === 'ARCHIVE20') {
      setCouponApplied(true);
      setCouponErr('');
    } else {
      setCouponApplied(false);
      setCouponErr('Invalid code. Use WELCOME10 or SLIKK200');
    }
  };

  return (
    <div
      className="bag-backdrop"
      onClick={e => {
        if (e.target === e.currentTarget) setBagOpen(false);
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag"
    >
      <aside className="bag-drawer">
        {/* Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingBottom: 18,
            borderBottom: '1px solid var(--border-subtle)',
          }}
        >
          <div>
            <span className="editorial-eyebrow" style={{ marginBottom: 2 }}>
              Atelier Selection
            </span>
            <h2 style={{ fontFamily: 'var(--font-editorial)', fontSize: 28, margin: 0, fontWeight: 500 }}>
              Shopping Bag ({cart.reduce((s, i) => s + i.qty, 0)})
            </h2>
          </div>
          <button
            type="button"
            className="glass-pill-btn glass-icon-btn"
            onClick={() => setBagOpen(false)}
            aria-label="Close Bag"
          >
            <X size={16} />
          </button>
        </div>

        {/* Cart Items */}
        {cart.length === 0 ? (
          <div
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              gap: 14,
            }}
          >
            <ShoppingBag size={42} strokeWidth={1.25} style={{ color: 'var(--beige)', opacity: 0.6 }} />
            <h3 style={{ fontFamily: 'var(--font-editorial)', fontSize: 24, margin: 0 }}>
              Your Bag is Empty
            </h3>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', maxWidth: 260, margin: 0 }}>
              Swipe the 3D showroom rail or explore the archive collection to add pieces.
            </p>
            <button
              type="button"
              className="btn-luxury-primary"
              onClick={() => {
                setBagOpen(false);
                nav('/collection');
              }}
            >
              Explore Archive
            </button>
          </div>
        ) : (
          <>
            <div className="bag-items-scroll">
              {cart.map(item => {
                const { mrp } = getProductDiscount(item);
                return (
                  <div key={item.cartKey || item._id} className="bag-item-row">
                    <Link
                      to={`/product/${item._id}`}
                      onClick={() => setBagOpen(false)}
                    >
                      <img src={item.image} alt={item.name} className="bag-item-thumb" />
                    </Link>

                    <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <Link
                          to={`/product/${item._id}`}
                          onClick={() => setBagOpen(false)}
                          style={{
                            fontSize: 14,
                            fontWeight: 600,
                            color: 'var(--cream)',
                            lineHeight: 1.3,
                          }}
                        >
                          {item.name}
                        </Link>
                        <button
                          type="button"
                          onClick={() => setQty(item.cartKey || item._id, 0)}
                          aria-label={`Remove ${item.name}`}
                          style={{ color: 'var(--text-muted)', padding: 4 }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <select
                          aria-label="Size"
                          value={item.size || 'M'}
                          onChange={e => updateCartVariant(item.cartKey, { size: e.target.value })}
                          style={{
                            width: 'auto',
                            padding: '3px 8px',
                            fontSize: 11,
                            fontFamily: 'var(--font-mono)',
                            borderRadius: 6,
                          }}
                        >
                          {ARCHIVE_SIZES.map(sz => (
                            <option key={sz} value={sz}>
                              Size {sz}
                            </option>
                          ))}
                        </select>
                        {(item.variants?.length || 0) > 1 && (
                          <select
                            aria-label="Color"
                            value={item.color || item.variants[0].name || item.variants[0].variantId}
                            onChange={e => updateCartVariant(item.cartKey, { color: e.target.value })}
                            style={{
                              width: 'auto',
                              padding: '3px 8px',
                              fontSize: 11,
                              fontFamily: 'var(--font-mono)',
                              borderRadius: 6,
                            }}
                          >
                            {item.variants.map(c => {
                              const colorName = c.name || c.variantId;
                              return (
                                <option key={colorName} value={colorName}>
                                  {colorName}
                                </option>
                              );
                            })}
                          </select>
                        )}
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          marginTop: 'auto',
                          paddingTop: 4,
                        }}
                      >
                        <div className="qty-stepper" style={{ height: 32, gap: 8 }}>
                          <button
                            type="button"
                            onClick={() => setQty(item.cartKey || item._id, item.qty - 1)}
                            aria-label="Decrease quantity"
                          >
                            <Minus size={12} />
                          </button>
                          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{item.qty}</span>
                          <button
                            type="button"
                            onClick={() => setQty(item.cartKey || item._id, item.qty + 1)}
                            aria-label="Increase quantity"
                          >
                            <Plus size={12} />
                          </button>
                        </div>

                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 14, fontWeight: 600 }}>
                            {inr(item.price * item.qty)}
                          </div>
                          {mrp > item.price && (
                            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--text-muted)', textDecoration: 'line-through' }}>
                              {inr(mrp * item.qty)}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Coupon + Summary Footer */}
            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 16 }}>
              <form onSubmit={handleApplyCoupon} style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
                <div style={{ position: 'relative', flex: 1 }}>
                  <Tag
                    size={13}
                    style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
                  />
                  <input
                    value={coupon}
                    onChange={e => setCoupon(e.target.value)}
                    placeholder="Promo code (WELCOME10)"
                    style={{ paddingLeft: 34, fontSize: 12, textTransform: 'uppercase' }}
                  />
                </div>
                <button type="submit" className="btn-luxury-outline" style={{ padding: '0 16px', borderRadius: 8 }}>
                  Apply
                </button>
              </form>
              {couponApplied && (
                <div style={{ fontSize: 12, color: 'var(--success)', marginBottom: 8 }}>
                  Promo applied — {inr(discount)} saved
                </div>
              )}
              {couponErr && (
                <div style={{ fontSize: 12, color: 'var(--danger-text)', marginBottom: 8 }}>{couponErr}</div>
              )}

              <div className="summary-row">
                <span>Subtotal</span>
                <span style={{ fontFamily: 'var(--font-mono)' }}>{inr(subtotal)}</span>
              </div>
              <div className="summary-row">
                <span>Shipping</span>
                <span style={{ fontFamily: 'var(--font-mono)' }}>
                  {shipping === 0 ? 'Complimentary' : inr(shipping)}
                </span>
              </div>
              {discount > 0 && (
                <div className="summary-row" style={{ color: 'var(--success)' }}>
                  <span>Discount</span>
                  <span style={{ fontFamily: 'var(--font-mono)' }}>−{inr(discount)}</span>
                </div>
              )}
              <div className="summary-row total">
                <span>Total</span>
                <span style={{ fontFamily: 'var(--font-mono)' }}>{inr(total)}</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 16 }}>
                <button
                  type="button"
                  className="btn-luxury-primary"
                  style={{ width: '100%' }}
                  onClick={() => {
                    setBagOpen(false);
                    nav('/checkout');
                  }}
                >
                  Proceed to Checkout <ArrowRight size={15} />
                </button>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button
                    type="button"
                    className="btn-luxury-outline"
                    style={{ flex: 1, padding: '10px 12px' }}
                    onClick={() => {
                      setBagOpen(false);
                      nav('/cart');
                    }}
                  >
                    Full Bag
                  </button>
                  <button
                    type="button"
                    className="btn-luxury-outline"
                    style={{ flex: 1, padding: '10px 12px' }}
                    onClick={() => setBagOpen(false)}
                  >
                    Continue
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
