import { Routes, Route, Link, Navigate, useNavigate } from 'react-router-dom';
import { useStore } from './store.jsx';
import Shop from './pages/Shop.jsx';
import Product from './pages/Product.jsx';
import Cart from './pages/Cart.jsx';
import Orders from './pages/Orders.jsx';
import Auth from './pages/Auth.jsx';
import Admin from './pages/Admin.jsx';
import Chat from './components/Chat.jsx';
export default function App() {
  const { user, logout, cart } = useStore(); const nav = useNavigate();
  const count = cart.reduce((s, i) => s + i.qty, 0);
  return (<>
    <header className="nav">
      <Link to="/" className="logo">🛍️ ShopAI</Link>
      <nav>
        <Link to="/">Shop</Link>
        <Link to="/cart">Cart{count > 0 && <span className="badge">{count}</span>}</Link>
        {user && <Link to="/orders">My Orders</Link>}
        {user?.role === 'admin' && <Link to="/admin">Admin</Link>}
        {user ? <><span className="muted">Hi, {user.name.split(' ')[0]}</span><button className="ghost" onClick={() => { logout(); nav('/'); }}>Logout</button></>
          : <><Link to="/login">Login</Link><Link to="/register" className="btn-link">Register</Link></>}
      </nav>
    </header>
    <main className="container">
      <Routes>
        <Route path="/" element={<Shop />} />
        <Route path="/product/:id" element={<Product />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/orders" element={user ? <Orders /> : <Navigate to="/login" />} />
        <Route path="/login" element={<Auth mode="login" />} />
        <Route path="/register" element={<Auth mode="register" />} />
        <Route path="/admin" element={user?.role === 'admin' ? <Admin /> : <Navigate to="/login" />} />
        <Route path="*" element={<p>Page not found.</p>} />
      </Routes>
    </main>
    <Chat />
  </>);
}
