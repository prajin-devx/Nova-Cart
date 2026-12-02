const path = require('node:path');
const express = require('express');
const session = require('express-session');

const db = require('./db');
const { hashPassword, verifyPassword } = require('./lib/security');

const app = express();
const PORT = Number(process.env.PORT) || 3000;

const FREE_SHIPPING_THRESHOLD = 999900; // Rs 9,999.00
const SHIPPING_FEE = 49900; // Rs 499.00
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(
  session({
    name: 'novacart.sid',
    secret: process.env.SESSION_SECRET || 'novacart-dev-secret-change-me',
    resave: false,
    saveUninitialized: true,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: false, // set to true behind HTTPS in production
      maxAge: 7 * 24 * 60 * 60 * 1000
    }
  })
);

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function nowIso() {
  return new Date().toISOString();
}

function asText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function asInt(value, fallback = 0) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function publicUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    createdAt: row.created_at
  };
}

function parseJsonArray(value) {
  if (Array.isArray(value)) return value;
  try {
    const parsed = JSON.parse(value || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function mapProduct(row) {
  if (!row) return null;
  const priceCents = row.price_cents;
  const originalPriceCents = row.original_price_cents || priceCents;
  const discountPercent =
    originalPriceCents > priceCents
      ? Math.round((1 - priceCents / originalPriceCents) * 100)
      : 0;

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    brand: row.brand || 'Nova Select',
    description: row.description,
    category: row.category,
    priceCents,
    originalPriceCents,
    discountPercent,
    image: row.image,
    gallery: parseJsonArray(row.gallery),
    highlights: parseJsonArray(row.highlights),
    stock: row.stock,
    rating: row.rating,
    reviewCount: row.review_count || 0,
    featured: Boolean(row.featured)
  };
}

function shippingFor(subtotalCents) {
  if (subtotalCents <= 0) return 0;
  return subtotalCents >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
}

function cartOwner(req) {
  if (req.session.userId) {
    return { type: 'user', id: String(req.session.userId) };
  }
  return { type: 'guest', id: req.sessionID };
}

const selectCartItems = db.prepare(`
  SELECT ci.product_id AS productId,
         ci.quantity,
         p.name,
         p.category,
         p.image,
         p.price_cents AS priceCents,
         p.stock
  FROM cart_items ci
  JOIN products p ON p.id = ci.product_id
  WHERE ci.owner_type = ? AND ci.owner_id = ?
  ORDER BY ci.id
`);

function getCart(owner) {
  const items = selectCartItems.all(owner.type, owner.id).map((row) => ({
    ...row,
    lineTotalCents: row.priceCents * row.quantity
  }));
  const subtotalCents = items.reduce((sum, item) => sum + item.lineTotalCents, 0);
  const shippingCents = shippingFor(subtotalCents);

  return {
    items,
    count: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotalCents,
    shippingCents,
    totalCents: subtotalCents + shippingCents,
    freeShippingThresholdCents: FREE_SHIPPING_THRESHOLD
  };
}

/** Move any items a guest collected before signing in into the user's cart. */
function mergeGuestCart(guestSessionId, userId) {
  if (!guestSessionId) return;

  const guestItems = db
    .prepare('SELECT product_id, quantity FROM cart_items WHERE owner_type = ? AND owner_id = ?')
    .all('guest', guestSessionId);
  if (guestItems.length === 0) return;

  const findExisting = db.prepare(
    'SELECT id, quantity FROM cart_items WHERE owner_type = ? AND owner_id = ? AND product_id = ?'
  );
  const updateExisting = db.prepare('UPDATE cart_items SET quantity = ? WHERE id = ?');
  const insertItem = db.prepare(
    'INSERT INTO cart_items (owner_type, owner_id, product_id, quantity) VALUES (?, ?, ?, ?)'
  );
  const productStock = db.prepare('SELECT stock FROM products WHERE id = ?');

  for (const item of guestItems) {
    const product = productStock.get(item.product_id);
    if (!product || product.stock <= 0) continue;

    const existing = findExisting.get('user', String(userId), item.product_id);
    if (existing) {
      const quantity = Math.min(existing.quantity + item.quantity, product.stock);
      updateExisting.run(quantity, existing.id);
    } else {
      const quantity = Math.min(item.quantity, product.stock);
      insertItem.run('user', String(userId), item.product_id, quantity);
    }
  }

  db.prepare('DELETE FROM cart_items WHERE owner_type = ? AND owner_id = ?').run('guest', guestSessionId);
}

/** Regenerate the session on sign-in (prevents fixation) and adopt the guest cart. */
function startUserSession(req, userId, callback) {
  const guestSessionId = req.sessionID;
  req.session.regenerate((error) => {
    if (error) return callback(error);
    req.session.userId = userId;
    try {
      mergeGuestCart(guestSessionId, userId);
      callback(null);
    } catch (mergeError) {
      callback(mergeError);
    }
  });
}

function requireAuth(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Please sign in to continue.' });
  }
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.session.userId);
  if (!user) {
    req.session.userId = null;
    return res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
  }
  req.user = user;
  next();
}

