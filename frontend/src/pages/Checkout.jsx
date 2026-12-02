import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle2, Lock, Tag, ArrowLeft, Loader2 } from 'lucide-react';
import { api, inr } from '../api.js';
import { useStore } from '../store.jsx';

export default function Checkout() {
  const { cart, clear, user, token, showToast } = useStore();
  const nav = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({
    fullName: user?.name || '',
    email: user?.email || '',
    phone: '',
    street: '',
    city: '',
    state: '',
    pincode: '',
    paymentMethod: 'Cash on Delivery (COD)',
  });

  const [couponCode, setCouponCode] = useState('');
  const [couponApplied, setCouponApplied] = useState(Boolean(location.state?.couponApplied));
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverErr, setServerErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState(null);

  const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const shipping = subtotal === 0 || subtotal > 499 ? 0 : 49;
  const discount = couponApplied ? Math.min(200, Math.round(subtotal * 0.1)) : 0;
  const total = Math.max(0, subtotal + shipping - discount);

  const handleField = k => e => {
    setForm(f => ({ ...f, [k]: e.target.value }));
    if (fieldErrors[k]) {
      setFieldErrors(prev => ({ ...prev, [k]: '' }));
    }
  };

  const applyCoupon = e => {
    e.preventDefault();
    const code = couponCode.trim().toUpperCase();
    if (code === 'WELCOME10' || code === 'SLIKK200' || code === 'ARCHIVE20') {
      setCouponApplied(true);
      setServerErr('');
    } else {
      setCouponApplied(false);
      setServerErr('Invalid promo code. Use WELCOME10 or SLIKK200.');
    }
  };

  const validate = () => {
    const errs = {};
    if (form.fullName.trim().length < 2) errs.fullName = 'Full name is required';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errs.email = 'Valid email address is required';
    if (!/^\d{10}$/.test(form.phone.replace(/\D/g, ''))) errs.phone = 'Enter a valid 10-digit phone number';
    if (form.street.trim().length < 5) errs.street = 'Enter complete street / building address';
    if (form.city.trim().length < 2) errs.city = 'City is required';
    if (form.state.trim().length < 2) errs.state = 'State is required';
    if (!/^\d{6}$/.test(form.pincode.trim())) errs.pincode = 'Enter a valid 6-digit PIN code';
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const submitOrder = async e => {
    e.preventDefault();
    if (!user || !token) {
      showToast('Please sign in to complete your order', 'info');
      nav('/login', { state: { from: '/checkout' } });
      return;
    }
    if (!validate()) return;

    setBusy(true);
    setServerErr('');

    const formattedAddress = `${form.fullName.trim()} | ${form.phone.trim()} | ${form.email.trim()} — ${form.street.trim()}, ${form.city.trim()}, ${form.state.trim()} - ${form.pincode.trim()} [${form.paymentMethod}]`;

    try {
      const order = await api('/orders', {
        method: 'POST',
        token,
        body: {
          address: formattedAddress,
          items: cart.map(i => ({ product: i._id, qty: i.qty })),
        },
      });
      clear();
      setConfirmedOrder(order);
      showToast('Order placed successfully', 'success');
    } catch (err) {
      setServerErr(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (confirmedOrder) {
    return (
      <div className="page-shell">
        <div className="glass-card" style={{ maxWidth: 640, margin: '40px auto', textAlign: 'center', padding: 40 }}>
          <CheckCircle2 size={54} style={{ color: 'var(--success)', marginBottom: 16 }} />
          <span className="editorial-eyebrow">Order Confirmed</span>
          <h1 style={{ fontFamily: 'var(--font-editorial)', fontSize: 38, margin: '4px 0 12px' }}>
            Thank You, {form.fullName.split(' ')[0]}
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.6 }}>
            Order <strong style={{ fontFamily: 'var(--font-mono)' }}>#{String(confirmedOrder._id).slice(-6).toUpperCase()}</strong> has been recorded with status <strong>{confirmedOrder.status}</strong>.
          </p>
          <div
            style={{
              margin: '24px 0',
              padding: 18,
              borderRadius: 12,
              background: 'var(--bg-subtle-surface)',
              border: '1px solid var(--border-subtle)',
              textAlign: 'left',
              fontSize: 13,
              color: 'var(--beige)',
            }}
          >
            <div><strong>Delivering to:</strong> {confirmedOrder.address}</div>
            <div style={{ marginTop: 8 }}><strong>Order Total:</strong> {inr(confirmedOrder.total)}</div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
            <Link to="/orders" className="btn-luxury-primary">
              Track Order Status
            </Link>
            <Link to="/" className="btn-luxury-outline">
              Return to Showroom
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!cart.length) {
    return (
      <div className="page-shell" style={{ textAlign: 'center', paddingTop: 140 }}>
        <h1 style={{ fontFamily: 'var(--font-editorial)', fontSize: 36 }}>Nothing in Your Bag</h1>
        <p style={{ color: 'var(--text-muted)', marginBottom: 24 }}>
          Add pieces from THE ARCHIVE before proceeding to checkout.
        </p>
        <Link to="/" className="btn-luxury-primary">
          Explore Showroom
        </Link>
      </div>
    );
  }

  return (
    <div className="page-shell">
      <div className="editorial-header">
        <div>
          <Link
            to="/cart"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontFamily: 'var(--font-mono)',
              fontSize: 11,
              color: 'var(--beige)',
              marginBottom: 10,
            }}
          >
            <ArrowLeft size={13} /> Return to Bag
          </Link>
          <h1 className="editorial-h1">Atelier Checkout</h1>
        </div>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--beige)' }}>
          <Lock size={13} /> SECURE ORDER DISPATCH
        </div>
      </div>

      {!user && (
        <div
          style={{
            marginBottom: 24,
            padding: '14px 18px',
            borderRadius: 12,
            background: 'rgba(120, 84, 59, 0.2)',
            border: '1px solid var(--border-strong)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <span style={{ fontSize: 13 }}>Sign in to link this order with your client account and live order tracking.</span>
          <Link to="/login" className="btn-luxury-primary" style={{ padding: '9px 18px' }}>
            Sign In to Order
          </Link>
        </div>
      )}

      <div className="checkout-grid">
        {/* LEFT COLUMN: Customer & Shipping Form */}
        <form className="checkout-panel" onSubmit={submitOrder} noValidate>
          <span className="editorial-eyebrow">01 · Client &amp; Shipping Details</span>

          <div className="checkout-form-grid">
            <div className="field-group full">
              <label className="field-label" htmlFor="chk-name">Full Name</label>
              <input
                id="chk-name"
                value={form.fullName}
                onChange={handleField('fullName')}
                placeholder="Aarav Mehta"
              />
              {fieldErrors.fullName && <span className="field-error">{fieldErrors.fullName}</span>}
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="chk-email">Email Address</label>
              <input
                id="chk-email"
                type="email"
                value={form.email}
                onChange={handleField('email')}
                placeholder="client@domain.com"
              />
              {fieldErrors.email && <span className="field-error">{fieldErrors.email}</span>}
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="chk-phone">Phone Number</label>
              <input
                id="chk-phone"
                type="tel"
                value={form.phone}
                onChange={handleField('phone')}
                placeholder="10-digit mobile number"
              />
              {fieldErrors.phone && <span className="field-error">{fieldErrors.phone}</span>}
            </div>

            <div className="field-group full">
              <label className="field-label" htmlFor="chk-street">Shipping Address</label>
              <textarea
                id="chk-street"
                rows={2}
                value={form.street}
                onChange={handleField('street')}
                placeholder="Apartment, street, landmark"
              />
              {fieldErrors.street && <span className="field-error">{fieldErrors.street}</span>}
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="chk-city">City</label>
              <input
                id="chk-city"
                value={form.city}
                onChange={handleField('city')}
                placeholder="Bengaluru"
              />
              {fieldErrors.city && <span className="field-error">{fieldErrors.city}</span>}
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="chk-state">State</label>
              <input
                id="chk-state"
                value={form.state}
                onChange={handleField('state')}
                placeholder="Karnataka"
              />
              {fieldErrors.state && <span className="field-error">{fieldErrors.state}</span>}
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="chk-pin">PIN Code</label>
              <input
                id="chk-pin"
                value={form.pincode}
                onChange={handleField('pincode')}
                placeholder="560001"
                maxLength={6}
              />
              {fieldErrors.pincode && <span className="field-error">{fieldErrors.pincode}</span>}
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="chk-pay">Payment Method</label>
              <select id="chk-pay" value={form.paymentMethod} onChange={handleField('paymentMethod')}>
                <option value="Cash on Delivery (COD)">Cash on Delivery (COD)</option>
                <option value="Pay / UPI on Delivery">Pay / UPI on Delivery</option>
              </select>
            </div>
          </div>

          {serverErr && (
            <div
              style={{
                marginTop: 18,
                padding: '12px 14px',
                borderRadius: 8,
                background: 'rgba(224, 82, 82, 0.14)',
                border: '1px solid rgba(224, 82, 82, 0.45)',
                color: 'var(--danger-text)',
                fontSize: 13,
              }}
            >
              {serverErr}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="btn-luxury-primary"
            style={{ width: '100%', marginTop: 24 }}
          >
            {busy ? (
              <>
                <Loader2 size={16} className="spin" /> Placing Order...
              </>
            ) : user ? (
              `Place Order · ${inr(total)}`
            ) : (
              'Sign In to Place Order'
            )}
          </button>
        </form>

        {/* RIGHT COLUMN: Order Summary */}
        <div className="checkout-panel" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <span className="editorial-eyebrow">02 · Order Summary</span>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, maxHeight: 340, overflowY: 'auto' }}>
            {cart.map(item => (
              <div
                key={item.cartKey || item._id}
                style={{
                  display: 'flex',
                  gap: 12,
                  alignItems: 'center',
                  paddingBottom: 12,
                  borderBottom: '1px solid var(--border-subtle)',
                }}
              >
                <img
                  src={item.image}
                  alt={item.name}
                  style={{ width: 56, height: 68, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--border-subtle)' }}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--cream)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {item.name}
                  </div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>
                    {item.size || 'M'} · {item.color || 'Obsidian'} · Qty {item.qty}
                  </div>
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 13, fontWeight: 600 }}>
                  {inr(item.price * item.qty)}
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={applyCoupon} style={{ display: 'flex', gap: 8 }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <Tag
                size={14}
                style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
              />
              <input
                value={couponCode}
                onChange={e => setCouponCode(e.target.value)}
                placeholder="WELCOME10"
                style={{ paddingLeft: 34, fontSize: 12, textTransform: 'uppercase' }}
              />
            </div>
            <button type="submit" className="btn-luxury-outline" style={{ padding: '0 16px', borderRadius: 8 }}>
              Apply
            </button>
          </form>

          {couponApplied && (
            <div style={{ fontSize: 12, color: 'var(--success)' }}>
              ✓ Discount active (−{inr(discount)})
            </div>
          )}

          <div>
            <div className="summary-row">
              <span>Subtotal</span>
              <span style={{ fontFamily: 'var(--font-mono)' }}>{inr(subtotal)}</span>
            </div>
            <div className="summary-row">
              <span>Shipping Charges</span>
              <span style={{ fontFamily: 'var(--font-mono)' }}>
                {shipping === 0 ? 'FREE' : inr(shipping)}
              </span>
            </div>
            {discount > 0 && (
              <div className="summary-row" style={{ color: 'var(--success)' }}>
                <span>Promo Discount</span>
                <span style={{ fontFamily: 'var(--font-mono)' }}>−{inr(discount)}</span>
              </div>
            )}
            <div className="summary-row total">
              <span>Final Total</span>
              <span style={{ fontFamily: 'var(--font-mono)' }}>{inr(total)}</span>
            </div>
          </div>

          <p style={{ fontSize: 11, color: 'var(--text-muted)', margin: 0, lineHeight: 1.55 }}>
            Note: Promotional discounts are displayed for order summary calculation; final backend invoice validates item pricing and inventory in real time.
          </p>
        </div>
      </div>
    </div>
  );
}
