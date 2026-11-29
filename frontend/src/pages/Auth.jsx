import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useStore } from '../store.jsx';
export default function Auth({ mode }) {
  const { login } = useStore(); const nav = useNavigate(); const reg = mode === 'register';
  const [f, setF] = useState({ name: '', email: '', password: '' }), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const submit = async e => {
    e.preventDefault(); setBusy(true); setErr('');
    try { login(await api('/auth/' + mode, { method: 'POST', body: f })); nav('/'); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const set = k => e => setF({ ...f, [k]: e.target.value });
  return (<form className="auth" onSubmit={submit}>
    <h1>{reg ? 'Create account' : 'Login'}</h1>
    {reg && <input placeholder="Full name" value={f.name} onChange={set('name')} required />}
    <input type="email" placeholder="Email" value={f.email} onChange={set('email')} required />
    <input type="password" placeholder="Password (min 6 characters)" value={f.password} onChange={set('password')} required />
    {err && <p className="error">{err}</p>}
    <button disabled={busy}>{reg ? 'Register' : 'Login'}</button>
    <p className="muted">{reg ? <>Already have an account? <Link to="/login">Login</Link></> : <>New here? <Link to="/register">Create an account</Link></>}</p>
  </form>);
}
