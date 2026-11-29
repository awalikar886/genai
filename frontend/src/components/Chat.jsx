import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, inr } from '../api.js';
import { useStore } from '../store.jsx';
const SUGGEST = ['Suggest a good phone under ₹20,000', 'Which laptop is suitable for students?', 'Track my order'];
export default function Chat() {
  const { token } = useStore();
  const [open, setOpen] = useState(false), [input, setInput] = useState(''), [busy, setBusy] = useState(false);
  const [msgs, setMsgs] = useState([{ role: 'assistant', content: "Hi! 👋 I'm your AI shopping assistant. Ask me about products, recommendations, or your orders." }]);
  const end = useRef();
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, open]);
  const send = async text => {
    text = (text ?? input).trim(); if (!text || busy) return;
    const history = msgs.slice(1).map(({ role, content }) => ({ role, content }));
    setMsgs(m => [...m, { role: 'user', content: text }]); setInput(''); setBusy(true);
    try { const d = await api('/chat', { method: 'POST', token, body: { message: text, history } });
      setMsgs(m => [...m, { role: 'assistant', content: d.reply, products: d.products }]); }
    catch (e) { setMsgs(m => [...m, { role: 'assistant', content: 'Sorry, something went wrong: ' + e.message }]); }
    finally { setBusy(false); }
  };
  if (!open) return <button className="chat-fab" onClick={() => setOpen(true)}>💬 Ask AI</button>;
  return (<div className="chat">
    <div className="chat-head"><b>🤖 Shopping Assistant</b><button className="ghost" onClick={() => setOpen(false)}>✕</button></div>
    <div className="chat-body">
      {msgs.map((m, i) => (<div key={i} className={'msg ' + m.role}><div className="bubble">{m.content}</div>
        {m.products?.map(p => <Link key={p._id} to={'/product/' + p._id} onClick={() => setOpen(false)} className="mini">
          <img src={p.image} alt="" /><div><div>{p.name}</div><b>{inr(p.price)}</b> <span className="muted">⭐ {p.rating}</span></div></Link>)}</div>))}
      {msgs.length === 1 && SUGGEST.map(s => <button key={s} className="chip" onClick={() => send(s)}>{s}</button>)}
      {busy && <div className="msg assistant"><div className="bubble">Typing…</div></div>}
      <div ref={end} />
    </div>
    <form className="chat-input" onSubmit={e => { e.preventDefault(); send(); }}>
      <input value={input} onChange={e => setInput(e.target.value)} placeholder="Type your question…" /><button disabled={busy}>Send</button></form>
  </div>);
}
