# Frontend Redesign Plan

## 1. Objectives & Guiding Principles
- **Core Reference**: `https://www.slikk.club/` — A hyper-modern, sleek, fast-paced fashion/lifestyle shopping experience with bold visual presence, dark/light contrast elements, intuitive quick-nav, prominent search, high-fashion product showcases, trust messaging, and seamless micro-interactions.
- **Strict Boundary**: Zero changes to the backend API contracts, database models, or core authentication flow. Preserve full functionality while radically upgrading visual fidelity, layout structure, responsive fluidity, and user delight.

## 2. Redesign Strategy by Page / Module

### A. Global Layout & Design System (`src/styles.css`, `index.html`)
- Define refined design tokens:
  - Font families: `Plus Jakarta Sans`, `Inter`, `Playfair Display` or modern geometric sans.
  - Color palette: Deep obsidian `#0a0b0e`, crisp whites, subtle slate borders (`#e2e8f0` / `#1e293b`), vibrant brand accent (electric purple/violet or coral/rose gold), warm neutrals.
  - Spacing & Radius scales: Modern rounded cards (`16px`), pills (`9999px`), subtle drop-shadows with ambient glow.
- Implement responsive layout containers and standard breakpoints (Desktop, Tablet, Mobile).

### B. Header, Navigation & Search (`src/App.jsx`)
- Sleek sticky navbar with:
  - Brand logo with fashion-forward typography and badge.
  - Desktop nav links & quick category chips.
  - Prominent search input with auto-debounced search and clear button.
  - Action icons: Wishlist counter pill, Cart bag with counter badge, User account pill / menu, and Admin badge if admin.
  - Responsive mobile drawer hamburger menu.
- Global modern footer with customer care links, policies, newsletter signup mockup, trust assurances, and payment badges.

### C. Homepage & Catalog Showcase (`src/pages/Shop.jsx`)
- Dynamic Hero Banner with engaging promotional headlines, CTA buttons, and background aesthetics.
- Category pills / carousel to quickly filter across categories with active indicator states.
- Trending / Recommended collection banner ("Curated for you").
- Sticky / collapsible filter & sort bar:
  - Category filter pills
  - Sort selector (Price: Low to High, Price: High to Low, Top Rated, Newest)
  - Price filter range / input
- High-fashion Product Cards:
  - Image aspect ratio optimized with hover zoom effect.
  - Category tag and star rating badge.
  - Wishlist heart icon button.
  - Clear price presentation (with calculated original price discount strike-through for visual flair).
  - Quick "Add to Bag" button with immediate visual feedback.
  - Out-of-stock badge when stock is 0.

### D. Product Details Page (`src/pages/Product.jsx`)
- 2-column editorial layout:
  - Left: Multi-view image gallery / thumbnails.
  - Right: Product title, brand tag, rating review count, price display, stock status with urgency indicators ("Only X left!"), size selector mockup pills (S, M, L, XL or Standard), quantity selector, primary "Add to Bag" button, Wishlist toggle button.
  - Collapsible accordion sections for Product Description, Shipping & Returns (3-5 days delivery policy), and Specifications.
  - "You May Also Like" carousel section.

### E. Shopping Cart & Checkout (`src/pages/Cart.jsx`)
- Modern two-column cart experience:
  - Left column: Detailed list of cart items with thumbnail, title, price, quantity stepper controls, and delete action.
  - Right column: Sticky Order Summary breakdown (Subtotal, Estimated Delivery, Free Shipping progress bar, Total Payable), delivery address input form with validation, and prominent "Place Order (Cash on Delivery)" button.

### F. Orders History (`src/pages/Orders.jsx`)
- Visual order tracking timeline with milestone stages: `Placed` → `Shipped` → `Out for Delivery` → `Delivered`.
- Itemized product cards with status pill colors.
- "Cancel Order" action available for `Placed` status with confirmation modal/feedback.

### G. Authentication & Account (`src/pages/Auth.jsx`)
- Clean split card or minimalist centered card with smooth tab switching between Login and Register.
- Field icons, clean typography, error messaging, and password visibility toggles.

### H. AI Shopping Assistant (`src/components/Chat.jsx`)
- Redesigned concierge chat widget:
  - Floating pill button with glowing pulse animation.
  - Glassmorphic modal chat window.
  - Chat bubbles with assistant avatar and user styling.
  - Prompt suggestion chips ("Suggest a phone under ₹20,000", "Laptops for students", "Track my order").
  - Embedded product recommendation cards with click-through to PDP.

## 3. Implementation Phases
1. **Phase 1: Project Inspection & Audit** (Completed)
2. **Phase 2: Slikk Reference Site Inspection** (Collect visual, structural, and interaction patterns from `https://www.slikk.club/`)
3. **Phase 3: Design System Specification** (`docs/design-system.md`)
4. **User Review & Approval Gateway** (Hold modifications until approved)
5. **Phase 4 & 5: Incremental Code Implementation** (Tokens, Header, Footer, Shop, Product, Cart, Orders, Auth, Chat)
6. **Phase 6 & 7: QA, Build & Verification**
