import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Package, Heart, LogOut, Shield, Tag, CreditCard, MapPin, Sliders, Sun, Moon, Volume2, VolumeX } from 'lucide-react';
import { api, inr } from '../api.js';
import { useStore } from '../store.jsx';

const STATUS_MILESTONES = ['Placed', 'Shipped', 'Out for Delivery', 'Delivered'];
const VALID_TABS = ['orders', 'coupons', 'cards', 'addresses', 'settings'];
const COUPONS = [
  { code: 'WELCOME10', desc: '10% off on your order (up to ₹200)' },
  { code: 'SLIKK200', desc: 'Atelier special — 10% off up to ₹200' },
  { code: 'ARCHIVE20', desc: 'Seasonal archive offer — 10% off up to ₹200' },
];

export default function Orders() {
  const { token, user, wishlist, logout, showToast, theme, toggleTheme, soundEnabled, toggleSound } = useStore();
  const nav = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab') || 'orders';
  const activeTab = VALID_TABS.includes(rawTab) ? rawTab : 'orders';

  const [profile, setProfile] = useState(user);
  const [orders, setOrders] = useState(null);
  const [err, setErr] = useState('');
  const [busyCancelId, setBusyCancelId] = useState(null);
  const [addresses, setAddresses] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('hox_saved_addresses')) || [];
    } catch {
      return [];
    }
  });
  const [newAddress, setNewAddress] = useState('');

  const load = () => {
    api('/orders/mine', { token })
      .then(setOrders)
      .catch(e => setErr(e.message));
  };

  useEffect(() => {
    load();
    api('/auth/me', { token })
      .then(setProfile)
      .catch(() => {});
  }, [token]);

  const cancel = async id => {
    if (!window.confirm('Cancel this order and restore items to inventory?')) return;
    setBusyCancelId(id);
    try {
      await api(`/orders/${id}/cancel`, { method: 'PUT', token });
      showToast('Order cancelled', 'info');
      load();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusyCancelId(null);
    }
  };

  return (
    <div className="page-shell">
      <div className="editorial-header">
        <div>
          <span className="editorial-eyebrow">Client Dossier</span>
          <h1 className="editorial-h1">Account &amp; Order History</h1>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {profile?.role === 'admin' && (
            <Link to="/admin" className="btn-luxury-outline">
              <Shield size={14} /> Admin Studio
            </Link>
          )}
          <button
            type="button"
            className="btn-luxury-outline"
            onClick={() => {
              logout();
              nav('/');
            }}
          >
            <LogOut size={14} /> Sign Out
          </button>
        </div>
      </div>

      {/* Client Overview Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: 16,
          marginBottom: 36,
        }}
      >
        <div className="glass-card" style={{ padding: 20 }}>
          <span className="editorial-eyebrow">Profile</span>
          <div style={{ fontSize: 18, fontWeight: 600, color: 'var(--cream)' }}>{profile?.name || 'Client'}</div>
          <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>{profile?.email}</div>
        </div>

        <div className="glass-card" style={{ padding: 20 }}>
          <span className="editorial-eyebrow">Orders Placed</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontFamily: 'var(--font-mono)', fontSize: 24 }}>
            <Package size={20} style={{ color: 'var(--beige)' }} />
            <span>{orders ? orders.length : '—'}</span>
          </div>
        </div>

        <Link to="/wishlist" className="glass-card" style={{ padding: 20, display: 'block' }}>
          <span className="editorial-eyebrow">Saved Pieces</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontFamily: 'var(--font-mono)', fontSize: 24 }}>
            <Heart size={20} style={{ color: 'var(--beige)' }} />
            <span>{wishlist.length}</span>
          </div>
        </Link>
      </div>

      {/* Account Section Tabs */}
      <div className="archive-chip-row" style={{ marginBottom: 24 }}>
        {[
          { id: 'orders', label: 'Orders', icon: Package },
          { id: 'coupons', label: 'Coupons', icon: Tag },
          { id: 'cards', label: 'Saved Cards', icon: CreditCard },
          { id: 'addresses', label: 'Saved Addresses', icon: MapPin },
          { id: 'settings', label: 'Account Settings', icon: Sliders },
        ].map(t => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              className={`archive-chip ${active ? 'active' : ''}`}
              onClick={() => setSearchParams(t.id === 'orders' ? {} : { tab: t.id })}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <Icon size={13} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === 'coupons' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14, marginBottom: 28 }}>
          {COUPONS.map(c => (
            <div key={c.code} className="glass-card" style={{ padding: 20 }}>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 15, fontWeight: 700, color: 'var(--cream)' }}>{c.code}</div>
              <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: '8px 0 14px' }}>{c.desc}</p>
              <button
                type="button"
                className="btn-luxury-outline"
                style={{ fontSize: 11, padding: '7px 14px' }}
                onClick={() => {
                  navigator.clipboard?.writeText(c.code).catch(() => {});
                  showToast(`Copied code ${c.code} — apply it at Checkout`, 'success');
                }}
              >
                Copy Code
              </button>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'cards' && (
        <div className="glass-card" style={{ padding: 24, marginBottom: 28 }}>
          <h2 style={{ fontFamily: 'var(--font-editorial)', fontSize: 26, margin: '0 0 8px' }}>Payment Preferences</h2>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: '0 0 16px' }}>
            Supported methods at checkout: Cash / Pay on Delivery, UPI, and major debit/credit cards (we never store full card numbers or CVVs).
          </p>
          <Link to="/checkout" className="btn-luxury-outline">Go to Checkout</Link>
        </div>
      )}

      {activeTab === 'addresses' && (
        <div className="glass-card" style={{ padding: 24, marginBottom: 28 }}>
          <h2 style={{ fontFamily: 'var(--font-editorial)', fontSize: 26, margin: '0 0 12px' }}>Saved Addresses</h2>
          <form
            onSubmit={e => {
              e.preventDefault();
              const trimmed = newAddress.trim();
              if (!trimmed) return;
              const next = [trimmed, ...addresses].slice(0, 5);
              setAddresses(next);
              localStorage.setItem('hox_saved_addresses', JSON.stringify(next));
              setNewAddress('');
              showToast('Delivery address saved', 'success');
            }}
            style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}
          >
            <input
              type="text"
              placeholder="Add street, city, and PIN code"
              value={newAddress}
              onChange={e => setNewAddress(e.target.value)}
              style={{ flex: '1 1 260px' }}
            />
            <button type="submit" className="btn-luxury-primary">Save Address</button>
          </form>
          {addresses.length === 0 ? (
            <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0 }}>No saved addresses yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {addresses.map((addr, idx) => (
                <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '10px 14px', borderRadius: 10, border: '1px solid var(--border-subtle)' }}>
                  <span style={{ fontSize: 13 }}>{addr}</span>
                  <button
                    type="button"
                    className="btn-luxury-outline"
                    style={{ fontSize: 10, padding: '5px 10px' }}
                    onClick={() => {
                      const next = addresses.filter((_, i) => i !== idx);
                      setAddresses(next);
                      localStorage.setItem('hox_saved_addresses', JSON.stringify(next));
                    }}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'settings' && (
        <div className="glass-card" style={{ padding: 24, marginBottom: 28 }}>
          <h2 style={{ fontFamily: 'var(--font-editorial)', fontSize: 26, margin: '0 0 14px' }}>Account Settings</h2>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <button type="button" className="btn-luxury-outline" onClick={toggleTheme}>
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
              <span>Appearance: {theme === 'dark' ? 'Dark' : 'Light'} Mode</span>
            </button>
            <button type="button" className="btn-luxury-outline" onClick={toggleSound}>
              {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
              <span>Boutique Audio: {soundEnabled ? 'On' : 'Muted'}</span>
            </button>
          </div>
        </div>
      )}

      {activeTab === 'orders' && err && (
        <div
          style={{
            background: 'rgba(224, 82, 82, 0.14)',
            border: '1px solid rgba(224, 82, 82, 0.45)',
            color: 'var(--danger-text)',
            padding: 14,
            borderRadius: 10,
            marginBottom: 20,
          }}
        >
          {err}
        </div>
      )}

      {activeTab === 'orders' && (!orders ? (
        <div className="glass-card" style={{ textAlign: 'center', padding: 50 }}>
          Loading your order history...
        </div>
      ) : !orders.length ? (
        <div className="glass-card" style={{ textAlign: 'center', padding: '64px 20px' }}>
          <Package size={44} strokeWidth={1.2} style={{ color: 'var(--beige)', marginBottom: 14 }} />
          <h2 style={{ fontFamily: 'var(--font-editorial)', fontSize: 32, margin: '0 0 8px' }}>
            No Orders Placed Yet
          </h2>
          <p style={{ color: 'var(--text-muted)', marginBottom: 22 }}>
            Your confirmed archive orders and live delivery milestones will appear here.
          </p>
          <Link to="/collection" className="btn-luxury-primary">
            Explore Collection
          </Link>
        </div>
      ) : (
        orders.map(o => {
          const currentIdx = STATUS_MILESTONES.indexOf(o.status);
          const isCancelled = o.status === 'Cancelled';

          return (
            <article key={o._id} className="order-card-dark">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 15, fontWeight: 600 }}>
                    ORDER #{String(o._id).slice(-6).toUpperCase()}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                    {new Date(o.createdAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                </div>
                <span className={`status-badge ${o.status.replace(/\s/g, '')}`}>{o.status}</span>
              </div>

              {!isCancelled && (
                <div className="order-timeline-dark">
                  {STATUS_MILESTONES.map((step, idx) => (
                    <div key={step} className={`timeline-node ${currentIdx >= idx ? 'active' : ''}`}>
                      <span className="timeline-pip" />
                      <span>{step}</span>
                    </div>
                  ))}
                </div>
              )}

              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  padding: '14px 0',
                  borderTop: '1px solid var(--border-subtle)',
                  borderBottom: '1px solid var(--border-subtle)',
                  margin: '12px 0',
                }}
              >
                {o.items.map(item => (
                  <div key={item._id || item.name} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                    <span>
                      {item.name} <span style={{ color: 'var(--text-muted)' }}>× {item.qty}</span>
                    </span>
                    <span style={{ fontFamily: 'var(--font-mono)' }}>{inr(item.price * item.qty)}</span>
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', maxWidth: 520 }}>
                  <strong style={{ color: 'var(--beige)' }}>Destination:</strong> {o.address}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 16, fontWeight: 600 }}>
                    Total: {inr(o.total)}
                  </span>

                  {o.status === 'Placed' && (
                    <button
                      type="button"
                      onClick={() => cancel(o._id)}
                      disabled={busyCancelId === o._id}
                      className="btn-luxury-outline"
                      style={{
                        padding: '8px 16px',
                        borderColor: 'rgba(224, 82, 82, 0.5)',
                        color: 'var(--danger-text)',
                        fontSize: 11,
                      }}
                    >
                      {busyCancelId === o._id ? 'Cancelling...' : 'Cancel Order'}
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })
      ))}
    </div>
  );
}
