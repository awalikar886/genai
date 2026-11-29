import { createContext, useContext, useState, useEffect } from 'react';

const Ctx = createContext();
export const useStore = () => useContext(Ctx);

const load = (k, d) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? d;
  } catch {
    return d;
  }
};

export function StoreProvider({ children }) {
  const [user, setUser] = useState(load('user', null));
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [cart, setCart] = useState(load('cart', []));
  const [wishlist, setWishlist] = useState(load('wishlist', []));
  const [toast, setToast] = useState(null);

  useEffect(() => {
    localStorage.setItem('cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem('wishlist', JSON.stringify(wishlist));
  }, [wishlist]);

  const showToast = (message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const login = d => {
    setUser(d.user);
    setToken(d.token);
    localStorage.setItem('user', JSON.stringify(d.user));
    localStorage.setItem('token', d.token);
    showToast(`Welcome back, ${d.user.name}!`, 'success');
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    showToast('Logged out successfully', 'info');
  };

  const add = (p, qty = 1) => {
    setCart(c => {
      const i = c.find(x => x._id === p._id);
      if (i) {
        return c.map(x => x._id === p._id ? { ...x, qty: Math.min(x.qty + qty, p.stock ?? 99) } : x);
      }
      return [...c, {
        _id: p._id,
        name: p.name,
        category: p.category,
        price: p.price,
        image: p.image,
        stock: p.stock ?? 99,
        qty
      }];
    });
    showToast(`Added "${p.name}" to Bag`, 'success');
  };

  const setQty = (id, qty) => {
    setCart(c => c.map(x => x._id === id ? { ...x, qty: Math.min(qty, x.stock) } : x).filter(x => x.qty > 0));
  };

  const clear = () => setCart([]);

  const toggleWishlist = p => {
    setWishlist(w => {
      const exists = w.some(x => x._id === p._id);
      if (exists) {
        showToast(`Removed from Wishlist`, 'info');
        return w.filter(x => x._id !== p._id);
      } else {
        showToast(`Saved to Wishlist`, 'success');
        return [...w, p];
      }
    });
  };

  const isInWishlist = id => wishlist.some(x => x._id === id);

  return (
    <Ctx.Provider value={{
      user,
      token,
      login,
      logout,
      cart,
      add,
      setQty,
      clear,
      wishlist,
      toggleWishlist,
      isInWishlist,
      toast,
      showToast
    }}>
      {children}
    </Ctx.Provider>
  );
}
