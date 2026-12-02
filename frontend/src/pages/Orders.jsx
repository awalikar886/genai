import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Package, Heart, LogOut, Shield } from 'lucide-react';
import { api, inr } from '../api.js';
import { useStore } from '../store.jsx';

const STATUS_MILESTONES = ['Placed', 'Shipped', 'Out for Delivery', 'Delivered'];

export default function Orders() {
  const { token, user, wishlist, logout, showToast } = useStore();
  const nav = useNavigate();

  const [profile, setProfile] = useState(user);
  const [orders, setOrders] = useState(null);
  const [err, setErr] = useState('');
  const [busyCancelId, setBusyCancelId] = useState(null);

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

      {err && (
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

      {!orders ? (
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
      )}
    </div>
  );
}
