import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { ShoppingBag, Search, Heart, User } from 'lucide-react';
import { useStore } from '../store.jsx';
import { archiveAudio } from '../utils/audio.js';

export default function Navbar({ onOpenSearch }) {
  const { user, logout, cart, wishlist, setBagOpen } = useStore();
  const [profileOpen, setProfileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const profileRef = useRef(null);
  const nav = useNavigate();
  const location = useLocation();

  const cartCount = cart.reduce((s, i) => s + i.qty, 0);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setProfileOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!profileOpen) return undefined;
    const onPointerDown = e => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    const onKeyDown = e => {
      if (e.key === 'Escape') setProfileOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [profileOpen]);

  const navigateFromProfile = path => {
    archiveAudio.playTone(480, 0.06, 0.02);
    setProfileOpen(false);
    nav(path);
  };

  return (
    <header className={`floating-nav ${scrolled || location.pathname !== '/' ? 'scrolled' : ''}`}>
      {/* Left Cluster: Search */}
      <div className="nav-cluster nav-cluster-left">
        <button
          type="button"
          className="glass-pill-btn glass-icon-btn"
          onClick={() => {
            archiveAudio.playTone(520, 0.07, 0.025);
            setProfileOpen(false);
            onOpenSearch();
          }}
          aria-label="Search Archive"
          title="Search Archive"
        >
          <Search size={16} strokeWidth={1.75} />
        </button>
      </div>

      {/* Center Brand Identity */}
      <Link
        to="/"
        className="nav-brand-center"
        onClick={() => {
          archiveAudio.playTone(480, 0.07, 0.025);
          setProfileOpen(false);
        }}
      >
        <span className="nav-brand-title">THE HOX</span>
        <span className="nav-brand-sub">ATELIER EDITION</span>
      </Link>

      {/* Right Cluster: Wishlist, Profile Dropdown, Shopping Bag */}
      <div className="nav-cluster nav-cluster-right">
        <Link
          to="/wishlist"
          className="glass-pill-btn glass-icon-btn"
          aria-label="Saved Wishlist"
          title="Saved Wishlist"
          onClick={() => setProfileOpen(false)}
        >
          <Heart size={16} strokeWidth={1.75} />
          {wishlist.length > 0 && <span className="nav-badge-count">{wishlist.length}</span>}
        </Link>

        <div className="nav-profile-wrap" ref={profileRef}>
          <button
            type="button"
            className={`glass-pill-btn glass-icon-btn ${profileOpen ? 'is-active' : ''}`}
            onClick={() => {
              archiveAudio.playTone(500, 0.06, 0.02);
              setProfileOpen(o => !o);
            }}
            aria-label={user ? `Account menu (${user.name})` : 'Account menu'}
            aria-expanded={profileOpen}
            aria-haspopup="menu"
            title={user ? `Account (${user.name})` : 'Account'}
          >
            <User size={16} strokeWidth={1.75} />
          </button>

          <div
            className={`nav-profile-dropdown ${profileOpen ? 'is-open' : ''}`}
            role="menu"
            aria-label="Account menu"
            aria-hidden={!profileOpen}
          >
            {/* Welcome Section */}
            <div className="profile-dd-welcome">
              <div className="profile-dd-title">
                {user ? `Welcome, ${user.name.split(' ')[0]}` : 'Welcome'}
              </div>
              <div className="profile-dd-sub">
                {user ? user.email : 'To access your account and manage your orders'}
              </div>
              {!user && (
                <button
                  type="button"
                  className="profile-dd-auth-btn"
                  tabIndex={profileOpen ? 0 : -1}
                  onClick={() => navigateFromProfile('/login')}
                >
                  LOGIN / SIGNUP
                </button>
              )}
            </div>

            <div className="profile-dd-divider" />

            {/* First Menu Section */}
            <div className="profile-dd-section">
              <button
                type="button"
                className="profile-dd-item"
                role="menuitem"
                tabIndex={profileOpen ? 0 : -1}
                onClick={() => navigateFromProfile('/orders')}
              >
                <span>Orders</span>
              </button>
              <button
                type="button"
                className="profile-dd-item"
                role="menuitem"
                tabIndex={profileOpen ? 0 : -1}
                onClick={() => navigateFromProfile('/wishlist')}
              >
                <span>Wishlist</span>
                {wishlist.length > 0 && <span className="profile-dd-count">{wishlist.length}</span>}
              </button>
              <button
                type="button"
                className="profile-dd-item"
                role="menuitem"
                tabIndex={profileOpen ? 0 : -1}
                onClick={() => navigateFromProfile('/services/gift-cards')}
              >
                <span>Gift Cards</span>
              </button>
              <button
                type="button"
                className="profile-dd-item"
                role="menuitem"
                tabIndex={profileOpen ? 0 : -1}
                onClick={() => navigateFromProfile('/services/contact')}
              >
                <span>Contact Us</span>
              </button>
              <button
                type="button"
                className="profile-dd-item"
                role="menuitem"
                tabIndex={profileOpen ? 0 : -1}
                onClick={() => navigateFromProfile('/services/membership')}
              >
                <span>Atelier Circle</span>
                <span className="profile-dd-badge">New</span>
              </button>
            </div>

            <div className="profile-dd-divider" />

            {/* Second Menu Section */}
            <div className="profile-dd-section">
              <button
                type="button"
                className="profile-dd-item"
                role="menuitem"
                tabIndex={profileOpen ? 0 : -1}
                onClick={() => navigateFromProfile('/account')}
              >
                <span>My Account</span>
              </button>
              <button
                type="button"
                className="profile-dd-item"
                role="menuitem"
                tabIndex={profileOpen ? 0 : -1}
                onClick={() => navigateFromProfile('/account?tab=coupons')}
              >
                <span>Coupons</span>
              </button>
              <button
                type="button"
                className="profile-dd-item"
                role="menuitem"
                tabIndex={profileOpen ? 0 : -1}
                onClick={() => navigateFromProfile('/account?tab=cards')}
              >
                <span>Saved Cards</span>
              </button>
              <button
                type="button"
                className="profile-dd-item"
                role="menuitem"
                tabIndex={profileOpen ? 0 : -1}
                onClick={() => navigateFromProfile('/account?tab=addresses')}
              >
                <span>Saved Addresses</span>
              </button>
              <button
                type="button"
                className="profile-dd-item"
                role="menuitem"
                tabIndex={profileOpen ? 0 : -1}
                onClick={() => navigateFromProfile('/account?tab=settings')}
              >
                <span>Account Settings</span>
              </button>
              {user?.role === 'admin' && (
                <button
                  type="button"
                  className="profile-dd-item"
                  role="menuitem"
                  tabIndex={profileOpen ? 0 : -1}
                  onClick={() => navigateFromProfile('/admin')}
                >
                  <span>Atelier Admin</span>
                </button>
              )}
              {user && (
                <button
                  type="button"
                  className="profile-dd-item profile-dd-logout"
                  role="menuitem"
                  tabIndex={profileOpen ? 0 : -1}
                  onClick={() => {
                    logout();
                    navigateFromProfile('/');
                  }}
                >
                  <span>Logout</span>
                </button>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          className="glass-pill-btn glass-icon-btn"
          onClick={() => {
            archiveAudio.playTone(620, 0.08, 0.03);
            setProfileOpen(false);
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
  );
}
