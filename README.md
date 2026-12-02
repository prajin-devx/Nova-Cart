# NovaCart

> A full-stack e-commerce storefront built with **Express**, **SQLite**, and **vanilla HTML/CSS/JavaScript**.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Vercel-000000?logo=vercel&logoColor=white)](https://novacart-lyart.vercel.app)
[![Backend](https://img.shields.io/badge/Backend-Railway-0B0D0E?logo=railway&logoColor=white)](https://novacart-prajin.up.railway.app)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D22.5-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-4.x-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![SQLite](https://img.shields.io/badge/SQLite-Built--in-003B57?logo=sqlite&logoColor=white)](https://www.sqlite.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-4f46e5.svg)](./LICENSE)

NovaCart delivers a complete shopping experience — from product discovery to checkout, order processing, and account management — with a lightweight Node.js backend and a responsive storefront UI.

**Live Demo:** [novacart-lyart.vercel.app](https://novacart-lyart.vercel.app) · **Backend API:** [novacart-prajin.up.railway.app](https://novacart-prajin.up.railway.app) · **Repo:** [prajin-devx/Nova-Cart](https://github.com/prajin-devx/Nova-Cart)

## Screenshots

| Storefront | Catalog & Discovery |
|---|---|
| ![NovaCart Home](docs/screenshots/home.jpg) | ![NovaCart Catalog](docs/screenshots/catalog.jpg) |

## Highlights

- **Rich product catalog** — 47 seeded products across Electronics, Fashion, Home, Beauty, and Sports, with brands, pricing, discounts, galleries, ratings, and review data.
- **Storefront discovery** — global search, department navigation, deals rail, category/rating/price/availability filters, active filter chips, and multiple sort options.
- **Product detail experience** — image gallery, highlights, specs, live stock status, quantity picker, Add to Cart, Buy Now, and related products.
- **Cart & checkout** — persistent cart with quantity updates/removals, free-shipping progress, stock validation at checkout, and transactional order creation.
- **Authentication & accounts** — registration/login with scrypt-hashed passwords, server-side sessions, guest cart merge on sign-in, and order history/detail pages.
- **Production-ready deployment** — static frontend on Vercel with `/api/*` rewrites to a Railway-hosted Express + SQLite backend.

## Tech Stack

| Layer | Technology | Purpose |
|---|---|---|
| Frontend | HTML, CSS, Vanilla JavaScript | Responsive storefront UI, product browsing, cart, checkout |
| Backend | Node.js, Express 4 | REST API, auth, cart/order processing, business logic |
| Database | SQLite (Node built-in `node:sqlite`) | Users, products, carts, orders, and order items |
| Auth | `express-session` + Node `crypto` (scrypt) | Session-based auth with secure password hashing |
| Deployment | Vercel + Railway | Static frontend hosting + persistent backend service |

## Architecture

```text
Browser (Vercel static frontend)
        │
        │  /api/* rewrite (vercel.json)
        ▼
Express API (Railway)
        │
        ├── Auth & Sessions (express-session, scrypt)
        ├── Product Catalog & Search/Filters
        ├── Cart Management (guest + user carts)
        ├── Checkout & Order Processing (transactional)
        └── SQLite Database (users, products, carts, orders)
```

### Backend Process

1. **Request handling** — Express serves the storefront/static assets and exposes REST endpoints under `/api/*`.
2. **Session & auth** — `express-session` manages guest/user sessions; passwords are hashed with Node's `crypto.scrypt`.
3. **Guest-to-user cart merge** — when a user signs in, guest cart items are merged into the account cart.
4. **Catalog queries** — products are read from SQLite with filtering/sorting support for category, price, rating, availability, and search.
5. **Checkout transaction** — checkout validates stock, creates order + line items in a database transaction, decrements inventory, and clears the cart.
6. **Persistence** — SQLite stores users, products, cart items, orders, and order items in a local database file.

## Getting Started

### Prerequisites

- **Node.js >= 22.5.0** (uses the built-in `node:sqlite` module)

### Installation

```bash
git clone https://github.com/prajin-devx/Nova-Cart.git
cd Nova-Cart
npm install
```

### Environment Variables

Create a `.env` file if needed (optional for local development):

```env
PORT=3000
SESSION_SECRET=replace-with-a-long-random-secret
```

> See [`.env.example`](./.env.example) for reference.

### Run Locally

```bash
# Start the server
npm start

# Or run in watch mode during development
npm run dev
```

The app runs at `http://localhost:3000` by default.

### Useful Scripts

| Command | Description |
|---|---|
| `npm start` | Start the Express server |
| `npm run dev` | Start server with Node watch mode |
| `npm run seed` | Reset and seed the SQLite database |
| `npm run catalog` | Rebuild catalog seed data |

## Project Structure

```text
.
├── public/               # Frontend (HTML, CSS, JS, images)
│   ├── css/
│   ├── js/
│   ├── images/
│   ├── index.html
│   ├── product.html
│   ├── cart.html
│   ├── checkout.html
│   ├── login.html
│   ├── register.html
│   ├── orders.html
│   └── order.html
├── docs/
│   └── screenshots/      # README screenshots
├── scripts/              # Catalog/data build scripts
├── data/                 # SQLite database/data files
├── db.js                 # Database schema, seed, and data access helpers
├── seed-data.js          # Product seed catalog
├── server.js             # Express app, API routes, auth, cart, checkout
├── vercel.json           # Vercel rewrite/proxy config
├── .env.example
└── package.json
```

## Deployment

- **Frontend:** Deployed on [Vercel](https://vercel.com) as a static site from `public/`.
- **Backend:** Deployed on [Railway](https://railway.app) running the Express server.
- **API routing:** Vercel rewrites `/api/*` requests to the Railway backend via `vercel.json`.

## Author

**Shanmuga Prajin R**  
Internship Project — Task 1 (NovaCart)

- GitHub: [@prajin-devx](https://github.com/prajin-devx)
- Project: [NovaCart](https://github.com/prajin-devx/Nova-Cart)

## License

This project is licensed under the [MIT License](./LICENSE).
