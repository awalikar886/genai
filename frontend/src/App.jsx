import { useState, useEffect } from 'react';
import { Routes, Route, Link, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { useStore } from './store.jsx';
import Shop from './pages/Shop.jsx';
import Product from './pages/Product.jsx';
import Cart from './pages/Cart.jsx';
import Orders from './pages/Orders.jsx';
import Auth from './pages/Auth.jsx';
import Admin from './pages/Admin.jsx';
import Chat from './components/Chat.jsx';

const SEARCH_HINTS = ['Search for "T-Shirt"', 'Search for "Jackets"', 'Search for "Sneakers"', 'Search for "Dresses"', 'Search for "Smartwatch"'];

export default function App() {
  const { user, logout, cart, wishlist, toast } = useStore();
  const nav = useNavigate();
  const location = useLocation();

  const [searchHintIndex, setSearchHintIndex] = useState(0);
  const [navSearch, setNavSearch] = useState('');
  const [showPromo, setShowPromo] = useState(true);

  const cartCount = cart.reduce((s, i) => s + i.qty, 0);
  const wishlistCount = wishlist.length;

  // Rotating placeholder search hint
  useEffect(() => {
    const timer = setInterval(() => {
      setSearchHintIndex(prev => (prev + 1) % SEARCH_HINTS.length);
    }, 3200);
    return () => clearInterval(timer);
  }, []);

  const handleSearchSubmit = e => {
    e.preventDefault();
    if (navSearch.trim()) {
      nav(`/?q=${encodeURIComponent(navSearch.trim())}`);
    } else {
      nav('/');
    }
  };

  const isCartPage = location.pathname === '/cart';

  return (
    <div className="app-shell">
      {/* Toast Notification */}
      {toast && (
        <div className="toast-bubble">
          <span>{toast.type === 'success' ? '✓' : 'ℹ'}</span>
          <span>{toast.message}</span>
        </div>
      )}

      {/* Sticky Header Stack */}
      <header className="top-header-stack">
        {/* 1. App Promo Strip */}
        {showPromo && (
          <div className="promo-strip">
            <div className="promo-strip-text">
              <span className="promo-badge">NEW</span>
              <span>60 min delivery • Instant refunds | Get ₹200 off on first 3 orders</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <button className="promo-btn" onClick={() => alert('Download the Slikk Mobile App from Play Store & iOS App Store!')}>
                Download App
              </button>
              <button
                onClick={() => setShowPromo(false)}
                style={{ color: '#fff', fontSize: 14, opacity: 0.7, padding: '0 4px' }}
                aria-label="Dismiss banner"
              >
                ✕
              </button>
            </div>
          </div>
        )}

        {/* 2. Ice Blue Benefit Marquee */}
        <div className="marquee-container" aria-hidden="true">
          <div className="marquee-content">
            <span className="marquee-item">⚡ 60-MIN EXPRESS DELIVERY</span>
            <span className="marquee-item">•</span>
            <span className="marquee-item">👕 TRY & BUY AT HOME</span>
            <span className="marquee-item">•</span>
            <span className="marquee-item">🔄 INSTANT RETURNS & REFUNDS</span>
            <span className="marquee-item">•</span>
            <span className="marquee-item">💯 100% AUTHENTIC BRANDS</span>
            <span className="marquee-item">•</span>
            <span className="marquee-item">⚡ 60-MIN EXPRESS DELIVERY</span>
            <span className="marquee-item">•</span>
            <span className="marquee-item">👕 TRY & BUY AT HOME</span>
            <span className="marquee-item">•</span>
            <span className="marquee-item">🔄 INSTANT RETURNS & REFUNDS</span>
            <span className="marquee-item">•</span>
            <span className="marquee-item">💯 100% AUTHENTIC BRANDS</span>
          </div>
        </div>

        {/* 3. Primary Navigation Bar */}
        <div className="primary-nav">
          <div className="header-left">
            <Link to="/" className="brand-badge">
              <div className="brand-logo-tile">S</div>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontWeight: 800, fontSize: 18, letterSpacing: '-0.03em', lineHeight: 1 }}>SliKK</span>
                <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: '0.12em', color: 'var(--slikk-maroon)', textTransform: 'uppercase' }}>CLUB</span>
              </div>
            </Link>

            <div className="delivery-pill">
              <span className="bolt">⚡</span>
              <span>60 Mins Delivery</span>
            </div>
          </div>

          {/* Search Bar with rotating hint + Amber TRY & BUY pill */}
          <form className="header-search-wrap" onSubmit={handleSearchSubmit}>
            <span className="search-icon-left">🔍</span>
            <input
              type="search"
              className="header-search-input"
              placeholder={SEARCH_HINTS[searchHintIndex]}
              value={navSearch}
              onChange={e => setNavSearch(e.target.value)}
            />
            <button
              type="button"
              className="amber-action-pill"
              onClick={() => nav('/?try=true')}
              title="Experience Try & Buy on eligible items"
            >
              <span>TRY & BUY</span>
              <span style={{ fontSize: 10 }}>⚡</span>
            </button>
          </form>

          {/* Header Action Controls */}
          <div className="header-right">
            {/* Wishlist Shortcut */}
            <Link to="/?view=wishlist" className="header-action-btn" title="Saved items" aria-label="Wishlist">
              <span>🤍</span>
              {wishlistCount > 0 && <span className="header-badge-count">{wishlistCount}</span>}
            </Link>

            {/* Cart Shortcut */}
            <Link to="/cart" className="header-action-btn" title="Shopping Bag" aria-label="Cart">
              <span>🛍️</span>
              {cartCount > 0 && <span className="header-badge-count">{cartCount}</span>}
            </Link>

            {/* Admin Link if role === admin */}
            {user?.role === 'admin' && (
              <Link to="/admin" className="user-pill-btn" style={{ background: '#0a090a', color: '#fff' }}>
                ⚙️ Admin
              </Link>
            )}

            {/* User Account / Auth */}
            {user ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Link to="/orders" className="user-pill-btn" title="View my orders">
                  <span>👤 {user.name.split(' ')[0]}</span>
                </Link>
                <button
                  onClick={() => {
                    logout();
                    nav('/');
                  }}
                  className="user-pill-btn"
                  style={{ padding: '6px 10px', color: 'var(--slikk-text-muted)' }}
                  title="Sign out"
                >
                  Logout
                </button>
              </div>
            ) : (
              <Link to="/login" className="user-pill-btn">
                <span>Login</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Main Routed Content */}
      <main className="main-content">
        <Routes>
          <Route path="/" element={<Shop navSearch={navSearch} />} />
          <Route path="/product/:id" element={<Product />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/orders" element={user ? <Orders /> : <Navigate to="/login" />} />
          <Route path="/login" element={<Auth mode="login" />} />
          <Route path="/register" element={<Auth mode="register" />} />
          <Route path="/admin" element={user?.role === 'admin' ? <Admin /> : <Navigate to="/login" />} />
          <Route
            path="*"
            element={
              <div style={{ textAlign: 'center', padding: '60px 20px' }}>
                <h2>Page Not Found</h2>
                <p className="muted">The page you are looking for does not exist.</p>
                <Link to="/" className="hero-btn" style={{ margin: '16px auto 0' }}>
                  Return to Shop
                </Link>
              </div>
            }
          />
        </Routes>
      </main>

      {/* Floating Cart Capsule (Observed in Slikk Reference) */}
      {!isCartPage && cartCount > 0 && (
        <Link to="/cart" className="floating-cart-pill" aria-label="View Shopping Bag">
          {cart[cart.length - 1]?.image && (
            <img src={cart[cart.length - 1].image} alt="" />
          )}
          <span>View Bag • {cartCount} {cartCount === 1 ? 'item' : 'items'}</span>
          <span>→</span>
        </Link>
      )}

      {/* Trust Badges Strip */}
      <section className="trust-strip">
        <div className="trust-item">
          <div className="trust-icon-circle">⚡</div>
          <div>
            <h4 className="trust-item-title">60-Min Delivery</h4>
            <p className="trust-item-sub">Hyper-fast doorstep express</p>
          </div>
        </div>
        <div className="trust-item">
          <div className="trust-icon-circle">👕</div>
          <div>
            <h4 className="trust-item-title">Try & Buy</h4>
            <p className="trust-item-sub">Pay only for what you keep</p>
          </div>
        </div>
        <div className="trust-item">
          <div className="trust-icon-circle">🛡️</div>
          <div>
            <h4 className="trust-item-title">100% Genuine</h4>
            <p className="trust-item-sub">Direct from authentic brands</p>
          </div>
        </div>
        <div className="trust-item">
          <div className="trust-icon-circle">🔄</div>
          <div>
            <h4 className="trust-item-title">7-Day Easy Return</h4>
            <p className="trust-item-sub">Instant hassle-free refunds</p>
          </div>
        </div>
      </section>

      {/* Slikk All-Black Modern Footer */}
      <footer className="slikk-footer">
        <div className="footer-grid">
          <div className="footer-col">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
              <div className="brand-logo-tile" style={{ width: 32, height: 32, fontSize: 16 }}>S</div>
              <span style={{ fontWeight: 800, fontSize: 20, letterSpacing: '-0.02em' }}>SliKK CLUB</span>
            </div>
            <p style={{ fontSize: 13, color: '#9ca3af', lineHeight: 1.6, maxWidth: 360, margin: '0 0 16px' }}>
              India's premier 60-minute quick-commerce fashion platform. Bringing trending styles, streetwear, and lifestyle essentials to your doorstep.
            </p>
            <div style={{ display: 'flex', gap: 10 }}>
              <span style={{ background: '#27272a', padding: '6px 12px', borderRadius: 9999, fontSize: 11, fontWeight: 700 }}>
                📱 iOS & Android Ready
              </span>
              <span style={{ background: '#27272a', padding: '6px 12px', borderRadius: 9999, fontSize: 11, fontWeight: 700 }}>
                🔒 256-Bit SSL Checkout
              </span>
            </div>
          </div>

          <div className="footer-col">
            <h4>Quick Links</h4>
            <ul className="footer-links">
              <li><Link to="/">Shop All Products</Link></li>
              <li><Link to="/orders">Track My Orders</Link></li>
              <li><Link to="/cart">My Shopping Bag</Link></li>
              <li><Link to="/?try=true">Try & Buy Program</Link></li>
            </ul>
          </div>

          <div className="footer-col">
            <h4>Customer Care</h4>
            <ul className="footer-links">
              <li><span>60-Min Delivery Hubs</span></li>
              <li><span>Return & Refund Policy</span></li>
              <li><span>Contact: care@slikk.club</span></li>
              <li><span>Standard COD Terms</span></li>
            </ul>
          </div>

          <div className="footer-col footer-newsletter">
            <h4>Stay In The Loop</h4>
            <p style={{ fontSize: 12, color: '#9ca3af', margin: '0 0 10px' }}>
              Subscribe to get exclusive drops, secret discount vouchers, and new launch alerts.
            </p>
            <form onSubmit={e => { e.preventDefault(); alert('Subscribed to Slikk VIP club!'); }} style={{ display: 'flex', gap: 6 }}>
              <input type="email" placeholder="Enter email address" required style={{ fontSize: 12 }} />
              <button type="submit" style={{ background: '#fff', color: '#000', borderRadius: 9999, padding: '0 16px', fontWeight: 700, fontSize: 12 }}>
                Join
              </button>
            </form>
          </div>
        </div>

        <div className="footer-bottom-bar">
          <div>© {new Date().getFullYear()} SLIKSYNC TECHNOLOGIES. All Rights Reserved.</div>
          <div style={{ display: 'flex', gap: 16 }}>
            <span>Privacy Policy</span>
            <span>Terms of Service</span>
            <span>Security</span>
          </div>
        </div>
      </footer>

      {/* Floating AI Concierge Chatbot */}
      <Chat />
    </div>
  );
}
