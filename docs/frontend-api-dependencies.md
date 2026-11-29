# Frontend API Dependencies & Contracts

This document specifies every backend endpoint used by the frontend, its HTTP method, query/body format, response payload, and authentication requirements. All existing endpoints and formats must be strictly preserved during redesign.

## 1. Authentication Endpoints (`backend/routes/auth.js`)

### `POST /api/auth/register`
- **Auth**: None
- **Request Body**:
  ```json
  {
    "name": "User Name",
    "email": "user@example.com",
    "password": "secretpassword"
  }
  ```
- **Response**: `201 Created`
  ```json
  {
    "token": "jwt_token_string",
    "user": {
      "id": "mongo_id",
      "name": "User Name",
      "email": "user@example.com",
      "role": "user"
    }
  }
  ```

### `POST /api/auth/login`
- **Auth**: None
- **Request Body**:
  ```json
  {
    "email": "user@example.com",
    "password": "secretpassword"
  }
  ```
- **Response**: `200 OK`
  ```json
  {
    "token": "jwt_token_string",
    "user": {
      "id": "mongo_id",
      "name": "User Name",
      "email": "user@example.com",
      "role": "user"
    }
  }
  ```

### `GET /api/auth/me`
- **Auth**: Bearer Token
- **Response**: `200 OK`
  ```json
  {
    "id": "mongo_id",
    "name": "User Name",
    "email": "user@example.com",
    "role": "user"
  }
  ```

---

## 2. Product Endpoints (`backend/routes/products.js`)

### `GET /api/products`
- **Auth**: None
- **Query Parameters**:
  - `q`: Search keyword (matched against name, description, category, tags)
  - `category`: Exact category filter
  - `min`: Minimum price
  - `max`: Maximum price
  - `sort`: Sorting option (`price_asc`, `price_desc`, `rating`, default: newest)
- **Response**: Array of product objects:
  ```json
  [
    {
      "_id": "673f...",
      "name": "Product Name",
      "category": "Phones",
      "price": 19499,
      "rating": 4.4,
      "stock": 25,
      "description": "...",
      "tags": ["smartphone", "battery"],
      "image": "https://...",
      "createdAt": "2026-...",
      "updatedAt": "2026-..."
    }
  ]
  ```

### `GET /api/products/categories`
- **Auth**: None
- **Response**: Array of distinct category strings, e.g.:
  ```json
  ["Accessories", "Headphones", "Laptops", "Phones", "Watches"]
  ```

### `GET /api/products/recommended`
- **Auth**: Optional Bearer Token (personalized if logged in and has past orders)
- **Response**:
  ```json
  {
    "personalized": false,
    "products": [ /* top 4 products by rating or past category interest */ ]
  }
  ```

### `GET /api/products/:id`
- **Auth**: None
- **Response**:
  ```json
  {
    "product": {
      "_id": "673f...",
      "name": "Product Name",
      "category": "...",
      "price": 19499,
      "rating": 4.4,
      "stock": 25,
      "description": "...",
      "tags": ["..."],
      "image": "https://..."
    },
    "related": [ /* up to 4 other products in same category */ ]
  }
  ```

### Admin Product Endpoints (Protected by `auth` & `admin`):
- `POST /api/products`: Body `{ name, category, price, stock, image, description, tags }` -> creates product.
- `PUT /api/products/:id`: Body `{ ...fields }` -> updates product.
- `DELETE /api/products/:id` -> `{ ok: true }`.

---

## 3. Order Endpoints (`backend/routes/orders.js`)

### `POST /api/orders`
- **Auth**: Required (Bearer Token)
- **Request Body**:
  ```json
  {
    "address": "Flat 101, Palm Grove, MG Road, Bengaluru 560001",
    "items": [
      { "product": "product_mongo_id", "qty": 1 }
    ]
  }
  ```
- **Response**: `201 Created` Order object with populated line items and total.

### `GET /api/orders/mine`
- **Auth**: Required (Bearer Token)
- **Response**: Array of user's orders, sorted by `createdAt: -1`.

### `PUT /api/orders/:id/cancel`
- **Auth**: Required (Bearer Token)
- **Constraint**: Only orders with `status === "Placed"` can be cancelled.
- **Response**: Updated order object with `status: "Cancelled"`.

### Admin Order Endpoints:
- `GET /api/orders`: Returns all orders with populated user info.
- `PUT /api/orders/:id/status`: Body `{ status: "Shipped" | "Out for Delivery" | "Delivered" | "Cancelled" }`.

---

## 4. AI Chatbot Endpoint (`backend/routes/chat.js`)

### `POST /api/chat`
- **Auth**: Optional Bearer Token (reads user orders if token provided)
- **Request Body**:
  ```json
  {
    "message": "Suggest a good phone under ₹20,000",
    "history": [
      { "role": "user", "content": "..." },
      { "role": "assistant", "content": "..." }
    ]
  }
  ```
- **Response**:
  ```json
  {
    "reply": "Assistant response text...",
    "mode": "llm" | "fallback",
    "products": [
      {
        "_id": "...",
        "name": "...",
        "price": 19499,
        "category": "Phones",
        "image": "...",
        "rating": 4.4
      }
    ]
  }
  ```
