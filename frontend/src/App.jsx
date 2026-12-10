import { useState } from 'react';
import { Routes, Route, Link, Navigate } from 'react-router-dom';
import { useStore } from './store.jsx';
import Navbar from './components/Navbar.jsx';
import BagDrawer from './components/BagDrawer.jsx';
import SearchOverlay from './components/SearchOverlay.jsx';
import Chat from './components/Chat.jsx';
import Home from './pages/Home.jsx';
import Collection from './pages/Collection.jsx';
import Product from './pages/Product.jsx';
import Cart from './pages/Cart.jsx';
import Checkout from './pages/Checkout.jsx';
import Orders from './pages/Orders.jsx';
import Auth from './pages/Auth.jsx';
import Admin from './pages/Admin.jsx';
import Services from './pages/Services.jsx';

export default function App() {
  const { user, toast } = useStore();
  const [searchOpen, setSearchOpen] = useState(false);

  return (
    <div className="archive-shell">
      {/* Toast Notification */}
      {toast && (
        <div className="archive-toast" role="status" aria-live="polite">
          <span>{toast.type === 'success' ? '◆' : '•'}</span>
          <span>{toast.message}</span>
        </div>
      )}

      {/* Floating Minimalist Navigation */}
      <Navbar onOpenSearch={() => setSearchOpen(true)} />

      {/* Instant Search Overlay */}
      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />

      {/* Slide-over Shopping Bag Drawer */}
      <BagDrawer />

      {/* Main Routed Content */}
      <main className="archive-main">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/collection" element={<Collection mode="collection" />} />
          <Route path="/search" element={<Collection mode="search" />} />
          <Route path="/wishlist" element={<Collection mode="wishlist" />} />
          <Route path="/product/:id" element={<Product />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/orders" element={user ? <Orders /> : <Navigate to="/login" />} />
          <Route path="/account" element={user ? <Orders /> : <Navigate to="/login" />} />
          <Route path="/services/:topic" element={<Services />} />
          <Route path="/login" element={<Auth mode="login" />} />
          <Route path="/register" element={<Auth mode="register" />} />
          <Route path="/admin" element={user?.role === 'admin' ? <Admin /> : <Navigate to="/login" />} />
          <Route
            path="*"
            element={
              <div className="page-shell" style={{ textAlign: 'center', paddingTop: 150 }}>
                <span className="editorial-eyebrow">404 · Gallery Wing Missing</span>
                <h1 style={{ fontFamily: 'var(--font-editorial)', fontSize: 44, margin: '8px 0 14px' }}>
                  Page Not Found
                </h1>
                <p style={{ color: 'var(--text-muted)', marginBottom: 24 }}>
                  The requested archive gallery could not be located.
                </p>
                <Link to="/" className="btn-luxury-primary">
                  Return to Showroom
                </Link>
              </div>
            }
          />
        </Routes>
      </main>

      {/* Architectural Dark Footer */}
      <footer className="archive-footer">
        <div className="archive-footer-grid">
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 18, letterSpacing: '0.24em', color: 'var(--cream)' }}>
              THE HOX
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.65, maxWidth: 340, margin: '14px 0 0' }}>
              Contemporary luxury fashion boutique with interactive product inspection, real-time inventory, and HOX AI styling concierge.
            </p>
          </div>

          <div>
            <h4>Showroom</h4>
            <ul>
              <li><Link to="/">3D Boutique</Link></li>
              <li><Link to="/collection">All Collections</Link></li>
              <li><Link to="/search">Search Archive</Link></li>
              <li><Link to="/wishlist">Saved Pieces</Link></li>
            </ul>
          </div>

          <div>
            <h4>Client Services</h4>
            <ul>
              <li><Link to="/cart">Shopping Bag</Link></li>
              <li><Link to="/checkout">Checkout</Link></li>
              <li><Link to={user ? '/orders' : '/login'}>Order Tracking</Link></li>
              <li><Link to={user ? '/account' : '/register'}>Client Account</Link></li>
            </ul>
          </div>

          <div>
            <h4>Atelier Policy</h4>
            <ul>
              <li>Complimentary shipping above ₹499</li>
              <li>7-Day Return &amp; Exchange Window</li>
              <li>Cash / Pay on Delivery Supported</li>
              <li>Promo Code: WELCOME10</li>
            </ul>
          </div>
        </div>

        <div className="archive-footer-bottom">
          <span>© {new Date().getFullYear()} THE HOX ATELIER. ALL RIGHTS RESERVED.</span>
          <span>CONTEMPORARY APPAREL · STUDIO INSPECTION</span>
        </div>
      </footer>

      {/* Floating Archive AI Concierge */}
      <Chat />
    </div>
  );
}
