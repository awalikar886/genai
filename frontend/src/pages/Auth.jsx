import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { api } from '../api.js';
import { useStore } from '../store.jsx';

export default function Auth({ mode }) {
  const { login } = useStore();
  const nav = useNavigate();
  const location = useLocation();
  const isRegister = mode === 'register';

  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async e => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      const res = await api('/auth/' + mode, {
        method: 'POST',
        body: form,
      });
      login(res);
      nav(location.state?.from || '/');
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleChange = field => e => {
    setForm({ ...form, [field]: e.target.value });
  };

  return (
    <div className="page-shell" style={{ paddingTop: 120 }}>
      <div className="auth-dark-card">
        <div style={{ textAlign: 'center' }}>
          <span className="editorial-eyebrow">Client Access</span>
          <h1 style={{ fontFamily: 'var(--font-editorial)', fontSize: 36, fontWeight: 500, margin: '4px 0 8px' }}>
            {isRegister ? 'Create HOX Account' : 'Welcome to THE HOX'}
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0 }}>
            {isRegister
              ? 'Join to manage orders, track deliveries, and curate your archive.'
              : 'Sign in to access your account, order history, and checkout.'}
          </p>
        </div>

        <div className="auth-tabs-dark">
          <Link to="/login" className={`auth-tab-dark ${!isRegister ? 'active' : ''}`}>
            Sign In
          </Link>
          <Link to="/register" className={`auth-tab-dark ${isRegister ? 'active' : ''}`}>
            Register
          </Link>
        </div>

        <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {isRegister && (
            <div className="field-group">
              <label className="field-label" htmlFor="auth-name">Full Name</label>
              <input
                id="auth-name"
                type="text"
                placeholder="Aarav Mehta"
                value={form.name}
                onChange={handleChange('name')}
                required
              />
            </div>
          )}

          <div className="field-group">
            <label className="field-label" htmlFor="auth-email">Email Address</label>
            <input
              id="auth-email"
              type="email"
              placeholder="client@domain.com"
              value={form.email}
              onChange={handleChange('email')}
              required
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="auth-pass">Password</label>
            <input
              id="auth-pass"
              type="password"
              placeholder="Minimum 6 characters"
              value={form.password}
              onChange={handleChange('password')}
              required
              minLength={6}
            />
          </div>

          {err && (
            <div
              style={{
                background: 'rgba(224, 82, 82, 0.14)',
                border: '1px solid rgba(224, 82, 82, 0.45)',
                color: 'var(--danger-text)',
                padding: '10px 12px',
                borderRadius: 8,
                fontSize: 13,
              }}
            >
              {err}
            </div>
          )}

          <button type="submit" disabled={busy} className="btn-luxury-primary" style={{ width: '100%', marginTop: 6 }}>
            {busy ? 'Authenticating...' : isRegister ? 'Create Account' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}
