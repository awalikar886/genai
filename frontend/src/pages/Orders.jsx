import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, inr } from '../api.js';
import { useStore } from '../store.jsx';

const STATUS_MILESTONES = ['Placed', 'Shipped', 'Out for Delivery', 'Delivered'];

export default function Orders() {
  const { token } = useStore();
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
  }, []);

  const cancel = async id => {
    if (!window.confirm('Are you sure you want to cancel this order?')) return;
    setBusyCancelId(id);
    try {
      await api(`/orders/${id}/cancel`, { method: 'PUT', token });
      load();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusyCancelId(null);
    }
  };

  if (!orders) {
    return (
      <div style={{ textAlign: 'center', padding: '80px 20px' }}>
        <p style={{ fontWeight: 600 }}>{err || 'Loading your orders...'}</p>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 840, margin: '0 auto', paddingBottom: 40 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '20px 0 24px' }}>
        <h1 style={{ fontSize: 24, fontWeight: 800, margin: 0 }}>My Orders</h1>
        <span style={{ fontSize: 13, color: 'var(--slikk-text-muted)' }}>
          {orders.length} {orders.length === 1 ? 'order' : 'orders'} placed
        </span>
      </div>

      {err && (
        <div style={{ background: '#fee2e2', color: '#991b1b', padding: 12, borderRadius: 8, marginBottom: 16 }}>
          {err}
        </div>
      )}

      {!orders.length ? (
        <div style={{ textAlign: 'center', padding: '80px 20px', background: '#fff', borderRadius: 16 }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>📦</div>
          <h3 style={{ fontSize: 20, fontWeight: 700, margin: '0 0 8px' }}>No Orders Placed Yet</h3>
          <p className="muted" style={{ marginBottom: 20 }}>
            Once you order items, you can track their 60-minute doorstep delivery live here.
          </p>
          <Link to="/" className="hero-btn" style={{ margin: '0 auto' }}>
            Start Shopping &rarr;
          </Link>
        </div>
      ) : (
        orders.map(o => {
          const currentStatusIdx = STATUS_MILESTONES.indexOf(o.status);
          const isCancelled = o.status === 'Cancelled';

          return (
            <div className="order-card" key={o._id}>
              {/* Order Header */}
              <div className="order-header-row">
                <div>
                  <b style={{ fontSize: 15 }}>Order #{o._id.slice(-6).toUpperCase()}</b>
                  <div style={{ fontSize: 12, color: 'var(--slikk-text-muted)', marginTop: 2 }}>
                    Placed on {new Date(o.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>

                <span className={`order-status-pill ${o.status.replace(/\s/g, '')}`}>
                  {o.status}
                </span>
              </div>

              {/* Visual Delivery Tracking Timeline (if not cancelled) */}
              {!isCancelled && (
                <div style={{ margin: '8px 0 16px', background: 'var(--slikk-surface-soft)', padding: '16px 20px', borderRadius: 12 }}>
                  <div className="order-timeline">
                    {STATUS_MILESTONES.map((step, idx) => {
                      const isActive = currentStatusIdx >= idx;
                      return (
                        <div key={step} className={`timeline-step ${isActive ? 'active' : ''}`}>
                          <div className="timeline-dot" />
                          <span>{step}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Items List */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '10px 0', borderTop: '1px solid var(--slikk-border-subtle)', borderBottom: '1px solid var(--slikk-border-subtle)' }}>
                {o.items.map(item => (
                  <div key={item._id || item.name} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                    <span style={{ fontWeight: 500 }}>
                      {item.name} <span style={{ color: 'var(--slikk-text-muted)' }}>× {item.qty}</span>
                    </span>
                    <b style={{ color: 'var(--slikk-black)' }}>{inr(item.price * item.qty)}</b>
                  </div>
                ))}
              </div>

              {/* Delivery Address & Actions */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <div style={{ fontSize: 12, color: 'var(--slikk-text-secondary)', maxWidth: 440 }}>
                  <b>Delivering to:</b> {o.address}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ fontSize: 15, fontWeight: 800 }}>
                    Total: {inr(o.total)}
                  </div>

                  {o.status === 'Placed' && (
                    <button
                      onClick={() => cancel(o._id)}
                      disabled={busyCancelId === o._id}
                      style={{
                        padding: '6px 14px',
                        borderRadius: 9999,
                        border: '1px solid #ef4444',
                        color: '#ef4444',
                        fontSize: 12,
                        fontWeight: 600,
                      }}
                    >
                      {busyCancelId === o._id ? 'Cancelling...' : 'Cancel Order'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
