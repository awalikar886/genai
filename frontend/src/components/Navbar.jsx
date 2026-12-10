import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Menu,
  X,
  ShoppingBag,
  Volume2,
  VolumeX,
  Search,
  Heart,
  User,
  Shield,
  ArrowUpRight,
  Sun,
  Moon,
} from 'lucide-react';
import { useStore } from '../store.jsx';
import { api } from '../api.js';
import { archiveAudio } from '../utils/audio.js';

export default function Navbar({ onOpenSearch }) {
  const { user, logout, cart, wishlist, setBagOpen, soundEnabled, toggleSound, theme, toggleTheme } = useStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [categories, setCategories] = useState([]);
  const nav = useNavigate();
  const location = useLocation();

  const cartCount = cart.reduce((s, i) => s + i.qty, 0);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = e => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  useEffect(() => {
    api('/products/categories')
      .then(setCategories)
      .catch(() => {});
  }, []);

  const handleLinkClick = () => {
    archiveAudio.playTone(480, 0.07, 0.025);
    setMenuOpen(false);
  };

  return (
    <>
      <header className={`floating-nav ${scrolled || location.pathname !== '/' ? 'scrolled' : ''}`}>
        {/* Left Cluster: Hamburger Menu & Search */}
        <div className="nav-cluster nav-cluster-left">
          <button
            type="button"
            className="glass-pill-btn glass-mobile-icon"
            onClick={() => {
              archiveAudio.playTone(440, 0.07, 0.025);
              setMenuOpen(true);
            }}
            aria-label="Open Navigation Menu"
          >
            <Menu size={16} strokeWidth={1.75} />
            <span className="hide-mobile">Menu</span>
          </button>

          <button
            type="button"
            className="glass-pill-btn glass-icon-btn"
            onClick={() => {
              archiveAudio.playTone(520, 0.07, 0.025);
              onOpenSearch();
            }}
            aria-label="Search Archive"
            title="Search Archive"
          >
            <Search size={16} strokeWidth={1.75} />
          </button>
        </div>

        {/* Center Brand Identity */}
        <Link to="/" className="nav-brand-center" onClick={handleLinkClick}>
          <span className="nav-brand-title">THE HOX</span>
          <span className="nav-brand-sub">ATELIER EDITION</span>
        </Link>

        {/* Right Cluster: Theme Mode, Sound Toggle, Account/Wishlist, Bag */}
        <div className="nav-cluster nav-cluster-right">
          <button
            type="button"
            className="glass-pill-btn glass-mobile-icon"
            onClick={() => {
              archiveAudio.playTone(540, 0.08, 0.025);
              toggleTheme();
            }}
            aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {theme === 'dark' ? <Sun size={15} strokeWidth={1.75} /> : <Moon size={15} strokeWidth={1.75} />}
            <span className="hide-mobile">{theme === 'dark' ? 'Light' : 'Dark'}</span>
          </button>

          <button
            type="button"
            className="glass-pill-btn glass-mobile-icon"
            onClick={toggleSound}
            aria-label={soundEnabled ? 'Mute Boutique Audio' : 'Enable Boutique Audio'}
            title={soundEnabled ? 'Mute Soundscape' : 'Play Boutique Soundscape'}
          >
            {soundEnabled ? <Volume2 size={15} strokeWidth={1.75} /> : <VolumeX size={15} strokeWidth={1.75} />}
            <span className={`sound-bars hide-mobile ${soundEnabled ? 'active' : ''}`} aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
          </button>

          <Link
            to="/wishlist"
            className="glass-pill-btn glass-icon-btn hide-mobile"
            aria-label="Saved Wishlist"
            title="Saved Wishlist"
          >
            <Heart size={16} strokeWidth={1.75} />
            {wishlist.length > 0 && <span className="nav-badge-count">{wishlist.length}</span>}
          </Link>

          <Link
            to={user ? '/account' : '/login'}
            className="glass-pill-btn glass-icon-btn hide-xs"
            aria-label={user ? 'Customer Account' : 'Sign In'}
            title={user ? `Account (${user.name})` : 'Sign In'}
          >
            <User size={16} strokeWidth={1.75} />
          </Link>

          <button
            type="button"
            className="glass-pill-btn glass-icon-btn"
            onClick={() => {
              archiveAudio.playTone(620, 0.08, 0.03);
              setBagOpen(true);
            }}
            aria-label="Open Shopping Bag"
            title="Shopping Bag"
          >
            <ShoppingBag size={16} strokeWidth={1.75} />
            {cartCount > 0 && <span className="nav-badge-count">{cartCount}</span>}
          </button>
        </div>
      </header>

      {/* Fullscreen Editorial Menu Drawer */}
      {menuOpen && (
        <div className="menu-overlay" role="dialog" aria-modal="true" aria-label="Main Menu">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="editorial-eyebrow" style={{ margin: 0 }}>
              THE HOX — INDEX
            </span>
            <button
              type="button"
              className="glass-pill-btn"
              onClick={() => setMenuOpen(false)}
              aria-label="Close Menu"
            >
              <X size={16} />
              <span>Close</span>
            </button>
          </div>

          <div className="menu-grid">
            <nav className="menu-nav-list">
              <Link to="/" className="menu-nav-link" onClick={handleLinkClick}>
                <span className="menu-nav-index">01</span>
                <span>Atelier Showroom</span>
              </Link>
              <Link to="/collection" className="menu-nav-link" onClick={handleLinkClick}>
                <span className="menu-nav-index">02</span>
                <span>All Collections</span>
              </Link>
              <Link to="/search" className="menu-nav-link" onClick={handleLinkClick}>
                <span className="menu-nav-index">03</span>
                <span>Search Archive</span>
              </Link>
              <Link to="/wishlist" className="menu-nav-link" onClick={handleLinkClick}>
                <span className="menu-nav-index">04</span>
                <span>Saved Pieces ({wishlist.length})</span>
              </Link>
              <Link to="/cart" className="menu-nav-link" onClick={handleLinkClick}>
                <span className="menu-nav-index">05</span>
                <span>Shopping Bag ({cartCount})</span>
              </Link>
              <Link to={user ? '/orders' : '/login'} className="menu-nav-link" onClick={handleLinkClick}>
                <span className="menu-nav-index">06</span>
                <span>{user ? 'Orders & Account' : 'Client Sign In'}</span>
              </Link>
              {user?.role === 'admin' && (
                <Link to="/admin" className="menu-nav-link" onClick={handleLinkClick}>
                  <span className="menu-nav-index">07</span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                    Atelier Admin <Shield size={24} />
                  </span>
                </Link>
              )}
            </nav>

            <div className="menu-aside">
              <div>
                <span className="editorial-eyebrow">Curated Categories</span>
                <div className="menu-cat-chips">
                  <Link to="/collection" className="menu-cat-chip" onClick={handleLinkClick}>
                    View All
                  </Link>
                  {categories.map(cat => (
                    <Link
                      key={cat}
                      to={`/collection?category=${encodeURIComponent(cat)}`}
                      className="menu-cat-chip"
                      onClick={handleLinkClick}
                    >
                      {cat}
                    </Link>
                  ))}
                </div>
              </div>

              <div>
                <span className="editorial-eyebrow">Client Session</span>
                {user ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div style={{ color: 'var(--cream)', fontSize: 15 }}>
                      Signed in as <strong>{user.name}</strong> ({user.email})
                    </div>
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn-luxury-outline"
                        onClick={() => {
                          setMenuOpen(false);
                          nav('/account');
                        }}
                      >
                        Account <ArrowUpRight size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn-luxury-outline"
                        onClick={() => {
                          logout();
                          setMenuOpen(false);
                          nav('/');
                        }}
                      >
                        Sign Out
                      </button>
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <Link to="/login" className="btn-luxury-primary" onClick={handleLinkClick}>
                      Sign In
                    </Link>
                    <Link to="/register" className="btn-luxury-outline" onClick={handleLinkClick}>
                      Create Account
                    </Link>
                  </div>
                )}
              </div>

              <div>
                <span className="editorial-eyebrow">Display Mode</span>
                <button
                  type="button"
                  className="btn-luxury-outline"
                  onClick={() => {
                    archiveAudio.playTone(540, 0.08, 0.025);
                    toggleTheme();
                  }}
                >
                  {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
                  <span>{theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</span>
                </button>
              </div>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontFamily: 'var(--font-mono)',
              fontSize: 11,
              color: 'var(--text-muted)',
              flexWrap: 'wrap',
              gap: 12,
            }}
          >
            <span>THE HOX FLAGSHIP SHOWROOM</span>
            <span>EXPRESS DISPATCH · CODE WELCOME10 FOR 10% OFF</span>
          </div>
        </div>
      )}
    </>
  );
}
