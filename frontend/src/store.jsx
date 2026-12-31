import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { archiveAudio } from './utils/audio.js';

const Ctx = createContext();
export const useStore = () => useContext(Ctx);

const load = (k, d) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? d;
  } catch {
    return d;
  }
};

export const ARCHIVE_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
export const ARCHIVE_COLORS = [
  { name: 'Obsidian', hex: '#141414' },
  { name: 'Warm Umber', hex: '#78543B' },
  { name: 'Raw Cream', hex: '#F3EDE3' },
  { name: 'Sandstone', hex: '#D6C5AE' },
];

const makeKey = (id, size = 'M', color = 'Obsidian') => `${id}__${size}__${color}`;

export function StoreProvider({ children }) {
  const [user, setUser] = useState(load('user', null));
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [cart, setCart] = useState(() =>
    load('cart', []).map(item => ({
      ...item,
      size: item.size || 'M',
      color: item.color || 'Obsidian',
      cartKey: item.cartKey || makeKey(item._id, item.size || 'M', item.color || 'Obsidian'),
    }))
  );
  const [wishlist, setWishlist] = useState(load('wishlist', []));
  const [toast, setToast] = useState(null);
  const [bagOpen, setBagOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem('theme');
    return saved === 'light' || saved === 'dark' ? saved : 'dark';
  });

  useEffect(() => {
    localStorage.setItem('theme', theme);
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.style.colorScheme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'light' ? '#f7f3ec' : '#080808');
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme(prev => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  useEffect(() => {
    localStorage.setItem('cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem('wishlist', JSON.stringify(wishlist));
  }, [wishlist]);

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(prev => (prev?.message === message ? null : prev)), 3200);
  }, []);

  const toggleSound = useCallback(() => {
    setSoundEnabled(prev => {
      const next = !prev;
      if (next) {
        archiveAudio.startAmbient();
        archiveAudio.playTone(587.33, 0.14, 0.04);
      } else {
        archiveAudio.stopAmbient();
      }
      return next;
    });
  }, []);

  const login = d => {
    setUser(d.user);
    setToken(d.token);
    localStorage.setItem('user', JSON.stringify(d.user));
    localStorage.setItem('token', d.token);
    showToast(`Welcome to THE HOX, ${d.user.name}`, 'success');
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    showToast('Signed out of THE HOX', 'info');
  };

  const add = (p, qty = 1, options = {}) => {
    const size = options.size || 'M';
    const fallbackColor = p.variants?.[0]?.name || p.variants?.[0]?.variantId || '';
    const color = options.color !== undefined ? options.color : fallbackColor;
    const key = makeKey(p._id, size, color || 'Standard');

    setCart(c => {
      const existing = c.find(x => x.cartKey === key);
      if (existing) {
        return c.map(x =>
          x.cartKey === key
            ? { ...x, qty: Math.min(x.qty + qty, p.stock ?? 99) }
            : x
        );
      }
      return [
        ...c,
        {
          _id: p._id,
          cartKey: key,
          name: p.name,
          category: p.category,
          price: p.price,
          image: p.image,
          stock: p.stock ?? 99,
          variants: p.variants?.length ? p.variants : undefined,
          size,
          color,
          qty,
        },
      ];
    });
    archiveAudio.playTone(660, 0.12, 0.035);
    showToast(color ? `Added "${p.name}" (${size} · ${color}) to Bag` : `Added "${p.name}" (${size}) to Bag`, 'success');
  };

  const setQty = (keyOrId, qty) => {
    setCart(c =>
      c
        .map(x =>
          x.cartKey === keyOrId || x._id === keyOrId
            ? { ...x, qty: Math.min(qty, x.stock ?? 99) }
            : x
        )
        .filter(x => x.qty > 0)
    );
  };

  const updateCartVariant = (cartKey, updates) => {
    setCart(c =>
      c.map(item => {
        if (item.cartKey !== cartKey) return item;
        const size = updates.size || item.size;
        const color = updates.color || item.color;
        return {
          ...item,
          size,
          color,
          cartKey: makeKey(item._id, size, color),
        };
      })
    );
  };

  const clear = () => setCart([]);

  const toggleWishlist = p => {
    setWishlist(w => {
      const exists = w.some(x => x._id === p._id);
      if (exists) {
        showToast('Removed from Saved Archive', 'info');
        return w.filter(x => x._id !== p._id);
      }
      archiveAudio.playTone(740, 0.1, 0.03);
      showToast('Saved to Archive Wishlist', 'success');
      return [...w, p];
    });
  };

  const isInWishlist = id => wishlist.some(x => x._id === id);

  return (
    <Ctx.Provider
      value={{
        user,
        token,
        login,
        logout,
        cart,
        add,
        setQty,
        updateCartVariant,
        clear,
        wishlist,
        toggleWishlist,
        isInWishlist,
        toast,
        showToast,
        bagOpen,
        setBagOpen,
        soundEnabled,
        toggleSound,
        theme,
        toggleTheme,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}
