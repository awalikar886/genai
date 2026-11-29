import { useEffect, useState } from 'react';
import { api, inr } from '../api.js';
import { useStore } from '../store.jsx';

const STATUSES = ['Placed', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled'];
const blank = { name: '', category: '', price: '', stock: '', image: '', description: '', tags: '' };

export default function Admin() {
  const { token } = useStore();
  const [tab, setTab] = useState('products');
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [form, setForm] = useState(blank);
  const [editId, setEditId] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const loadP = () => api('/products').then(setProducts).catch(e => setErr(e.message));
  const loadO = () => api('/orders', { token }).then(setOrders).catch(e => setErr(e.message));

  useEffect(() => {
    loadP();
    loadO();
  }, []);

  const set = k => e => setForm({ ...form, [k]: e.target.value });

  const save = async e => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    const body = {
      ...form,
      price: +form.price,
      stock: +form.stock,
      tags: typeof form.tags === 'string' ? form.tags.split(',').map(t => t.trim()).filter(Boolean) : form.tags,
      image: form.image || `https://picsum.photos/seed/${encodeURIComponent(form.name)}/500/380`,
    };

    try {
      await api(editId ? '/products/' + editId : '/products', {
        method: editId ? 'PUT' : 'POST',
        body,
        token,
      });
      setForm(blank);
      setEditId(null);
      loadP();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const edit = p => {
    setEditId(p._id);
    setForm({ ...p, tags: (p.tags || []).join(', ') });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const del = async id => {
    if (window.confirm('Are you sure you want to delete this product?')) {
      try {
        await api('/products/' + id, { method: 'DELETE', token });
        loadP();
      } catch (e) {
        setErr(e.message);
      }
    }
  };

  const setStatus = (id, status) => {
    api(`/orders/${id}/status`, { method: 'PUT', body: { status }, token })
      .then(loadO)
      .catch(e => setErr(e.message));
  };

  return (
    <div style={{ maxWidth: 1040, margin: '20px auto', paddingBottom: 60 }}>
      {/* Header & Tabs */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 800, margin: '0 0 4px' }}>SliKK Admin Dashboard</h1>
          <span style={{ fontSize: 13, color: 'var(--slikk-text-muted)' }}>Catalog Management &amp; Live Order Fulfilment</span>
        </div>

        <div style={{ display: 'flex', background: 'var(--slikk-surface-soft)', padding: 4, borderRadius: 9999, gap: 4 }}>
          <button
            onClick={() => setTab('products')}
            style={{
              padding: '8px 18px',
              borderRadius: 9999,
              fontSize: 13,
              fontWeight: 700,
              background: tab === 'products' ? 'var(--slikk-black)' : 'transparent',
              color: tab === 'products' ? '#fff' : 'var(--slikk-text-secondary)',
            }}
          >
            Products ({products.length})
          </button>
          <button
            onClick={() => setTab('orders')}
            style={{
              padding: '8px 18px',
              borderRadius: 9999,
              fontSize: 13,
              fontWeight: 700,
              background: tab === 'orders' ? 'var(--slikk-black)' : 'transparent',
              color: tab === 'orders' ? '#fff' : 'var(--slikk-text-secondary)',
            }}
          >
            Orders ({orders.length})
          </button>
        </div>
      </div>

      {err && (
        <div style={{ background: '#fee2e2', color: '#991b1b', padding: 12, borderRadius: 8, marginBottom: 16 }}>
          {err}
        </div>
      )}

      {tab === 'products' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {/* Add / Edit Form Card */}
          <div style={{ background: '#fff', border: '1px solid var(--slikk-border-subtle)', borderRadius: 16, padding: 24 }}>
            <h3 style={{ fontSize: 17, fontWeight: 800, margin: '0 0 16px' }}>
              {editId ? '✏️ Edit Product' : '➕ Add New Product to Catalog'}
            </h3>

            <form onSubmit={save} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
              <div>
                <label style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', marginBottom: 2, display: 'block' }}>Product Name</label>
                <input placeholder="e.g. Slikk Oversized Hoodie" value={form.name} onChange={set('name')} required />
              </div>

              <div>
                <label style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', marginBottom: 2, display: 'block' }}>Category</label>
                <input placeholder="e.g. Streetwear, Phones, Laptops" value={form.category} onChange={set('category')} required />
              </div>

              <div>
                <label style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', marginBottom: 2, display: 'block' }}>Price (INR ₹)</label>
                <input type="number" placeholder="e.g. 1999" value={form.price} onChange={set('price')} required />
              </div>

              <div>
                <label style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', marginBottom: 2, display: 'block' }}>Stock Quantity</label>
                <input type="number" placeholder="e.g. 25" value={form.stock} onChange={set('stock')} required />
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', marginBottom: 2, display: 'block' }}>Image URL (Optional)</label>
                <input placeholder="https://..." value={form.image} onChange={set('image')} />
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', marginBottom: 2, display: 'block' }}>Tags (comma-separated)</label>
                <input placeholder="streetwear, trendy, unisex" value={form.tags} onChange={set('tags')} />
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', marginBottom: 2, display: 'block' }}>Description</label>
                <textarea rows={2} placeholder="Product features, fit and fabric details..." value={form.description} onChange={set('description')} />
              </div>

              <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 10, marginTop: 8 }}>
                <button
                  type="submit"
                  disabled={busy}
                  style={{
                    background: 'var(--slikk-black-pure)',
                    color: '#fff',
                    padding: '10px 24px',
                    borderRadius: 9999,
                    fontWeight: 700,
                    fontSize: 13,
                  }}
                >
                  {busy ? 'Saving...' : editId ? 'Update Product' : 'Add Product'}
                </button>

                {editId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditId(null);
                      setForm(blank);
                    }}
                    style={{
                      padding: '10px 20px',
                      borderRadius: 9999,
                      border: '1px solid var(--slikk-border-subtle)',
                      fontWeight: 600,
                      fontSize: 13,
                    }}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>

          {/* Products Table Card */}
          <div style={{ background: '#fff', border: '1px solid var(--slikk-border-subtle)', borderRadius: 16, overflow: 'hidden' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 13 }}>
              <thead>
                <tr style={{ background: 'var(--slikk-surface-soft)', borderBottom: '1px solid var(--slikk-border-subtle)' }}>
                  <th style={{ padding: '12px 16px' }}>Product</th>
                  <th style={{ padding: '12px 16px' }}>Category</th>
                  <th style={{ padding: '12px 16px' }}>Price</th>
                  <th style={{ padding: '12px 16px' }}>Stock</th>
                  <th style={{ padding: '12px 16px', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.map(p => (
                  <tr key={p._id} style={{ borderBottom: '1px solid var(--slikk-border-subtle)' }}>
                    <td style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 10 }}>
                      <img src={p.image} alt="" style={{ width: 40, height: 40, borderRadius: 6, objectFit: 'cover' }} />
                      <span style={{ fontWeight: 600 }}>{p.name}</span>
                    </td>
                    <td style={{ padding: '12px 16px' }}>{p.category}</td>
                    <td style={{ padding: '12px 16px', fontWeight: 700 }}>{inr(p.price)}</td>
                    <td style={{ padding: '12px 16px' }}>
                      <span style={{ color: p.stock > 0 ? 'var(--slikk-green)' : '#ef4444', fontWeight: 600 }}>
                        {p.stock}
                      </span>
                    </td>
                    <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                      <button onClick={() => edit(p)} style={{ fontSize: 12, marginRight: 8, padding: '4px 10px', borderRadius: 6, border: '1px solid var(--slikk-border-subtle)' }}>
                        Edit
                      </button>
                      <button onClick={() => del(p._id)} style={{ fontSize: 12, color: '#ef4444', padding: '4px 10px', borderRadius: 6, border: '1px solid #fee2e2' }}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Orders Table Card */
        <div style={{ background: '#fff', border: '1px solid var(--slikk-border-subtle)', borderRadius: 16, overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 13 }}>
            <thead>
              <tr style={{ background: 'var(--slikk-surface-soft)', borderBottom: '1px solid var(--slikk-border-subtle)' }}>
                <th style={{ padding: '12px 16px' }}>Order ID</th>
                <th style={{ padding: '12px 16px' }}>Customer</th>
                <th style={{ padding: '12px 16px' }}>Items Summary</th>
                <th style={{ padding: '12px 16px' }}>Total Amount</th>
                <th style={{ padding: '12px 16px' }}>Fulfilment Status</th>
              </tr>
            </thead>
            <tbody>
              {orders.map(o => (
                <tr key={o._id} style={{ borderBottom: '1px solid var(--slikk-border-subtle)' }}>
                  <td style={{ padding: '12px 16px', fontWeight: 700 }}>#{o._id.slice(-6).toUpperCase()}</td>
                  <td style={{ padding: '12px 16px' }}>
                    <div style={{ fontWeight: 600 }}>{o.user?.name || 'Customer'}</div>
                    <div style={{ fontSize: 11, color: 'var(--slikk-text-muted)' }}>{o.user?.email}</div>
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    {o.items.map(i => `${i.name} (${i.qty})`).join(', ')}
                  </td>
                  <td style={{ padding: '12px 16px', fontWeight: 700 }}>{inr(o.total)}</td>
                  <td style={{ padding: '12px 16px' }}>
                    <select
                      value={o.status}
                      onChange={e => setStatus(o._id, e.target.value)}
                      style={{ padding: '4px 8px', fontSize: 12, borderRadius: 6, width: 'auto' }}
                    >
                      {STATUSES.map(s => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
