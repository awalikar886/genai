import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, inr } from '../api.js';
import { useStore } from '../store.jsx';
export default function Cart() {
  const { cart, setQty, clear, user, token } = useStore(); const nav = useNavigate();
  const [address, setAddress] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
  if (!cart.length) return <p>Your cart is empty. <Link to="/">Start shopping →</Link></p>;
  const place = async () => {
    if (!user) return nav('/login');
    setBusy(true); setErr('');
    try { await api('/orders', { method: 'POST', token, body: { address, items: cart.map(i => ({ product: i._id, qty: i.qty })) } }); clear(); nav('/orders'); }
    catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  return (<>
    <h1>Shopping cart</h1>
    {cart.map(i => (<div className="line" key={i._id}>
      <img src={i.image} alt="" /><div style={{ flex: 1 }}><Link to={'/product/' + i._id}>{i.name}</Link><div className="muted">{inr(i.price)} each</div></div>
      <div className="row" style={{ gap: 6 }}><button className="ghost" onClick={() => setQty(i._id, i.qty - 1)}>−</button><b>{i.qty}</b>
        <button className="ghost" onClick={() => setQty(i._id, i.qty + 1)}>+</button></div>
      <b style={{ width: 100, textAlign: 'right' }}>{inr(i.price * i.qty)}</b>
      <button className="ghost" onClick={() => setQty(i._id, 0)}>✕</button></div>))}
    <h2 style={{ textAlign: 'right' }}>Total: {inr(total)}</h2>
    <textarea placeholder="Delivery address" rows="3" value={address} onChange={e => setAddress(e.target.value)} />
    {err && <p className="error">{err}</p>}
    <button disabled={busy} onClick={place}>{user ? (busy ? 'Placing order…' : 'Place order (Cash on Delivery)') : 'Login to place order'}</button>
  </>);
}
