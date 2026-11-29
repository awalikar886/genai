import { useEffect, useState } from 'react';
import { api, inr } from '../api.js';
import { useStore } from '../store.jsx';
export default function Orders() {
  const { token } = useStore(); const [orders, setOrders] = useState(null), [err, setErr] = useState('');
  const load = () => api('/orders/mine', { token }).then(setOrders).catch(e => setErr(e.message));
  useEffect(() => { load(); }, []);
  const cancel = id => api(`/orders/${id}/cancel`, { method: 'PUT', token }).then(load).catch(e => setErr(e.message));
  if (!orders) return <p>{err || 'Loading…'}</p>;
  return (<><h1>My orders</h1>{err && <p className="error">{err}</p>}{!orders.length && <p>No orders yet.</p>}
    {orders.map(o => (<div className="order" key={o._id}>
      <div className="row"><b>Order #{o._id.slice(-6)}</b><span className={'status ' + o.status.replace(/\s/g, '')}>{o.status}</span></div>
      <div className="muted">{new Date(o.createdAt).toLocaleString()} · {o.address}</div>
      {o.items.map(i => <div key={i._id} className="row"><span>{i.name} × {i.qty}</span><span>{inr(i.price * i.qty)}</span></div>)}
      <div className="row"><b>Total {inr(o.total)}</b>{o.status === 'Placed' && <button className="ghost" onClick={() => cancel(o._id)}>Cancel order</button>}</div>
    </div>))}</>);
}
