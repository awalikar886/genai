import { createContext, useContext, useState, useEffect } from 'react';
const Ctx = createContext();
export const useStore = () => useContext(Ctx);
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
export function StoreProvider({ children }) {
  const [user, setUser] = useState(load('user', null));
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [cart, setCart] = useState(load('cart', []));
  useEffect(() => localStorage.setItem('cart', JSON.stringify(cart)), [cart]);
  const login = d => { setUser(d.user); setToken(d.token); localStorage.setItem('user', JSON.stringify(d.user)); localStorage.setItem('token', d.token); };
  const logout = () => { setUser(null); setToken(null); localStorage.removeItem('user'); localStorage.removeItem('token'); };
  const add = (p, qty = 1) => setCart(c => {
    const i = c.find(x => x._id === p._id);
    if (i) return c.map(x => x._id === p._id ? { ...x, qty: Math.min(x.qty + qty, p.stock ?? 99) } : x);
    return [...c, { _id: p._id, name: p.name, price: p.price, image: p.image, stock: p.stock ?? 99, qty }];
  });
  const setQty = (id, qty) => setCart(c => c.map(x => x._id === id ? { ...x, qty: Math.min(qty, x.stock) } : x).filter(x => x.qty > 0));
  const clear = () => setCart([]);
  return <Ctx.Provider value={{ user, token, login, logout, cart, add, setQty, clear }}>{children}</Ctx.Provider>;
}
