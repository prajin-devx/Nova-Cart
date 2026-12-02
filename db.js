const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const { hashPassword } = require('./lib/security');
const seedProducts = require('./seed-data');

const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'novacart.db');

// `npm run seed` starts a fresh database with the demo catalogue.
if (process.argv.includes('--reset')) {
  for (const suffix of ['', '-wal', '-shm']) {
    const file = `${DB_PATH}${suffix}`;
    if (fs.existsSync(file)) fs.unlinkSync(file);
  }
}

fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    name          TEXT    NOT NULL,
    email         TEXT    NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT    NOT NULL,
    created_at    TEXT    NOT NULL
  );

  CREATE TABLE IF NOT EXISTS products (
    id                   INTEGER PRIMARY KEY AUTOINCREMENT,
    name                 TEXT    NOT NULL,
    slug                 TEXT    NOT NULL UNIQUE,
    brand                TEXT    NOT NULL DEFAULT '',
    description          TEXT    NOT NULL,
    category             TEXT    NOT NULL,
    price_cents          INTEGER NOT NULL CHECK (price_cents >= 0),
    original_price_cents INTEGER NOT NULL DEFAULT 0,
    image                TEXT    NOT NULL,
    gallery              TEXT    NOT NULL DEFAULT '[]',
    highlights           TEXT    NOT NULL DEFAULT '[]',
    stock                INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
    rating               REAL    NOT NULL DEFAULT 0,
    review_count         INTEGER NOT NULL DEFAULT 0,
    featured             INTEGER NOT NULL DEFAULT 0,
    created_at           TEXT    NOT NULL
  );

  CREATE TABLE IF NOT EXISTS cart_items (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    owner_type TEXT    NOT NULL CHECK (owner_type IN ('user', 'guest')),
    owner_id   TEXT    NOT NULL,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    quantity   INTEGER NOT NULL CHECK (quantity > 0),
    UNIQUE (owner_type, owner_id, product_id)
  );

  CREATE TABLE IF NOT EXISTS orders (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id        INTEGER NOT NULL REFERENCES users(id),
    status         TEXT    NOT NULL DEFAULT 'processing',
    payment_method TEXT    NOT NULL,
    full_name      TEXT    NOT NULL,
    email          TEXT    NOT NULL,
    address        TEXT    NOT NULL,
    city           TEXT    NOT NULL,
    postal_code    TEXT    NOT NULL,
    country        TEXT    NOT NULL,
    subtotal_cents INTEGER NOT NULL,
    shipping_cents INTEGER NOT NULL,
    total_cents    INTEGER NOT NULL,
    created_at     TEXT    NOT NULL
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id    INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id  INTEGER REFERENCES products(id),
    name        TEXT    NOT NULL,
    image       TEXT,
    price_cents INTEGER NOT NULL,
    quantity    INTEGER NOT NULL CHECK (quantity > 0)
  );

  CREATE INDEX IF NOT EXISTS idx_cart_owner ON cart_items (owner_type, owner_id);
  CREATE INDEX IF NOT EXISTS idx_orders_user ON orders (user_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items (order_id);
`);

// Add columns introduced after the first release without wiping an existing DB.
const productColumns = new Set(db.prepare('PRAGMA table_info(products)').all().map((column) => column.name));
const productMigrations = [
  ['brand', "TEXT NOT NULL DEFAULT ''"],
  ['original_price_cents', 'INTEGER NOT NULL DEFAULT 0'],
  ['gallery', "TEXT NOT NULL DEFAULT '[]'"],
  ['highlights', "TEXT NOT NULL DEFAULT '[]'"],
  ['review_count', 'INTEGER NOT NULL DEFAULT 0']
];
for (const [column, definition] of productMigrations) {
  if (!productColumns.has(column)) {
    db.exec(`ALTER TABLE products ADD COLUMN ${column} ${definition}`);
  }
}

function nowIso() {
  return new Date().toISOString();
}

function seedDatabase() {
  const productCount = db.prepare('SELECT COUNT(*) AS count FROM products').get().count;
  if (productCount === 0) {
    const insertProduct = db.prepare(`
      INSERT INTO products
        (name, slug, brand, description, category, price_cents, original_price_cents,
         image, gallery, highlights, stock, rating, review_count, featured, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const createdAt = nowIso();

    for (const product of seedProducts) {
      insertProduct.run(
        product.name,
        product.slug,
        product.brand,
        product.description,
        product.category,
        product.priceCents,
        product.originalPriceCents,
        product.image,
        JSON.stringify(product.gallery),
        JSON.stringify(product.highlights),
        product.stock,
        product.rating,
        product.reviewCount,
        product.featured ? 1 : 0,
        createdAt
      );
    }
  }

  const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  if (userCount === 0) {
    const inserted = db
      .prepare('INSERT INTO users (name, email, password_hash, created_at) VALUES (?, ?, ?, ?)')
      .run('Demo Shopper', 'demo@novacart.dev', hashPassword('demo1234'), nowIso());
    const userId = Number(inserted.lastInsertRowid);

    // Give the demo account one delivered order so the orders page has content.
    const demoLines = [
      { slug: 'apple-airpods', quantity: 1 },
      { slug: 'chanel-coco-noir-eau-de', quantity: 1 }
    ];
    const lines = demoLines
      .map((line) => {
        const product = db.prepare('SELECT * FROM products WHERE slug = ?').get(line.slug);
        return product
          ? {
              productId: product.id,
              name: product.name,
              image: product.image,
              priceCents: product.price_cents,
              quantity: line.quantity
            }
          : null;
      })
      .filter(Boolean);

    if (lines.length > 0) {
      const subtotal = lines.reduce((sum, line) => sum + line.priceCents * line.quantity, 0);
      const shipping = subtotal >= 999900 ? 0 : 49900;
      const createdAt = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString();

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
            userId,
            'delivered',
            'card',
            'Demo Shopper',
            'demo@novacart.dev',
            '12 Market Street, Apt 4B',
            'Portland',
            '97205',
            'United States',
            subtotal,
            shipping,
            subtotal + shipping,
            createdAt
          );

        const orderId = Number(orderResult.lastInsertRowid);
        const insertItem = db.prepare(`
          INSERT INTO order_items (order_id, product_id, name, image, price_cents, quantity)
          VALUES (?, ?, ?, ?, ?, ?)
        `);
        for (const line of lines) {
          insertItem.run(orderId, line.productId, line.name, line.image, line.priceCents, line.quantity);
        }
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    }
  }
}

seedDatabase();

module.exports = db;