const selectOrderItems = db.prepare(`
  SELECT product_id AS productId, name, image, price_cents AS priceCents, quantity
  FROM order_items
  WHERE order_id = ?
  ORDER BY id
`);

function mapOrder(row) {
  if (!row) return null;
  return {
    id: row.id,
    status: row.status,
    paymentMethod: row.payment_method,
    fullName: row.full_name,
    email: row.email,
    address: row.address,
    city: row.city,
    postalCode: row.postal_code,
    country: row.country,
    subtotalCents: row.subtotal_cents,
    shippingCents: row.shipping_cents,
    totalCents: row.total_cents,
    createdAt: row.created_at,
    items: selectOrderItems.all(row.id).map((item) => ({
      ...item,
      lineTotalCents: item.priceCents * item.quantity
    }))
  };
}

/* ------------------------------------------------------------------ */
/* Auth                                                                */
/* ------------------------------------------------------------------ */

app.get('/api/auth/me', (req, res) => {
  if (!req.session.userId) return res.json({ user: null });
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.session.userId);
  if (!user) {
    req.session.userId = null;
    return res.json({ user: null });
  }
  res.json({ user: publicUser(user) });
});

app.post('/api/auth/register', (req, res, next) => {
  const name = asText(req.body?.name);
  const email = asText(req.body?.email).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (name.length < 2) return res.status(400).json({ error: 'Please enter your full name.' });
  if (name.length > 80) return res.status(400).json({ error: 'That name is a little too long.' });
  if (!EMAIL_PATTERN.test(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });
  if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  if (password.length > 200) return res.status(400).json({ error: 'Password is too long.' });

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists. Try signing in.' });
  }

  const created = db
    .prepare('INSERT INTO users (name, email, password_hash, created_at) VALUES (?, ?, ?, ?)')
    .run(name, email, hashPassword(password), nowIso());
  const userId = Number(created.lastInsertRowid);

  startUserSession(req, userId, (error) => {
    if (error) return next(error);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    res.status(201).json({ user: publicUser(user) });
  });
});

app.post('/api/auth/login', (req, res, next) => {
  const email = asText(req.body?.email).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !password) {
    return res.status(400).json({ error: 'Enter your email and password to continue.' });
  }

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: 'Email or password is incorrect.' });
  }

  startUserSession(req, user.id, (error) => {
    if (error) return next(error);
    res.json({ user: publicUser(user) });
  });
});

app.post('/api/auth/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('novacart.sid');
    res.json({ ok: true });
  });
});

/* ------------------------------------------------------------------ */
/* Products                                                            */
/* ------------------------------------------------------------------ */

