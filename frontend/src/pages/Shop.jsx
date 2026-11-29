import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, inr } from '../api.js';
import { useStore } from '../store.jsx';
export function Card({ p }) {
  const { add } = useStore();
  return (<div className="card">
    <Link to={'/product/' + p._id}><img src={p.image} alt={p.name} loading="lazy" /><h3>{p.name}</h3></Link>
    <div className="muted">{p.category} · ⭐ {p.rating}</div>
    <div className="row"><b>{inr(p.price)}</b>
      <button disabled={!p.stock} onClick={() => add(p)}>{p.stock ? 'Add to cart' : 'Out of stock'}</button></div>
  </div>);
}
export default function Shop() {
  const { token } = useStore();
  const [q, setQ] = useState(''), [category, setCategory] = useState(''), [sort, setSort] = useState(''), [max, setMax] = useState('');
  const [cats, setCats] = useState([]), [products, setProducts] = useState([]), [rec, setRec] = useState({ products: [] });
  const [loading, setLoading] = useState(true), [err, setErr] = useState('');
  useEffect(() => { api('/products/categories').then(setCats).catch(() => {}); }, []);
  useEffect(() => { api('/products/recommended', { token }).then(setRec).catch(() => {}); }, [token]);
  useEffect(() => {
    const t = setTimeout(() => {
      const qs = new URLSearchParams({ ...(q && { q }), ...(category && { category }), ...(sort && { sort }), ...(max && { max }) });
      setLoading(true);
      api('/products?' + qs).then(d => { setProducts(d); setErr(''); }).catch(e => setErr(e.message)).finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(t);
  }, [q, category, sort, max]);
  return (<>
    <div className="filters">
      <input placeholder="Search products…" value={q} onChange={e => setQ(e.target.value)} />
      <select value={category} onChange={e => setCategory(e.target.value)}><option value="">All categories</option>{cats.map(c => <option key={c}>{c}</option>)}</select>
      <input type="number" placeholder="Max price ₹" value={max} onChange={e => setMax(e.target.value)} style={{ maxWidth: 140 }} />
      <select value={sort} onChange={e => setSort(e.target.value)}>
        <option value="">Newest</option><option value="price_asc">Price: Low → High</option>
        <option value="price_desc">Price: High → Low</option><option value="rating">Top rated</option></select>
    </div>
    {err && <p className="error">{err} — is the backend running?</p>}
    {!q && !category && !max && rec.products.length > 0 && (<>
      <h2>{rec.personalized ? 'Recommended for you' : 'Top rated picks'}</h2>
      <div className="grid">{rec.products.map(p => <Card key={p._id} p={p} />)}</div>
      <h2>All products</h2></>)}
    {loading ? <p>Loading…</p> : products.length ? <div className="grid">{products.map(p => <Card key={p._id} p={p} />)}</div> : <p>No products found.</p>}
  </>);
}
