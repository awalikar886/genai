import { useEffect, useState } from 'react';
import { RotateCw, Plus, X } from 'lucide-react';
import { api, inr } from '../api.js';
import { useStore, ARCHIVE_COLORS } from '../store.jsx';
import MediaStudio from '../components/MediaStudio.jsx';

const STATUSES = ['Placed', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled'];
const blank = {
  name: '',
  sku: '',
  brand: 'THE HOX',
  category: '',
  price: '',
  stock: '',
  image: '',
  description: '',
  tags: '',
  variants: ARCHIVE_COLORS.map(c => ({ variantId: c.name, name: c.name, colorHex: c.hex })),
};

export default function Admin() {
  const { token, showToast } = useStore();
  const [tab, setTab] = useState('products'); // 'products' | 'orders' | 'media-studio'
  const [studioProductId, setStudioProductId] = useState('');
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [form, setForm] = useState(blank);
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#141414');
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

  const addColorVariant = () => {
    const clean = newColorName.trim();
    if (!clean) return;
    setForm(prev => {
      const list = prev.variants || [];
      if (list.some(v => (v.name || v.variantId || '').toLowerCase() === clean.toLowerCase())) {
        return prev;
      }
      return {
        ...prev,
        variants: [...list, { variantId: clean, name: clean, colorHex: newColorHex || '#141414' }],
      };
    });
    setNewColorName('');
  };

  const removeColorVariant = name => {
    setForm(prev => ({
      ...prev,
      variants: (prev.variants || []).filter(v => (v.name || v.variantId) !== name),
    }));
  };

  const save = async e => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    const body = {
      ...form,
      price: +form.price,
      stock: +form.stock,
      tags: typeof form.tags === 'string' ? form.tags.split(',').map(t => t.trim()).filter(Boolean) : form.tags,
      variants: (form.variants || []).filter(v => (v.name || v.variantId)?.trim()),
      image:
        form.image ||
        'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=700&q=80',
    };

    try {
      await api(editId ? '/products/' + editId : '/products', {
        method: editId ? 'PUT' : 'POST',
        body,
        token,
      });
      showToast(editId ? 'Product updated' : 'Product added to archive', 'success');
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
    setForm({
      ...blank,
      ...p,
      tags: (p.tags || []).join(', '),
      variants: p.variants?.length ? p.variants : blank.variants,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const del = async id => {
    if (!window.confirm('Delete this product from the archive catalog?')) return;
    try {
      await api('/products/' + id, { method: 'DELETE', token });
      showToast('Product deleted', 'info');
      loadP();
    } catch (e) {
      setErr(e.message);
    }
  };

  const setStatus = (id, status) => {
    api(`/orders/${id}/status`, { method: 'PUT', body: { status }, token })
      .then(() => {
        showToast(`Order status updated to ${status}`, 'success');
        loadO();
      })
      .catch(e => setErr(e.message));
  };

  const openMediaForProduct = productId => {
    setStudioProductId(productId);
    setTab('media-studio');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="page-shell">
      <div className="editorial-header">
        <div>
          <span className="editorial-eyebrow">Atelier Operations</span>
          <h1 className="editorial-h1">Admin Studio</h1>
        </div>

        <div className="archive-chip-row">
          <button
            type="button"
            className={`archive-chip ${tab === 'products' ? 'active' : ''}`}
            onClick={() => setTab('products')}
          >
            Catalog ({products.length})
          </button>
          <button
            type="button"
            className={`archive-chip ${tab === 'orders' ? 'active' : ''}`}
            onClick={() => setTab('orders')}
          >
            Orders ({orders.length})
          </button>
          <button
            type="button"
            className={`archive-chip ${tab === 'media-studio' ? 'active' : ''}`}
            onClick={() => setTab('media-studio')}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <RotateCw size={13} /> Product Media Studio
          </button>
        </div>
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

      {tab === 'media-studio' ? (
        <MediaStudio products={products} initialProductId={studioProductId} />
      ) : tab === 'products' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          <div className="glass-card">
            <span className="editorial-eyebrow">{editId ? 'Modify Piece' : 'New Archive Entry'}</span>
            <h2 style={{ fontFamily: 'var(--font-editorial)', fontSize: 28, margin: '0 0 20px' }}>
              {editId ? 'Edit Product' : 'Add Product to Catalog'}
            </h2>

            <form
              onSubmit={save}
              style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}
            >
              <div className="field-group">
                <label className="field-label">Product Name</label>
                <input placeholder="e.g. Wool Trench Coat" value={form.name} onChange={set('name')} required />
              </div>

              <div className="field-group">
                <label className="field-label">SKU (Optional)</label>
                <input placeholder="e.g. ARC-001" value={form.sku} onChange={set('sku')} />
              </div>

              <div className="field-group">
                <label className="field-label">Brand</label>
                <input placeholder="e.g. THE ARCHIVE" value={form.brand} onChange={set('brand')} />
              </div>

              <div className="field-group">
                <label className="field-label">Category</label>
                <input placeholder="e.g. Outerwear, Electronics" value={form.category} onChange={set('category')} required />
              </div>

              <div className="field-group">
                <label className="field-label">Price (INR ₹)</label>
                <input type="number" placeholder="4999" value={form.price} onChange={set('price')} required />
              </div>

              <div className="field-group">
                <label className="field-label">Stock</label>
                <input type="number" placeholder="25" value={form.stock} onChange={set('stock')} required />
              </div>

              <div className="field-group full" style={{ gridColumn: '1 / -1' }}>
                <label className="field-label">Image URL</label>
                <input placeholder="https://..." value={form.image} onChange={set('image')} />
              </div>

              <div className="field-group full" style={{ gridColumn: '1 / -1' }}>
                <label className="field-label">Tags (comma-separated)</label>
                <input placeholder="outerwear, wool, minimal" value={form.tags} onChange={set('tags')} />
              </div>

              <div className="field-group full" style={{ gridColumn: '1 / -1' }}>
                <label className="field-label">Available Colors / Variants</label>
                <div className="color-swatch-row" style={{ marginBottom: 10 }}>
                  {(form.variants || []).map(v => {
                    const colorName = v.name || v.variantId;
                    return (
                      <span
                        key={colorName}
                        className="color-swatch-btn selected"
                        style={{ paddingRight: 10 }}
                      >
                        <span className="swatch-dot" style={{ background: v.colorHex || '#141414' }} />
                        <span>{colorName}</span>
                        <button
                          type="button"
                          onClick={() => removeColorVariant(colorName)}
                          aria-label={`Remove color ${colorName}`}
                          style={{ display: 'inline-flex', padding: 2, color: 'var(--text-muted)' }}
                        >
                          <X size={12} />
                        </button>
                      </span>
                    );
                  })}
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <input
                    type="color"
                    value={newColorHex}
                    onChange={e => setNewColorHex(e.target.value)}
                    aria-label="Pick color hex"
                    style={{ width: 46, height: 42, padding: 4, cursor: 'pointer' }}
                  />
                  <input
                    placeholder="Add color name (e.g. Camel, Midnight Navy)"
                    value={newColorName}
                    onChange={e => setNewColorName(e.target.value)}
                    style={{ flex: 1, minWidth: 200 }}
                  />
                  <button
                    type="button"
                    className="btn-luxury-outline"
                    style={{ padding: '10px 16px' }}
                    onClick={addColorVariant}
                  >
                    <Plus size={14} /> Add Color
                  </button>
                </div>
              </div>

              <div className="field-group full" style={{ gridColumn: '1 / -1' }}>
                <label className="field-label">Description</label>
                <textarea rows={2} placeholder="Materials, silhouette, and fit notes..." value={form.description} onChange={set('description')} />
              </div>

              <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 12, marginTop: 6 }}>
                <button type="submit" disabled={busy} className="btn-luxury-primary">
                  {busy ? 'Saving...' : editId ? 'Update Product' : 'Add Product'}
                </button>
                {editId && (
                  <button
                    type="button"
                    className="btn-luxury-outline"
                    onClick={() => {
                      setEditId(null);
                      setForm(blank);
                    }}
                  >
                    Cancel Edit
                  </button>
                )}
              </div>
            </form>
          </div>

          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th>Stock</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.map(p => (
                  <tr key={p._id}>
                    <td style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <img src={p.image} alt="" style={{ width: 42, height: 50, borderRadius: 6, objectFit: 'cover' }} />
                      <div>
                        <div style={{ fontWeight: 500 }}>{p.name}</div>
                        {p.sku && <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>SKU: {p.sku}</div>}
                      </div>
                    </td>
                    <td>{p.category}</td>
                    <td style={{ fontFamily: 'var(--font-mono)' }}>{inr(p.price)}</td>
                    <td style={{ fontFamily: 'var(--font-mono)', color: p.stock > 0 ? 'var(--success-text)' : 'var(--danger-text)' }}>
                      {p.stock}
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <button
                        type="button"
                        onClick={() => openMediaForProduct(p._id)}
                        className="archive-chip"
                        style={{ padding: '6px 12px', marginRight: 8 }}
                      >
                        Studio Media
                      </button>
                      <button
                        type="button"
                        onClick={() => edit(p)}
                        className="archive-chip"
                        style={{ padding: '6px 12px', marginRight: 8 }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => del(p._id)}
                        className="archive-chip"
                        style={{ padding: '6px 12px', borderColor: 'rgba(224,82,82,0.5)', color: 'var(--danger-text)' }}
                      >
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
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Customer</th>
                <th>Items</th>
                <th>Total</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {orders.map(o => (
                <tr key={o._id}>
                  <td style={{ fontFamily: 'var(--font-mono)' }}>#{String(o._id).slice(-6).toUpperCase()}</td>
                  <td>
                    <div>{o.user?.name || 'Customer'}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{o.user?.email}</div>
                  </td>
                  <td>{o.items.map(i => `${i.name} (${i.qty})`).join(', ')}</td>
                  <td style={{ fontFamily: 'var(--font-mono)' }}>{inr(o.total)}</td>
                  <td>
                    <select
                      value={o.status}
                      onChange={e => setStatus(o._id, e.target.value)}
                      style={{ width: 'auto', padding: '6px 10px', fontSize: 12 }}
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
