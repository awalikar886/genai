# Frontend File Map

This document maps all existing frontend files, their roles, exports, and redesign responsibilities.

| File Path | Role | Key Exports / Elements | Redesign Strategy |
|---|---|---|---|
| `frontend/index.html` | Entry HTML | Viewport meta, title, `#root` div | Add Google fonts (e.g. Plus Jakarta Sans / Inter / Syne / Cormorant), brand favicon, and dynamic page metadata |
| `frontend/vite.config.js` | Vite Configuration | React plugin, dev port 5173, `/api` proxy to `http://localhost:5000` | Preserve proxy and server port; no changes needed |
| `frontend/src/main.jsx` | App Mount | `createRoot`, `BrowserRouter`, `StoreProvider`, `App` | Maintain provider hierarchy; integrate wishlist state if separate or extend store |
| `frontend/src/api.js` | API Client & Formatters | `api(path, options)`, `inr(amount)` | Preserve signature; add optional helper formatters (discount calculation, delivery estimate) without breaking existing signatures |
| `frontend/src/store.jsx` | Global State | `useStore()`, `StoreProvider` (`user`, `token`, `login`, `logout`, `cart`, `add`, `setQty`, `clear`) | Extend with `wishlist` state (`wishlist`, `toggleWishlist`, `isInWishlist`) with localStorage persistence, while strictly preserving all existing cart and auth methods |
| `frontend/src/styles.css` | Global Styling | CSS custom properties, utility classes, media queries | Replace with comprehensive Slikk-inspired modern design system tokens, typography, grid utilities, transitions, and component classes |
| `frontend/src/App.jsx` | Root Component & Router | Navigation bar, routing switch (`/`, `/product/:id`, `/cart`, `/orders`, `/login`, `/register`, `/admin`), `<Chat />` | Redesign header into a sticky, high-fashion navigation bar with search bar, mega-category pills, wishlist counter, cart drawer trigger, and modern mobile drawer; add footer |
| `frontend/src/pages/Shop.jsx` | Homepage & Catalog | `Card({ p })`, `Shop()` | Redesign into a full-featured editorial fashion landing page & shop: Hero carousel/banner, quick category circles/tiles, promotional highlight bars, sticky/drawer filter controls, sorting, curated grid, and trust indicators |
| `frontend/src/pages/Product.jsx` | Product Detail Page (PDP) | `Product()` | Redesign into an elevated luxury product detail experience: multi-angle preview mock gallery, sticky info column, brand header, star rating breakdown, size/variant selector, delivery & policy accordion, and "You May Also Like" carousel/grid |
| `frontend/src/pages/Cart.jsx` | Cart & Checkout Page | `Cart()` | Redesign with clear breakdown (order summary, item thumbnail cards, quantity counter pills, coupon/promo code layout, delivery address details with validation, COD confirmation) |
| `frontend/src/pages/Orders.jsx` | Orders History Page | `Orders()` | Modernize order cards with status badges (Placed, Shipped, Delivered, Cancelled), timeline tracking progress bar, item breakdown, and cancellation action |
| `frontend/src/pages/Auth.jsx` | Login & Register Form | `Auth({ mode })` | Redesign into a clean, luxury fashion authentication card with tab toggle, form validation hints, and smooth input transitions |
| `frontend/src/pages/Admin.jsx` | Admin Dashboard | `Admin()` | Elevate into a sleek dashboard layout with stats overview, modern tab navigation, clean tabular views, and intuitive product/order management controls |
| `frontend/src/components/Chat.jsx` | AI Shopping Assistant | `Chat()` | Redesign the chat floating bubble into a sleek concierge assistant: glassmorphism/high-contrast styling, avatar badges, prompt chips, rich product preview cards, and smooth scroll behavior |