app.get('/api/products', (req, res) => {
  const category = asText(req.query.category);
  const search = asText(req.query.search);
  const sort = asText(req.query.sort);

  const filters = [];
  const params = [];

  if (category && category.toLowerCase() !== 'all') {
    filters.push('category = ?');
    params.push(category);
  }
  if (search) {
    filters.push('(name LIKE ? OR description LIKE ? OR category LIKE ? OR brand LIKE ?)');
    const term = `%${search}%`;
    params.push(term, term, term, term);
  }
  if (req.query.deals === '1' || req.query.deals === 'true') {
    filters.push(
      'original_price_cents > price_cents AND ((original_price_cents - price_cents) * 100 >= original_price_cents * 12)'
    );
  }
  const minRating = Number(req.query.minRating);
  if (Number.isFinite(minRating) && minRating > 0) {
    filters.push('rating >= ?');
    params.push(Math.min(minRating, 5));
  }
  const minPrice = asInt(req.query.minPrice, -1);
  const maxPrice = asInt(req.query.maxPrice, -1);
  if (minPrice >= 0) {
    filters.push('price_cents >= ?');
    params.push(minPrice);
  }
  if (maxPrice >= 0) {
    filters.push('price_cents <= ?');
    params.push(maxPrice);
  }
  if (req.query.inStock === '1') {
    filters.push('stock > 0');
  }

  const where = filters.length > 0 ? `WHERE ${filters.join(' AND ')}` : '';
  const orderBy =
    {
      'price-asc': 'price_cents ASC, name ASC',
      'price-desc': 'price_cents DESC, name ASC',
      rating: 'rating DESC, name ASC',
      discount:
        '(CASE WHEN original_price_cents > 0 THEN (original_price_cents - price_cents) * 1.0 / original_price_cents ELSE 0 END) DESC, rating DESC',
      reviews: 'review_count DESC, rating DESC',
      newest: 'id DESC'
    }[sort] || 'featured DESC, rating DESC, name ASC';

  const limit = Math.min(Math.max(asInt(req.query.limit, 60), 1), 100);

  const rows = db
    .prepare(`SELECT * FROM products ${where} ORDER BY ${orderBy} LIMIT ?`)
    .all(...params, limit);
  const total = db.prepare(`SELECT COUNT(*) AS count FROM products ${where}`).get(...params).count;

  res.json({ products: rows.map(mapProduct), total });
});

