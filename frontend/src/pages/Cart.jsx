import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, inr, getProductDiscount } from '../api.js';
import { useStore } from '../store.jsx';

export default function Cart() {
  const { cart, setQty, clear, user, token } = useStore();
  const nav = useNavigate();

  const [address, setAddress] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [couponApplied, setCouponApplied] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const deliveryCharge = subtotal > 499 ? 0 : 49;
  const discountAmount = couponApplied ? Math.min(200, Math.round(subtotal * 0.1)) : 0;
  const finalTotal = Math.max(0, subtotal + deliveryCharge - discountAmount);

  if (!cart.length) {
    return (
      <div style={{ textAlign: 'center', padding: '80px 20px', maxWidth: 460, margin: '0 auto' }}>
        <div style={{ fontSize: 56, marginBottom: 16 }}>🛍️</div>
        <h2 style={{ fontSize: 24, fontWeight: 800, margin: '0 0 8px' }}>Your Shopping Bag is Empty</h2>
        <p className="muted" style={{ marginBottom: 24 }}>
          Explore our trending fits, streetwear, and lifestyle drops with 60-minute doorstep delivery.
        </p>
        <Link to="/" className="hero-btn" style={{ margin: '0 auto' }}>
          Start Shopping &rarr;
        </Link>
      </div>
    );
  }

  const handleApplyCoupon = e => {
    e.preventDefault();
    if (couponCode.trim().toUpperCase() === 'WELCOME10' || couponCode.trim().toUpperCase() === 'SLIKK200') {
      setCouponApplied(true);
      setErr('');
    } else {
      setErr('Invalid coupon code. Try "WELCOME10" or "SLIKK200"');
    }
  };

  const place = async () => {
    if (!user) return nav('/login');
    if (!address || address.trim().length < 5) {
      setErr('Please enter a delivery address (minimum 5 characters)');
      return;
    }
    setBusy(true);
    setErr('');
    try {
      await api('/orders', {
        method: 'POST',
        token,
        body: {
          address: address.trim(),
          items: cart.map(i => ({ product: i._id, qty: i.qty }))
        }
      });
      clear();
      nav('/orders');
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ maxWidth: 1040, margin: '0 auto', paddingBottom: 40 }}>
      {/* Top Offer Banner */}
      <div
        style={{
          background: 'var(--slikk-black-pure)',
          color: '#fff',
          padding: '10px 16px',
          borderRadius: 12,
          fontSize: 12,
          fontWeight: 600,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          margin: '16px 0 20px',
        }}
      >
        <span>⚡ GET ₹200 OFF ON YOUR FIRST 3 ORDERS | FREE EXPRESS DELIVERY ABOVE ₹499</span>
        <span style={{ color: 'var(--slikk-amber)', fontWeight: 700 }}>TRY &amp; BUY</span>
      </div>

      <h1 style={{ fontSize: 24, fontWeight: 800, margin: '0 0 20px' }}>
        Shopping Bag ({cart.reduce((s, i) => s + i.qty, 0)} {cart.length === 1 ? 'item' : 'items'})
      </h1>

      <div className="cart-layout">
        {/* Left Column: Cart Items & Address */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Address Prompt Box */}
          <div className="address-prompt-box">
            <div className="address-prompt-header">
              <span>📍 DELIVER TO YOUR DOORSTEP (60 MINS)</span>
              <span style={{ fontSize: 11, background: 'var(--slikk-maroon)', color: '#fff', padding: '2px 8px', borderRadius: 9999 }}>
                EXPRESS
              </span>
            </div>
            <textarea
              placeholder="Enter full delivery address with pincode and landmark..."
              rows={2}
              value={address}
              onChange={e => setAddress(e.target.value)}
              style={{ background: '#fff', fontSize: 13 }}
              required
            />
          </div>

          {/* Cart Item Cards */}
          <div className="cart-card">
            {cart.map(item => {
              const { mrp, discountPercent } = getProductDiscount(item);
              return (
                <div key={item._id} className="cart-item-row">
                  <div className="cart-thumb-wrap">
                    <img src={item.image} alt={item.name} />
                    <span className="badge-try-buy" style={{ fontSize: 8, padding: '2px 6px' }}>
                      Try &amp; Buy
                    </span>
                  </div>

                  <div className="cart-item-info">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <Link to={`/product/${item._id}`}>
                        <h4 className="cart-item-title">{item.name}</h4>
                      </Link>
                      <button
                        onClick={() => setQty(item._id, 0)}
                        style={{ color: 'var(--slikk-text-muted)', fontSize: 14, padding: '0 4px' }}
                        title="Remove item"
                      >
                        ✕
                      </button>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
                      <span style={{ fontWeight: 700 }}>{inr(item.price)}</span>
                      {mrp > item.price && (
                        <span style={{ textDecoration: 'line-through', color: 'var(--slikk-text-strike)' }}>
                          {inr(mrp)}
                        </span>
                      )}
                      {discountPercent > 0 && (
                        <span style={{ color: 'var(--slikk-green)', fontWeight: 700, fontSize: 11 }}>
                          {discountPercent}% Off
                        </span>
                      )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
                      <div className="cart-qty-stepper">
                        <button onClick={() => setQty(item._id, item.qty - 1)}>−</button>
                        <b style={{ minWidth: 20, textAlign: 'center', fontSize: 13 }}>{item.qty}</b>
                        <button onClick={() => setQty(item._id, item.qty + 1)}>+</button>
                      </div>

                      <span style={{ fontWeight: 800, fontSize: 14 }}>
                        {inr(item.price * item.qty)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Express Delivery Mode Card */}
          <div className="delivery-mode-card">
            <input type="radio" checked readOnly style={{ width: 18, height: 18, accentColor: 'var(--slikk-maroon)', marginTop: 2 }} />
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                <span className="delivery-mode-badge">⚡ 60-MIN EXPRESS</span>
                <b style={{ fontSize: 13 }}>Hyper-local Hub Dispatch</b>
              </div>
              <p style={{ fontSize: 12, color: 'var(--slikk-text-secondary)', margin: 0 }}>
                Our express courier partner will deliver within 60 minutes. Sizing exchange available at doorstep.
              </p>
            </div>
          </div>
        </div>

        {/* Right Column: Coupons & Bill Details */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Coupon Section */}
          <div className="bill-details-card" style={{ padding: 16 }}>
            <span style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Apply Coupon Voucher
            </span>
            <form onSubmit={handleApplyCoupon} style={{ display: 'flex', gap: 6 }}>
              <input
                placeholder="Enter coupon (e.g. WELCOME10)"
                value={couponCode}
                onChange={e => setCouponCode(e.target.value)}
                style={{ textTransform: 'uppercase', fontSize: 12 }}
              />
              <button
                type="submit"
                style={{
                  background: 'var(--slikk-maroon)',
                  color: '#fff',
                  borderRadius: 8,
                  padding: '0 14px',
                  fontWeight: 700,
                  fontSize: 12,
                }}
              >
                Apply
              </button>
            </form>
            {couponApplied && (
              <span style={{ fontSize: 12, color: 'var(--slikk-green)', fontWeight: 600 }}>
                ✓ Coupon WELCOME10 applied! ₹{discountAmount} saved.
              </span>
            )}
          </div>

          {/* Bill Details Breakdown */}
          <div className="bill-details-card">
            <h3 style={{ fontSize: 15, fontWeight: 700, margin: '0 0 4px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Bill Summary
            </h3>

            <div className="bill-row">
              <span>Item Total</span>
              <span>{inr(subtotal)}</span>
            </div>

            <div className="bill-row">
              <span>Delivery Charges</span>
              <span>{deliveryCharge === 0 ? <span style={{ color: 'var(--slikk-green)', fontWeight: 700 }}>FREE</span> : inr(deliveryCharge)}</span>
            </div>

            {couponApplied && (
              <div className="bill-row" style={{ color: 'var(--slikk-green)' }}>
                <span>Coupon Discount</span>
                <span>−{inr(discountAmount)}</span>
              </div>
            )}

            <div className="bill-row total">
              <span>Total Payable</span>
              <span>{inr(finalTotal)}</span>
            </div>

            <span style={{ fontSize: 11, color: 'var(--slikk-text-muted)' }}>
              Inclusive of all government taxes and hub handling fees.
            </span>

            {err && (
              <p style={{ color: '#b91c1c', fontSize: 12, margin: '4px 0', background: '#fee2e2', padding: 8, borderRadius: 6 }}>
                {err}
              </p>
            )}

            <button
              className="btn-checkout"
              disabled={busy}
              onClick={place}
            >
              {user
                ? busy
                  ? 'Placing Order...'
                  : 'Place Order (Cash on Delivery)'
                : 'Login to Place Order'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
