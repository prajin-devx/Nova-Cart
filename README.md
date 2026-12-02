# NovaCart

A small but complete e-commerce storefront built for **Task 1**. The frontend is plain
HTML, CSS and JavaScript; the backend is **Express (Node.js)** with a **SQLite** database.

## Features

- **Marketplace catalogue** — 47 real products across Electronics, Fashion, Home,
  Beauty and Sports, with brand, list price, discount, gallery and review data
- **Amazon-style discovery** — global search, department nav, deals rail, category /
  rating / price / availability filters, active-filter chips and seven sort orders
- **Product details page** — photo gallery, highlights, specs, live stock status,
  quantity picker, Add to cart / Buy now and related products
- **Shopping cart** with quantity updates, removals and free-shipping progress
- **Order processing** — checkout validates stock, creates the order + line items in a
  transaction, decrements stock and clears the cart
- **Registration & login** with scrypt-hashed passwords and server-side sessions
- **Orders** — order history and a confirmation / detail page per order
- **Databases** for users, products, carts, orders and order items
- Guest carts are merged into the account cart automatically at sign-in
- Responsive layout, empty states, loading skeletons and toast notifications

## Tech stack

| Layer     | Choice                                                        |
| --------- | ------------------------------------------------------------- |
| Frontend  | HTML5, CSS3 (custom properties, grid/flex), vanilla JavaScript |
| Backend   | Node.js + Express 4                                            |
| Database  | SQLite via Node's built-in `node:sqlite` (no native build step) |
| Sessions  | `express-session` (in-memory store, suitable for a demo)       |
| Passwords | `node:crypto` scrypt + random salt                             |

## Requirements

- **Node.js 24+** (Node 22.13+ also ships `node:sqlite`; older versions need the
  `--experimental-sqlite` flag)
- npm

## Quick start

```bash
cd task1
npm install
npm start
```

Open **http://localhost:3000**.

The database (`data/novacart.db`) and demo catalogue are created automatically on first
run. To reset the store at any time:

```bash
npm run seed   # stop the server first
```

### Demo account

```
Email:    demo@novacart.dev
Password: demo1234
```

The demo account starts with one delivered order. You can also register a brand-new
account — passwords are hashed before they are stored.

## Catalogue & photos

The store ships with 47 products (Electronics 12, Fashion 11, Home 10, Beauty 8,
Sports 6) and 112 local product photos stored as WebP files in
`public/images/products/`. Prices are seeded with a real list price so every product
shows a discount, and 21 products qualify as deals (12% off or more).

Product names, descriptions and photography are adapted from the public
[DummyJSON](https://dummyjson.com) demo catalogue and downloaded for this educational
project. `npm run catalog` re-fetches the source data and rewrites both `seed-data.js`
and the local images; it needs an internet connection. `seed-data.js` is generated, so
edit `scripts/build-catalog.js` rather than the catalogue file itself.

## Scripts

| Command            | What it does                                          |
| ------------------ | ----------------------------------------------------- |
| `npm start`        | Start the server on port 3000 (override with `PORT`)  |
| `npm run dev`      | Start with Node's watch mode                          |
| `npm run seed`     | Delete and reseed the SQLite database                 |
| `npm run catalog`  | Rebuild `seed-data.js` + download product photos      |

Set `SESSION_SECRET` in the environment for anything beyond local demo use.

## Project structure

```
task1/
├── server.js              # Express app + JSON API
├── db.js                  # SQLite connection, schema, migrations and seed data
├── seed-data.js           # Generated 47-product catalogue
├── lib/
│   └── security.js        # scrypt password hashing / verification
├── public/
│   ├── index.html         # Marketplace home, deals, filters and listing
│   ├── product.html       # Product gallery, buy box and related products
│   ├── cart.html          # Shopping cart
│   ├── checkout.html      # Shipping + payment
│   ├── login.html         # Sign in
│   ├── register.html      # Create account
│   ├── orders.html        # Order history
│   ├── order.html         # Order confirmation / details
│   ├── css/style.css
│   ├── js/                # Page scripts + shared storefront helpers
│   └── images/products/   # 112 local WebP product photos
├── scripts/
│   └── build-catalog.js   # Fetches DummyJSON data + downloads photos
└── data/                  # SQLite database (created at runtime, git-ignored)
```

## Database schema

- **users** — id, name, email (unique), password_hash, created_at
- **products** — id, name, slug, brand, description, category, price_cents,
  original_price_cents, image, gallery (JSON), highlights (JSON), stock, rating,
  review_count, featured
- **cart_items** — owner (`user` or `guest`) + owner_id, product_id, quantity (unique per owner/product)
- **orders** — id, user_id, status, payment_method, shipping fields, subtotal/shipping/total cents, created_at
- **order_items** — order_id, product_id, snapshot of name/image/price, quantity

Columns added after the first release (`brand`, `original_price_cents`, `gallery`,
`highlights`, `review_count`) are migrated automatically when an older database is
opened, so `npm run seed` is only required to reset the demo data.

Prices are stored as integer paise (minor units) to avoid floating-point rounding issues. Order line
items keep a snapshot of the product name and price, so historical orders stay accurate
even if the catalogue changes.

## API overview

| Method & path             | Auth | Description                                    |
| ------------------------- | ---- | ---------------------------------------------- |
| `GET /api/products`       | —    | List products (`category`, `search`, `deals`, `minRating`, `minPrice`, `maxPrice`, `inStock`, `sort`, `limit`) |
| `GET /api/products/:id`   | —    | Product detail                                 |
| `GET /api/categories`     | —    | Categories with counts + total deal count      |
| `GET /api/cart`           | —    | Current cart (guest or signed-in)              |
| `POST /api/cart`          | —    | Add `{ productId, quantity }`                  |
| `PATCH /api/cart/:id`     | —    | Set quantity (0 removes)                       |
| `DELETE /api/cart/:id`    | —    | Remove an item                                 |
| `POST /api/auth/register` | —    | `{ name, email, password }`                    |
| `POST /api/auth/login`    | —    | `{ email, password }`                          |
| `POST /api/auth/logout`   | —    | Destroy the session                            |
| `GET /api/auth/me`        | —    | Current user or `null`                         |
| `POST /api/orders`        | ✓    | Place order from current cart                  |
| `GET /api/orders`         | ✓    | Order history for current user                 |
| `GET /api/orders/:id`     | ✓    | Single order (must belong to the user)         |

## Notes

- Payments are **simulated** — no card data is collected and no payment provider is used.
- Orders start in `processing`; the seeded demo order is `delivered` to show the status UI.
- `express-session` uses its in-memory store. Sessions reset when the server restarts
  (databases persist), and production deployments should use a persistent session store.
- The demo is intentionally dependency-light: only Express and express-session are installed.
