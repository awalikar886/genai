# E-Commerce with AI Chatbot (MERN + GenAI)

React (Vite) · Node/Express · MongoDB · LLM chatbot (Anthropic API, with a built-in rule-based fallback)

## Features
- Register / login (JWT, bcrypt), roles: user & admin
- Browse, search, filter by category/price, sort; product details; "You may also like" and personalized recommendations
- Cart (persisted), checkout (COD), stock validation, order history, order cancellation
- AI chatbot: natural-language product search ("phone under ₹20,000"), recommendations, order/delivery help
- Admin panel: product CRUD, order status updates

## Quick start (Windows)
1. Install Node.js 18+ from nodejs.org.
2. Double-click `setup.bat` (installs everything, once).
3. (Optional, for GenAI) open `backend\.env` and paste your key: `ANTHROPIC_API_KEY=sk-ant-...`
4. Double-click `start.bat`. The site opens at http://localhost:5173.

**Database:** if MongoDB is not installed, the backend automatically starts a temporary in-memory database and loads 24 sample products (the first start downloads it, which takes a minute). Data resets on restart. For permanent data, install MongoDB or set `MONGO_URI` in `backend/.env` (e.g. an Atlas URI).

Manual run: `cd backend && npm install && npm start`, then `cd frontend && npm install && npm run dev`.
Admin login: `admin@shop.com` / `admin123`

## Chatbot modes
- **With `ANTHROPIC_API_KEY`** in `backend/.env`: the backend retrieves matching products (budget/keyword parsing) and the user's real orders from MongoDB, then asks the LLM to answer using only that data (grounded responses).
- **Without a key**: a rule-based assistant uses the same retrieval and replies from templates, so the chatbot still works.

## API summary
| Method | Endpoint | Notes |
|---|---|---|
| POST | /api/auth/register, /api/auth/login | returns JWT |
| GET | /api/products?q=&category=&max=&sort= | search / filter |
| GET | /api/products/:id, /categories, /recommended | |
| POST/PUT/DELETE | /api/products[/:id] | admin |
| POST | /api/orders | place order (auth) |
| GET | /api/orders/mine | my orders |
| PUT | /api/orders/:id/cancel | user, only while "Placed" |
| GET / PUT | /api/orders, /api/orders/:id/status | admin |
| POST | /api/chat | `{message, history}` |
