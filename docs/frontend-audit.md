# Frontend Audit Report

## 1. Project Overview & Architecture
- **Application Name**: `ecom-ai-chatbot` / `ecom-ai-frontend` (ShopAI)
- **Architecture**: Monorepo with two independent sub-projects:
  - `frontend/`: Vite-powered Single Page Application (SPA) in React.
  - `backend/`: Express.js REST API with Mongoose / MongoDB and Anthropic GenAI integration.
- **Root Orchestration**: Top-level `package.json` uses `concurrently` (`npm run start`) to run backend on port 5000 and frontend on port 5173.

## 2. Frontend Framework & Dependencies
- **Core Framework**: React 18.3.1 (`react`, `react-dom`)
- **Build Tool**: Vite 5.4.8 (`@vitejs/plugin-react` 4.3.1)
- **Routing**: React Router DOM 6.26.2 (`BrowserRouter`, `Routes`, `Route`, `Link`, `useNavigate`, `useParams`, `Navigate`)
- **State Management**: React Context (`src/store.jsx`) with `localStorage` persistence for `user`, `token`, and `cart`.
- **CSS Architecture**: Single vanilla stylesheet `src/styles.css` with CSS custom properties (`:root` / `@media (prefers-color-scheme: dark)`).
- **Icons / Component Libraries**: None currently installed; uses raw unicode characters and emoji (🛍️, ⭐, 💬, 🤖, ✕, etc.).
- **Testing**: No test dependencies currently configured in `frontend/package.json` or `backend/package.json`.

## 3. Backend Framework & Architecture
- **Runtime**: Node.js
- **Server Framework**: Express 4.19.2 (`cors`, `dotenv`)
- **Database**: MongoDB via Mongoose 8.5.0, with automatic fallback to `mongodb-memory-server` 10.0.0 if local MongoDB is unreachable.
- **Authentication**: JWT (`jsonwebtoken` 9.0.2) + `bcryptjs` 2.4.3 password hashing. Roles: `user` and `admin`.
- **Chatbot / LLM**: Optional Anthropic API integration via `fetch` to Claude (`claude-sonnet-5-5`), with intelligent rule-based / regex / budget-parsing retrieval fallback.

## 4. Current Frontend UI / UX Evaluation
- **Visual Design**: Minimalist and bare-bones styling without design hierarchy, luxury typography, or fashion e-commerce accents.
- **Layout & Structure**:
  - Global header with basic navigation links and cart badge.
  - Single-container shop view with simple search input, category dropdown, price input, and sort dropdown.
  - Basic cards with fixed height images (150px) that clip non-standard ratios.
  - Product detail view with basic 2-column grid and standard tags.
  - Minimal cart page with direct text area for address and immediate COD checkout button.
  - Floating chatbot FAB and popup box.
  - Simple table-based admin views.
- **Gaps Against Premium Fashion E-Commerce Standards (e.g., Slikk)**:
  - Lack of promotional banners, hero carousels, curated aesthetic collections, and story-driven storytelling.
  - Absence of wishlist capabilities (saving items for later).
  - Lack of modern drawer/modal checkout or slide-out cart drawer.
  - Missing filters sidebar / drawer (price slider, category pills, rating filters).
  - Missing visual badges (e.g. "Trending", "New", "Limited", discount percentages).
  - Absence of brand presentation, size/variant selection affordances, product image thumbnail galleries, delivery estimator, and accordion specs.
  - Typography lacks editorial fashion feel (modern grotesque / sans-serif with refined tracking and leading).

## 5. Preservation Priorities
- All API contracts (`/api/products*`, `/api/orders*`, `/api/auth*`, `/api/chat`) must remain intact.
- Authentication state (`token`, `user`) and shopping cart state (`cart`, `qty`, `stock`) must be seamlessly preserved.
- Admin panel capabilities must continue to function without disruption.
- AI Chatbot overlay and suggestions must be retained and styled to match the new luxury fashion aesthetic.
