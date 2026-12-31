import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Minus, Plus, Trash2, ShoppingBag, ArrowRight, Tag } from 'lucide-react';
import { inr, getProductDiscount } from '../api.js';
import { useStore, ARCHIVE_SIZES } from '../store.jsx';

export default function Cart() {
  const { cart, setQty, updateCartVariant } = useStore();
  const nav = useNavigate();

  const [couponCode, setCouponCode] = useState('');
  const [couponApplied, setCouponApplied] = useState(false);
  const [err, setErr] = useState('');

  const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const deliveryCharge = subtotal === 0 || subtotal > 499 ? 0 : 49;
  const discountAmount = couponApplied ? Math.min(200, Math.round(subtotal * 0.1)) : 0;
  const finalTotal = Math.max(0, subtotal + deliveryCharge - discountAmount);

  const handleApplyCoupon = e => {
    e.preventDefault();
    const code = couponCode.trim().toUpperCase();
    if (code === 'WELCOME10' || code === 'SLIKK200' || code === 'ARCHIVE20') {
      setCouponApplied(true);
      setErr('');
    } else {
      setCouponApplied(false);
      setErr('Invalid promo code. Try WELCOME10 or SLIKK200.');
    }
  };

  if (!cart.length) {
    return (
      <div className="page-shell" style={{ textAlign: 'center', paddingTop: 140 }}>
        <ShoppingBag size={52} strokeWidth={1.2} style={{ color: 'var(--beige)', marginBottom: 16 }} />
        <h1 style={{ fontFamily: 'var(--font-editorial)', fontSize: 40, margin: '0 0 10px' }}>
          Your Shopping Bag is Empty
        </h1>
        <p style={{ color: 'var(--text-muted)', maxWidth: 420, margin: '0 auto 28px', fontSize: 14 }}>
          Explore THE ARCHIVE 3D showroom rail or browse our curated collection to select pieces.
        </p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
          <Link to="/" className="btn-luxury-primary">
            Return to 3D Showroom
          </Link>
          <Link to="/collection" className="btn-luxury-outline">
            Browse Collections
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page-shell">
      <div className="editorial-header">
        <div>
          <span className="editorial-eyebrow">Atelier Selection</span>
          <h1 className="editorial-h1">
            Shopping Bag ({cart.reduce((s, i) => s + i.qty, 0)})
          </h1>
        </div>
        <Link to="/collection" className="btn-luxury-outline">
          Continue Shopping
        </Link>
      </div>

      <div className="checkout-grid">
        {/* Left: Bag Line Items */}
        <div className="checkout-panel" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {cart.map(item => {
            const { mrp, discountPercent } = getProductDiscount(item);
            return (
              <div
                key={item.cartKey || item._id}
                style={{
                  display: 'flex',
                  gap: 18,
                  paddingBottom: 20,
                  borderBottom: '1px solid var(--border-subtle)',
                  flexWrap: 'wrap',
                }}
              >
                <Link to={`/product/${item._id}`}>
                  <img
                    src={item.image}
                    alt={item.name}
                    style={{
                      width: 100,
                      height: 124,
                      objectFit: 'cover',
                      borderRadius: 10,
                      border: '1px solid var(--border-subtle)',
                    }}
                  />
                </Link>

                <div style={{ flex: 1, minWidth: 200, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                    <div>
                      <div className="archive-card-cat">{item.category}</div>
                      <Link to={`/product/${item._id}`} style={{ fontSize: 16, fontWeight: 600, color: 'var(--cream)' }}>
                        {item.name}
                      </Link>
                    </div>
                    <button
                      type="button"
                      onClick={() => setQty(item.cartKey || item._id, 0)}
                      aria-label={`Remove ${item.name}`}
                      style={{ color: 'var(--text-muted)', padding: 6 }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>

                  {/* Variant selectors */}
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <select
                      aria-label="Select size"
                      value={item.size || 'M'}
                      onChange={e => updateCartVariant(item.cartKey, { size: e.target.value })}
                      style={{ width: 'auto', padding: '6px 12px', fontSize: 12 }}
                    >
                      {ARCHIVE_SIZES.map(sz => (
                        <option key={sz} value={sz}>
                          Size: {sz}
                        </option>
                      ))}
                    </select>

                    {(item.variants?.length || 0) > 1 && (
                      <select
                        aria-label="Select color"
                        value={item.color || item.variants[0].name || item.variants[0].variantId}
                        onChange={e => updateCartVariant(item.cartKey, { color: e.target.value })}
                        style={{ width: 'auto', padding: '6px 12px', fontSize: 12 }}
                      >
                        {item.variants.map(c => {
                          const colorName = c.name || c.variantId;
                          return (
                            <option key={colorName} value={colorName}>
                              Color: {colorName}
                            </option>
                          );
                        })}
                      </select>
                    )}
                  </div>

                  {/* Price & Quantity */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto', flexWrap: 'wrap', gap: 12 }}>
                    <div className="qty-stepper" style={{ height: 38 }}>
                      <button
                        type="button"
                        onClick={() => setQty(item.cartKey || item._id, item.qty - 1)}
                        aria-label="Decrease quantity"
                      >
                        <Minus size={13} />
                      </button>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 13 }}>{item.qty}</span>
                      <button
                        type="button"
                        onClick={() => setQty(item.cartKey || item._id, item.qty + 1)}
                        aria-label="Increase quantity"
                      >
                        <Plus size={13} />
                      </button>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: 16, fontWeight: 600 }}>
                        {inr(item.price * item.qty)}
                      </div>
                      {mrp > item.price && (
                        <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)' }}>
                          <span style={{ textDecoration: 'line-through' }}>{inr(mrp * item.qty)}</span> · {discountPercent}% OFF
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Right: Promo & Summary */}
        <div className="checkout-panel" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <span className="editorial-eyebrow" style={{ marginBottom: 0 }}>
            Order Valuation
          </span>

          <form onSubmit={handleApplyCoupon} style={{ display: 'flex', gap: 8 }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <Tag
                size={14}
                style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
              />
              <input
                value={couponCode}
                onChange={e => setCouponCode(e.target.value)}
                placeholder="WELCOME10 or SLIKK200"
                style={{ paddingLeft: 36, textTransform: 'uppercase', fontSize: 12 }}
              />
            </div>
            <button type="submit" className="btn-luxury-outline" style={{ padding: '0 18px', borderRadius: 8 }}>
              Apply
            </button>
          </form>

          {couponApplied && (
            <div style={{ fontSize: 12, color: 'var(--success)' }}>
              ✓ Promo voucher applied — {inr(discountAmount)} deducted
            </div>
          )}
          {err && <div style={{ fontSize: 12, color: 'var(--danger-text)' }}>{err}</div>}

          <div>
            <div className="summary-row">
              <span>Subtotal</span>
              <span style={{ fontFamily: 'var(--font-mono)' }}>{inr(subtotal)}</span>
            </div>
            <div className="summary-row">
              <span>Shipping</span>
              <span style={{ fontFamily: 'var(--font-mono)' }}>
                {deliveryCharge === 0 ? 'Complimentary' : inr(deliveryCharge)}
              </span>
            </div>
            {discountAmount > 0 && (
              <div className="summary-row" style={{ color: 'var(--success)' }}>
                <span>Voucher Discount</span>
                <span style={{ fontFamily: 'var(--font-mono)' }}>−{inr(discountAmount)}</span>
              </div>
            )}
            <div className="summary-row total">
              <span>Total</span>
              <span style={{ fontFamily: 'var(--font-mono)' }}>{inr(finalTotal)}</span>
            </div>
          </div>

          <button
            type="button"
            className="btn-luxury-primary"
            style={{ width: '100%' }}
            onClick={() => nav('/checkout', { state: { couponApplied } })}
          >
            Proceed to Checkout <ArrowRight size={15} />
          </button>

          <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: 0, lineHeight: 1.5 }}>
            Complimentary dispatch on orders above ₹499. Cash / Pay on Delivery supported with live tracking.
          </p>
        </div>
      </div>
    </div>
  );
}
