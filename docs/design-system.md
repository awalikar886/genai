# Slikk-Inspired Design System for ShopAI

This design system translates the empirical research from `https://www.slikk.club/` into a complete, maintainable set of design tokens and component standards tailored for our React/Vite e-commerce application.

---

## 1. Design Tokens (CSS Variables)

```css
:root {
  /* Brand Core */
  --slikk-black: #0a090a;
  --slikk-black-pure: #000000;
  --slikk-white: #ffffff;
  --slikk-canvas: #f3f4f6;
  --slikk-surface: #ffffff;
  --slikk-surface-soft: #f4f4f4;
  --slikk-surface-muted: #e5e7eb;

  /* Accent & Express Colors */
  --slikk-ice-blue: #cce7ff;
  --slikk-ice-blue-text: #0f172a;
  --slikk-amber: #facc15;
  --slikk-amber-hover: #eab308;
  --slikk-green: #47802b;
  --slikk-green-bg: #e6faf3;
  --slikk-green-text: #065f46;
  --slikk-maroon: #9d2449;
  --slikk-pink-bg: #fcecef;
  --slikk-blue-link: #2563eb;

  /* Typography Colors */
  --slikk-text-primary: #0a090a;
  --slikk-text-secondary: #4b5563;
  --slikk-text-muted: #737373;
  --slikk-text-strike: rgba(10, 9, 10, 0.45);

  /* Borders & Dividers */
  --slikk-border-card: #d7d7d7;
  --slikk-border-subtle: #e5e7eb;
  --slikk-border-dark: #272a34;

  /* Typography */
  --font-family-primary: 'Work Sans', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  --font-family-mono: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace;

  /* Radii */
  --radius-xs: 4px;
  --radius-sm: 6px;
  --radius-md: 8px;
  --radius-lg: 12px;
  --radius-xl: 16px;
  --radius-full: 9999px;

  /* Shadows */
  --shadow-sm: 0 1px 2px 0 rgba(0, 0, 0, 0.05);
  --shadow-md: 0 4px 6px -1px rgba(0, 0, 0, 0.08), 0 2px 4px -2px rgba(0, 0, 0, 0.05);
  --shadow-lg: 0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -4px rgba(0, 0, 0, 0.05);
  --shadow-float: 0 12px 28px -4px rgba(0, 0, 0, 0.28);

  /* Layout Max Widths */
  --max-content-width: 1200px;
  --header-height: 68px;
}
```

---

## 2. Typography Hierarchy

- **Hero & Campaign Headlines**:
  `font-size: clamp(1.5rem, 3.5vw, 2.25rem); font-weight: 800; line-height: 1.15; letter-spacing: -0.02em;`
- **Section Headings**:
  `font-size: 1.25rem; font-weight: 700; line-height: 1.3; text-transform: none;`
- **Product Card Brand**:
  `font-size: 0.75rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: var(--slikk-black);`
- **Product Card Title**:
  `font-size: 0.8125rem; font-weight: 400; line-height: 1.35; color: var(--slikk-text-secondary);`
- **Price Display**:
  `font-size: 1rem; font-weight: 700; color: var(--slikk-black);`
- **Discount Badges**:
  `font-size: 0.6875rem; font-weight: 700; text-transform: uppercase;`
- **Body & Captions**:
  `font-size: 0.875rem; font-weight: 400; line-height: 1.5; color: var(--slikk-text-secondary);`

---

## 3. Component Architecture & Style Guidelines

### A. Ticker Marquee Bar
- Full-width strip with `--slikk-ice-blue` background.
- Infinite horizontal scroll with express delivery icons (`zap`, `truck`, `rotate-ccw`).
- Font: `11px font-semibold` uppercase / title-case.

### B. Header & Search
- Sticky top container with white background and subtle bottom border.
- Black rounded square `60 Mins` delivery badge.
- Search input with rotating placeholder queries + amber `TRY & BUY` pill trigger.
- Navigation links, Wishlist badge, and Cart counter pill.

### C. Category Avatar Scroller
- Horizontal flex strip with touch momentum.
- Circular photo badges (`56x56px`) with active highlight border and dark pill label.

### D. Product Cards
- Card container: `border: 1px solid var(--slikk-border-subtle); border-radius: var(--radius-lg); overflow: hidden; background: #fff;`
- Image: `aspect-ratio: 3/4; object-fit: cover;`
- Overlays:
  - Top-right: Translucent Quick View / Wishlist heart icon.
  - Bottom-left: Black `Try & Buy` pill tag.
- Price Row: Bold selling price + strike-through MRP + green `% OFF` pill.
- Quick "Add to Bag" button.

### E. Product Detail View (PDP)
- Gallery with swipe/click thumbnails.
- Brand header, rating stars, price + strike-through + green discount pill.
- Mint green coupon callout: `Get at ₹X with coupon`.
- Circular size pills (S, M, L, XL) with selected black state and strikethrough unavailable state.
- Accordion specifications grid (3-column layout).
- Dual sticky action buttons: `Buy Now` (outline) and `Add to Bag` (solid black).

### F. Cart & Checkout
- Promo banner bar.
- Item card with `TRY & BUY` badge, size/qty selector, and price.
- Coupon box with dashed border and `APPLY` button.
- Express 60-min delivery option card with maroon checkmark.
- Itemized bill details with delivery charge and total.
- Sticky black button: `Place Order (Cash on Delivery)`.

### G. AI Concierge Chatbot
- Sleek floating bubble with pulsing badge.
- High-contrast modal window matching Slikk's black/white aesthetic.
- Fast prompt suggestions ("Suggest a phone under ₹20,000", "Laptops for students", "Track my order").
- Product preview cards inside chat with direct navigation.
