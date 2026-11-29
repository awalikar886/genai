import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useStore } from '../store.jsx';

export default function Auth({ mode }) {
  const { login } = useStore();
  const nav = useNavigate();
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
      nav('/');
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
    <div className="auth-wrapper">
      <div className="auth-header">
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <div className="brand-logo-tile" style={{ width: 36, height: 36, fontSize: 18 }}>S</div>
          <span style={{ fontWeight: 800, fontSize: 22, letterSpacing: '-0.03em' }}>SliKK CLUB</span>
        </div>
        <h1>{isRegister ? 'Join the Club' : 'Welcome Back'}</h1>
        <p style={{ fontSize: 13, color: 'var(--slikk-text-muted)', margin: 0 }}>
          {isRegister
            ? 'Sign up to unlock 60-min delivery, Try & Buy, and member-only drops'
            : 'Access your orders, saved wishlist, and quick checkout'}
        </p>
      </div>

      {/* Tabs */}
      <div className="auth-tabs">
        <Link
          to="/login"
          className={`auth-tab-link ${!isRegister ? 'active' : ''}`}
        >
          Sign In
        </Link>
        <Link
          to="/register"
          className={`auth-tab-link ${isRegister ? 'active' : ''}`}
        >
          Register
        </Link>
      </div>

      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {isRegister && (
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', marginBottom: 4, display: 'block' }}>
              Full Name
            </label>
            <input
              type="text"
              placeholder="e.g. Rahul Sharma"
              value={form.name}
              onChange={handleChange('name')}
              required
            />
          </div>
        )}

        <div>
          <label style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', marginBottom: 4, display: 'block' }}>
            Email Address
          </label>
          <input
            type="email"
            placeholder="name@example.com"
            value={form.email}
            onChange={handleChange('email')}
            required
          />
        </div>

        <div>
          <label style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', marginBottom: 4, display: 'block' }}>
            Password
          </label>
          <input
            type="password"
            placeholder="Minimum 6 characters"
            value={form.password}
            onChange={handleChange('password')}
            required
            minLength={6}
          />
        </div>

        {err && (
          <div style={{ background: '#fee2e2', color: '#991b1b', padding: '10px 12px', borderRadius: 8, fontSize: 13 }}>
            {err}
          </div>
        )}

        <button
          type="submit"
          disabled={busy}
          style={{
            background: 'var(--slikk-black-pure)',
            color: '#fff',
            padding: '13px 20px',
            borderRadius: 9999,
            fontWeight: 700,
            fontSize: 14,
            marginTop: 6,
            boxShadow: 'var(--shadow-md)',
          }}
        >
          {busy ? 'Processing...' : isRegister ? 'Create Account & Continue' : 'Sign In to SliKK'}
        </button>
      </form>

      <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--slikk-text-muted)' }}>
        By continuing, you agree to SliKK's Terms of Service and Privacy Policy.
      </div>
    </div>
  );
}
