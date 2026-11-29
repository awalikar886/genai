import { useEffect, useState } from 'react';
import { api, inr } from '../api.js';
import { useStore } from '../store.jsx';
const STATUSES = ['Placed', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled'];
const blank = { name: '', category: '', price: '', stock: '', image: '', description: '', tags: '' };
export default function Admin() {
  const { token } = useStore();
  const [tab, setTab] = useState('products'), [products, setProducts] = useState([]), [orders, setOrders] = useState([]);
  const [form, setForm] = useState(blank), [editId, setEditId] = useState(null), [err, setErr] = useState('');
  const loadP = () => api('/products').then(setProducts).catch(e => setErr(e.message));
  const loadO = () => api('/orders', { token }).then(setOrders).catch(e => setErr(e.message));
  useEffect(() => { loadP(); loadO(); }, []);
  const set = k => e => setForm({ ...form, [k]: e.target.value });
  const save = async e => {
    e.preventDefault(); setErr('');
    const body = { ...form, price: +form.price, stock: +form.stock, tags: form.tags.split(',').map(t => t.trim()).filter(Boolean),
      image: form.image || `https://picsum.photos/seed/${encodeURIComponent(form.name)}/500/380` };
    try { await api(editId ? '/products/' + editId : '/products', { method: editId ? 'PUT' : 'POST', body, token }); setForm(blank); setEditId(null); loadP(); }
    catch (e) { setErr(e.message); }
  };
  const edit = p => { setEditId(p._id); setForm({ ...p, tags: (p.tags || []).join(', ') }); window.scrollTo(0, 0); };
  const del = async id => { if (confirm('Delete this product?')) { await api('/products/' + id, { method: 'DELETE', token }); loadP(); } };
  const setStatus = (id, status) => api(`/orders/${id}/status`, { method: 'PUT', body: { status }, token }).then(loadO).catch(e => setErr(e.message));
  return (<>
    <h1>Admin panel</h1>
    <div className="row" style={{ justifyContent: 'flex-start', gap: 8 }}>
      <button className={tab === 'products' ? '' : 'ghost'} onClick={() => setTab('products')}>Products ({products.length})</button>
      <button className={tab === 'orders' ? '' : 'ghost'} onClick={() => setTab('orders')}>Orders ({orders.length})</button></div>
    {err && <p className="error">{err}</p>}
    {tab === 'products' ? (<>
      <form className="admin-form" onSubmit={save}>
        <h3>{editId ? 'Edit product' : 'Add product'}</h3>
        <input placeholder="Name" value={form.name} onChange={set('name')} required />
        <input placeholder="Category" value={form.category} onChange={set('category')} required />
        <input type="number" placeholder="Price ₹" value={form.price} onChange={set('price')} required />
        <input type="number" placeholder="Stock" value={form.stock} onChange={set('stock')} required />
        <input placeholder="Image URL (optional)" value={form.image} onChange={set('image')} />
        <input placeholder="Tags (comma separated)" value={form.tags} onChange={set('tags')} />
        <textarea placeholder="Description" value={form.description} onChange={set('description')} />
        <div className="row" style={{ justifyContent: 'flex-start', gap: 8 }}><button>{editId ? 'Update' : 'Add'}</button>
          {editId && <button type="button" className="ghost" onClick={() => { setEditId(null); setForm(blank); }}>Cancel</button>}</div>
      </form>
      <table><thead><tr><th>Name</th><th>Category</th><th>Price</th><th>Stock</th><th></th></tr></thead><tbody>
        {products.map(p => <tr key={p._id}><td>{p.name}</td><td>{p.category}</td><td>{inr(p.price)}</td><td>{p.stock}</td>
          <td><button className="ghost" onClick={() => edit(p)}>Edit</button> <button className="ghost" onClick={() => del(p._id)}>Delete</button></td></tr>)}</tbody></table>
    </>) : (<table><thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th></tr></thead><tbody>
      {orders.map(o => <tr key={o._id}><td>#{o._id.slice(-6)}</td><td>{o.user?.name}<div className="muted">{o.user?.email}</div></td>
        <td>{o.items.map(i => `${i.name} ×${i.qty}`).join(', ')}</td><td>{inr(o.total)}</td>
        <td><select value={o.status} onChange={e => setStatus(o._id, e.target.value)}>{STATUSES.map(s => <option key={s}>{s}</option>)}</select></td></tr>)}</tbody></table>)}
  </>);
}