app.get('/api/products/:id', (req, res) => {
  const id = asInt(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid product id.' });

  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  if (!product) return res.status(404).json({ error: 'Product not found.' });

  res.json({ product: mapProduct(product) });
});

app.get('/api/categories', (req, res) => {
  const rows = db
    .prepare('SELECT category, COUNT(*) AS count FROM products GROUP BY category ORDER BY category')
    .all();
  const dealCount = db
    .prepare(
      `SELECT COUNT(*) AS count FROM products
       WHERE original_price_cents > price_cents
         AND ((original_price_cents - price_cents) * 100 >= original_price_cents * 12)`
    )
    .get().count;

  res.json({
    categories: rows.map((row) => ({ name: row.category, count: row.count })),
    dealCount
  });
});

/* ------------------------------------------------------------------ */
/* Cart                                                                */
/* ------------------------------------------------------------------ */

app.get('/api/cart', (req, res) => {
  res.json({ cart: getCart(cartOwner(req)) });
});

app.post('/api/cart', (req, res) => {
  const productId = asInt(req.body?.productId);
  const requested = Math.max(1, Math.min(asInt(req.body?.quantity, 1), 99));

  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(productId);
  if (!product) return res.status(404).json({ error: 'Product not found.' });
  if (product.stock <= 0) return res.status(409).json({ error: 'This item is out of stock.' });

  const owner = cartOwner(req);
  const existing = db
    .prepare('SELECT id, quantity FROM cart_items WHERE owner_type = ? AND owner_id = ? AND product_id = ?')
    .get(owner.type, owner.id, productId);
  const quantity = Math.min((existing?.quantity || 0) + requested, product.stock);

  if (existing) {
    db.prepare('UPDATE cart_items SET quantity = ? WHERE id = ?').run(quantity, existing.id);
  } else {
    db.prepare('INSERT INTO cart_items (owner_type, owner_id, product_id, quantity) VALUES (?, ?, ?, ?)').run(
      owner.type,
      owner.id,
      productId,
      quantity
    );
  }

  res.json({ cart: getCart(owner) });
});

app.patch('/api/cart/:productId', (req, res) => {
  const productId = asInt(req.params.productId);
  const quantity = asInt(req.body?.quantity);

  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(productId);
  if (!product) return res.status(404).json({ error: 'Product not found.' });

  const owner = cartOwner(req);

  if (quantity <= 0) {
    db.prepare('DELETE FROM cart_items WHERE owner_type = ? AND owner_id = ? AND product_id = ?').run(
      owner.type,
      owner.id,
      productId
    );
    return res.json({ cart: getCart(owner) });
  }

  if (quantity > product.stock) {
    return res.status(409).json({ error: `Only ${product.stock} left in stock for ${product.name}.` });
  }

  const result = db
    .prepare('UPDATE cart_items SET quantity = ? WHERE owner_type = ? AND owner_id = ? AND product_id = ?')
    .run(Math.min(quantity, 99), owner.type, owner.id, productId);
  if (result.changes === 0) return res.status(404).json({ error: 'This item is not in your cart.' });

  res.json({ cart: getCart(owner) });
});

app.delete('/api/cart/:productId', (req, res) => {
  const productId = asInt(req.params.productId);
  const owner = cartOwner(req);
  db.prepare('DELETE FROM cart_items WHERE owner_type = ? AND owner_id = ? AND product_id = ?').run(
    owner.type,
    owner.id,
    productId
  );
  res.json({ cart: getCart(owner) });
});

/* ------------------------------------------------------------------ */
/* Orders                                                              */
/* ------------------------------------------------------------------ */

app.post('/api/orders', requireAuth, (req, res) => {
  const fullName = asText(req.body?.fullName);
  const email = asText(req.body?.email).toLowerCase();
  const address = asText(req.body?.address);
  const city = asText(req.body?.city);
  const postalCode = asText(req.body?.postalCode);
  const country = asText(req.body?.country);
  const paymentMethod = asText(req.body?.paymentMethod) || 'card';

  if (!fullName || !address || !city || !postalCode || !country) {
    return res.status(400).json({ error: 'Please complete all shipping fields.' });
  }
  if (!EMAIL_PATTERN.test(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (!['card', 'cod'].includes(paymentMethod)) {
    return res.status(400).json({ error: 'Please choose a payment method.' });
  }
  if (fullName.length > 100 || address.length > 200 || city.length > 100 || postalCode.length > 20 || country.length > 80) {
    return res.status(400).json({ error: 'One of the shipping fields is too long.' });
  }

  const owner = cartOwner(req);
  const items = selectCartItems.all(owner.type, owner.id);

  if (items.length === 0) {
    return res.status(400).json({ error: 'Your cart is empty.' });
  }

  for (const item of items) {
    if (item.quantity > item.stock) {
      return res.status(409).json({
        error: `Only ${item.stock} left in stock for ${item.name}. Please update your cart.`
      });
    }
  }

  const subtotalCents = items.reduce((sum, item) => sum + item.priceCents * item.quantity, 0);
  const shippingCents = shippingFor(subtotalCents);
  const totalCents = subtotalCents + shippingCents;

  db.exec('BEGIN');
  try {
    const orderResult = db
      .prepare(`
        INSERT INTO orders
          (user_id, status, payment_method, full_name, email, address, city, postal_code,
           country, subtotal_cents, shipping_cents, total_cents, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        req.user.id,
        'processing',
        paymentMethod,
        fullName,
        email,
        address,
        city,
        postalCode,
        country,
        subtotalCents,
        shippingCents,
        totalCents,
        nowIso()
      );
    const orderId = Number(orderResult.lastInsertRowid);

    const insertItem = db.prepare(`
      INSERT INTO order_items (order_id, product_id, name, image, price_cents, quantity)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const decrementStock = db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?');

    for (const item of items) {
      insertItem.run(orderId, item.productId, item.name, item.image, item.priceCents, item.quantity);
      decrementStock.run(item.quantity, item.productId);
    }

    db.prepare('DELETE FROM cart_items WHERE owner_type = ? AND owner_id = ?').run(owner.type, owner.id);
    db.exec('COMMIT');

    res.status(201).json({ orderId });
  } catch (error) {
    db.exec('ROLLBACK');
    console.error('Failed to create order:', error);
    res.status(500).json({ error: 'We could not place your order. Please try again.' });
  }
});

app.get('/api/orders', requireAuth, (req, res) => {
  const rows = db
    .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC, id DESC')
    .all(req.user.id);
  res.json({ orders: rows.map(mapOrder) });
});

app.get('/api/orders/:id', requireAuth, (req, res) => {
  const id = asInt(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid order id.' });

  const order = db
    .prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?')
    .get(id, req.user.id);
  if (!order) return res.status(404).json({ error: 'Order not found.' });

  res.json({ order: mapOrder(order) });
});

/* ------------------------------------------------------------------ */
/* Static frontend + fallbacks                                         */
/* ------------------------------------------------------------------ */

app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON in request body.' });
  }
  console.error(error);
  res.status(500).json({ error: 'Something went wrong on our side.' });
});

const server = app.listen(PORT, () => {
  console.log(`\n  NovaCart is running at http://localhost:${PORT}`);
  console.log('  Demo account: demo@novacart.dev / demo1234\n');
});

function shutdown() {
  server.close(() => {
    try {
      db.close();
    } catch {
      // ignore close errors on shutdown
    }
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
