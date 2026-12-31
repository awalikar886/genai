import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Mail, Lock, User, Eye, EyeOff, X } from 'lucide-react';
import { api } from '../api.js';
import { useStore } from '../store.jsx';

const POLICY_COPY = {
  terms: {
    title: 'Terms of Use',
    points: [
      'You must be at least 18 years old to create an account or place orders on THE HOX.',
      'Promo codes such as WELCOME10 and SLIKK200 apply 10% off (up to ₹200) on eligible orders.',
      'Orders may be cancelled prior to dispatch from your Orders page; 7-day returns apply after delivery.',
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    points: [
      'Your Gmail / email address and encrypted password are used solely for authentication and order updates.',
      'We do not sell or share your personal contact information with third-party advertisers.',
      'You can sign out at any time from the account menu or request data deletion via Client Services.',
    ],
  },
};

export default function Auth({ mode }) {
  const { login, showToast } = useStore();
  const nav = useNavigate();
  const location = useLocation();
  const isRegister = mode === 'register';

  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [agreed, setAgreed] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [policyModal, setPolicyModal] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setErr('');
  }, [mode]);

  const isReady =
    agreed &&
    form.email.trim().includes('@') &&
    form.password.length >= 6 &&
    (!isRegister || form.name.trim().length > 0);

  const handleChange = field => e => {
    setForm(prev => ({ ...prev, [field]: e.target.value }));
    if (err) setErr('');
  };

  const copyPromo = () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText('WELCOME10').catch(() => {});
    }
    showToast('Promo code WELCOME10 copied for checkout', 'success');
  };

  const submit = async e => {
    e.preventDefault();
    if (isRegister && !form.name.trim()) {
      setErr('Please enter your full name.');
      return;
    }
    if (!form.email.trim() || !form.email.includes('@')) {
      setErr('Please enter a valid Gmail or email address.');
      return;
    }
    if (form.password.length < 6) {
      setErr('Password must be at least 6 characters.');
      return;
    }
    if (!agreed) {
      setErr('Please agree to the Terms of Use & Privacy Policy to continue.');
      return;
    }

    setBusy(true);
    setErr('');
    try {
      const payload = isRegister
        ? { name: form.name.trim(), email: form.email.trim(), password: form.password }
        : { email: form.email.trim(), password: form.password };
      const res = await api('/auth/' + mode, {
        method: 'POST',
        body: payload,
      });
      login(res);
      nav(location.state?.from || '/');
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-offer-page">
      <div className="auth-offer-card">
        {/* Promotional Offer Banner */}
        <div className="auth-offer-banner">
          <div className="auth-offer-ribbon" aria-hidden="true">
            <span>₹200</span>
            <span>OFF</span>
          </div>

          <div className="auth-offer-copy">
            <div className="auth-offer-headline">
              <span>FLAT</span>
              <svg className="auth-sparkle" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 1l2.2 7.8L22 11l-7.8 2.2L12 21l-2.2-7.8L2 11l7.8-2.2z" />
              </svg>
              <svg className="auth-sparkle small" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 1l2.2 7.8L22 11l-7.8 2.2L12 21l-2.2-7.8L2 11l7.8-2.2z" />
              </svg>
            </div>
            <div className="auth-offer-amount">₹200 OFF</div>
            <div className="auth-offer-sub">
              ON YOUR 1<sup>ST</sup> ORDER
              <br />+ EXCITING OFFERS*
            </div>

            <button
              type="button"
              className="auth-coupon-ticket"
              onClick={copyPromo}
              title="Click to copy promo code WELCOME10"
            >
              <span className="auth-coupon-label">CODE:</span>
              <span className="auth-coupon-code">WELCOME10</span>
            </button>
          </div>

          {/* Decorative Editorial Shopping Artwork */}
          <svg
            className="auth-offer-art"
            viewBox="0 0 180 170"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="96" cy="84" r="64" fill="rgba(255, 255, 255, 0.38)" />
            {/* Shopping Bag 1 */}
            <path d="M58 64h44l6 68H52l6-68z" fill="#ff527b" />
            <path d="M68 64c0-11 6-18 12-18s12 7 12 18" stroke="#c9234f" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M58 64h44l-2 12H60l-2-12z" fill="#ff3e6c" />
            {/* Shopping Bag 2 */}
            <path d="M96 76h38l5 56H91l5-56z" fill="#ff8f5c" />
            <path d="M105 76c0-9 5-15 10-15s10 6 10 15" stroke="#d95b2b" strokeWidth="3" strokeLinecap="round" />
            {/* Megaphone Accent */}
            <g transform="translate(36 24) rotate(-18)">
              <path d="M8 16l24-10v24L8 20v-4z" fill="#ffffff" stroke="#ff3e6c" strokeWidth="2" />
              <rect x="2" y="15" width="7" height="6" rx="2" fill="#ff3e6c" />
              <path d="M10 21l3 9h5l-2-8" fill="#282c3f" />
            </g>
            {/* Sparkles */}
            <path d="M138 38l2 6 6 2-6 2-2 6-2-6-6-2 6-2 2-6z" fill="#ff3e6c" opacity="0.85" />
            <circle cx="44" cy="112" r="3" fill="#ff7a48" opacity="0.7" />
          </svg>

          <div className="auth-offer-tc">*T&amp;C Applied | Limited Time Offer</div>
        </div>

        {/* Form Body */}
        <div className="auth-offer-body">
          <h1 className="auth-offer-title">
            <Link
              to="/login"
              state={location.state}
              className={`auth-mode-link ${!isRegister ? 'is-active' : ''}`}
            >
              Login
            </Link>
            <span className="auth-mode-or">or</span>
            <Link
              to="/register"
              state={location.state}
              className={`auth-mode-link ${isRegister ? 'is-active' : ''}`}
            >
              Signup
            </Link>
          </h1>

          <form onSubmit={submit} className="auth-offer-form" noValidate>
            {isRegister && (
              <div className="auth-input-box">
                <span className="auth-input-prefix" aria-hidden="true">
                  <User size={15} />
                </span>
                <input
                  id="auth-name"
                  type="text"
                  className="auth-offer-input"
                  placeholder="Full Name*"
                  value={form.name}
                  onChange={handleChange('name')}
                  autoComplete="name"
                  required
                />
              </div>
            )}

            <div className="auth-input-box">
              <span className="auth-input-prefix auth-gmail-prefix">
                <Mail size={14} aria-hidden="true" />
                <span>Gmail</span>
              </span>
              <input
                id="auth-email"
                type="email"
                className="auth-offer-input"
                placeholder="Enter your Gmail (name@gmail.com)*"
                value={form.email}
                onChange={handleChange('email')}
                autoComplete="email"
                required
              />
            </div>

            <div className="auth-input-box">
              <span className="auth-input-prefix" aria-hidden="true">
                <Lock size={15} />
              </span>
              <input
                id="auth-pass"
                type={showPass ? 'text' : 'password'}
                className="auth-offer-input"
                placeholder={isRegister ? 'Create Password (min. 6 chars)*' : 'Password*'}
                value={form.password}
                onChange={handleChange('password')}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                minLength={6}
                required
              />
              <button
                type="button"
                className="auth-pass-toggle"
                onClick={() => setShowPass(s => !s)}
                aria-label={showPass ? 'Hide password' : 'Show password'}
              >
                {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>

            <label className="auth-consent-row">
              <input
                type="checkbox"
                className="auth-consent-check"
                checked={agreed}
                onChange={e => {
                  setAgreed(e.target.checked);
                  if (err) setErr('');
                }}
              />
              <span>
                By continuing, I agree to the{' '}
                <button
                  type="button"
                  className="auth-pink-inline"
                  onClick={() => setPolicyModal('terms')}
                >
                  Terms of Use
                </button>{' '}
                &amp;{' '}
                <button
                  type="button"
                  className="auth-pink-inline"
                  onClick={() => setPolicyModal('privacy')}
                >
                  Privacy Policy
                </button>{' '}
                and I am above 18 years old.
              </span>
            </label>

            {err && (
              <div className="auth-offer-error" role="alert">
                {err}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className={`auth-continue-btn ${isReady ? 'is-ready' : ''}`}
            >
              {busy ? 'PLEASE WAIT...' : 'CONTINUE'}
            </button>
          </form>

          <div className="auth-help-row">
            Have trouble logging in?{' '}
            <button
              type="button"
              className="auth-pink-inline"
              onClick={() => setShowHelp(h => !h)}
            >
              Get help
            </button>
          </div>

          {showHelp && (
            <div className="auth-help-panel">
              <p>
                Use any registered Gmail/email and password (at least 6 characters). New here?{' '}
                <Link to="/register" className="auth-pink-inline">
                  Create an account
                </Link>
                .
              </p>
              <p style={{ marginTop: 6 }}>
                Need assistance? Visit{' '}
                <Link to="/services/contact" className="auth-pink-inline">
                  Client Support
                </Link>
                .
              </p>
            </div>
          )}
        </div>
      </div>

      {policyModal && (
        <div
          className="auth-policy-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-policy-title"
          onClick={() => setPolicyModal(null)}
        >
          <div className="auth-policy-dialog" onClick={e => e.stopPropagation()}>
            <div className="auth-policy-head">
              <h2 id="auth-policy-title">{POLICY_COPY[policyModal].title}</h2>
              <button
                type="button"
                className="auth-policy-close"
                onClick={() => setPolicyModal(null)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <ul className="auth-policy-list">
              {POLICY_COPY[policyModal].points.map(pt => (
                <li key={pt}>{pt}</li>
              ))}
            </ul>
            <button
              type="button"
              className="auth-continue-btn is-ready"
              onClick={() => {
                setAgreed(true);
                setPolicyModal(null);
              }}
            >
              I UNDERSTAND
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
