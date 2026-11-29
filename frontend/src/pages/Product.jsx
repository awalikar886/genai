import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api, inr } from '../api.js';
import { useStore } from '../store.jsx';
import { Card } from './Shop.jsx';
export default function Product() {
  const { id } = useParams(); const { add } = useStore();
  const [d, setD] = useState(null), [err, setErr] = useState(''), [qty, setQty] = useState(1), [added, setAdded] = useState(false);
  useEffect(() => { setD(null); setQty(1); setAdded(false); window.scrollTo(0, 0); api('/products/' + id).then(setD).catch(e => setErr(e.message)); }, [id]);
  if (err) return <p className="error">{err}</p>;
  if (!d) return <p>Loading…</p>;
  const { product: p, related } = d;
  return (<>
    <div className="detail">
      <img src={p.image} alt={p.name} />
      <div>
        <h1>{p.name}</h1>
        <div className="muted">{p.category} · ⭐ {p.rating}</div>
        <h2>{inr(p.price)}</h2>
        <p>{p.description}</p>
        <div className="tags">{(p.tags || []).map(t => <span key={t}>{t}</span>)}</div>
        <p className={p.stock > 0 ? 'ok' : 'error'}>{p.stock > 0 ? `In stock (${p.stock} left)` : 'Out of stock'}</p>
        {p.stock > 0 && <div className="row" style={{ justifyContent: 'flex-start', gap: 12 }}>
          <input type="number" min="1" max={p.stock} value={qty} onChange={e => setQty(Math.max(1, Math.min(p.stock, +e.target.value || 1)))} style={{ width: 80 }} />
          <button onClick={() => { add(p, qty); setAdded(true); }}>Add to cart</button>{added && <span className="ok">Added ✓</span>}</div>}
      </div>
    </div>
    {related.length > 0 && <><h2>You may also like</h2><div className="grid">{related.map(r => <Card key={r._id} p={r} />)}</div></>}
  </>);
}
