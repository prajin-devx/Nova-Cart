/*
 * Builds the demo catalogue from DummyJSON's public sample product API.
 * Product photos are downloaded into public/images/products so the storefront
 * works offline after the first build.
 *
 * Run with: npm run catalog
 */
const fs = require('node:fs');
const path = require('node:path');

const PICKS = [
  // Electronics
  { id: 78, category: 'Electronics', featured: 1 },
  { id: 79, category: 'Electronics' },
  { id: 82, category: 'Electronics' },
  { id: 123, category: 'Electronics', featured: 1 },
  { id: 133, category: 'Electronics' },
  { id: 130, category: 'Electronics' },
  { id: 159, category: 'Electronics' },
  { id: 160, category: 'Electronics' },
  { id: 101, category: 'Electronics' },
  { id: 100, category: 'Electronics', featured: 1 },
  { id: 106, category: 'Electronics' },
  { id: 99, category: 'Electronics' },

  // Fashion
  { id: 83, category: 'Fashion' },
  { id: 85, category: 'Fashion' },
  { id: 88, category: 'Fashion', featured: 1 },
  { id: 90, category: 'Fashion', featured: 1 },
  { id: 91, category: 'Fashion' },
  { id: 173, category: 'Fashion', featured: 1 },
  { id: 175, category: 'Fashion' },
  { id: 154, category: 'Fashion' },
  { id: 177, category: 'Fashion' },
  { id: 166, category: 'Fashion' },
  { id: 93, category: 'Fashion' },

  // Home
  { id: 11, category: 'Home', featured: 1 },
  { id: 14, category: 'Home', featured: 1 },
  { id: 13, category: 'Home' },
  { id: 45, category: 'Home' },
  { id: 47, category: 'Home' },
  { id: 44, category: 'Home' },
  { id: 51, category: 'Home' },
  { id: 66, category: 'Home', featured: 1 },
  { id: 73, category: 'Home' },
  { id: 52, category: 'Home' },

  // Beauty
  { id: 1, category: 'Beauty' },
  { id: 2, category: 'Beauty' },
  { id: 4, category: 'Beauty' },
  { id: 7, category: 'Beauty', featured: 1 },
  { id: 8, category: 'Beauty' },
  { id: 10, category: 'Beauty' },
  { id: 6, category: 'Beauty' },
  { id: 119, category: 'Beauty' },

  // Sports
  { id: 140, category: 'Sports', featured: 1 },
  { id: 152, category: 'Sports' },
  { id: 147, category: 'Sports' },
  { id: 141, category: 'Sports' },
  { id: 150, category: 'Sports' },
  { id: 153, category: 'Sports' }
];

const HOUSE_BRANDS = {
  "Black Women's Gown": 'Atelier Muse',
  'Tartan Dress': 'Atelier Muse',
  'House Showpiece Plant': 'Hearth & Stem',
  'Table Lamp': 'Hearth & Home',
  'Family Tree Photo Frame': 'Hearth & Home',
  'Boxed Blender': 'Nova Kitchen',
  'Microwave Oven': 'Nova Kitchen',
  'Spice Rack': 'Nova Kitchen',
  'Carbon Steel Wok': 'Nova Kitchen',
  Basketball: 'PlayPro',
  'Tennis Racket': 'PlayPro',
  Football: 'PlayPro',
  'Basketball Rim': 'PlayPro',
  'Metal Baseball Bat': 'PlayPro',
  Volleyball: 'PlayPro'
};

const HIGHLIGHTS = {
  Electronics: [
    'Premium build with a 12-month NovaCart limited warranty',
    'Ships in retail packaging with all original accessories',
    'Energy-efficient design made for everyday use'
  ],
  Fashion: [
    'True-to-size fit with a comfortable, everyday silhouette',
    'Durable, easy-care materials that hold their shape',
    'Versatile enough to dress up or keep casual'
  ],
  Home: [
    'Built from quality materials for daily use',
    'Easy to clean and designed to last',
    'A warm, considered addition to your space'
  ],
  Beauty: [
    'Cruelty-free formula suitable for everyday wear',
    'Long-wearing finish that feels lightweight',
    'Dermatologist-tested and easy to apply'
  ],
  Sports: [
    'Durable construction for indoor and outdoor play',
    'Comfortable, ergonomic design for everyday training',
    'Ready for practice, games and weekend sessions'
  ]
};

function slugify(value) {
  return String(value)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70);
}

const USD_TO_INR = 83;

function salePrices(price, discountPercentage) {
  const current = Math.round(Number(price) * USD_TO_INR) * 100;
  const discount = Math.max(Number(discountPercentage) || 0, 8);
  const rawOriginal = (current / 100) / (1 - discount / 100);
  const original = Math.max(Math.round(rawOriginal) * 100, current + 100);
  return { current, original };
}

function reviewCount(id) {
  return Math.round((80 + ((id * 7919) % 1900)) / 10) * 10;
}

async function download(url, destination) {
  if (fs.existsSync(destination) && fs.statSync(destination).size > 1000) return;

  let lastError;
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const buffer = Buffer.from(await response.arrayBuffer());
      if (buffer.length < 1000) throw new Error('Image file was unexpectedly small');
      fs.writeFileSync(destination, buffer);
      return;
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 400));
    }
  }
  throw new Error(`Could not download ${url}: ${lastError.message}`);
}

async function main() {
  console.log('Fetching DummyJSON catalogue…');
  const response = await fetch('https://dummyjson.com/products?limit=200');
  if (!response.ok) throw new Error(`DummyJSON returned HTTP ${response.status}`);
  const data = await response.json();

  const imageDir = path.join(__dirname, '..', 'public', 'images', 'products');
  fs.mkdirSync(imageDir, { recursive: true });

  const usedSlugs = new Set();
  const catalogue = [];
  let downloaded = 0;

  for (const pick of PICKS) {
    const source = data.products.find((product) => product.id === pick.id);
    if (!source) throw new Error(`Product ${pick.id} was not found in the DummyJSON catalogue.`);

    let slug = slugify(source.title);
    if (usedSlugs.has(slug)) slug = `${slug}-${source.id}`;
    usedSlugs.add(slug);

    const brand = source.brand || HOUSE_BRANDS[source.title] || 'Nova Select';
    const { current, original } = salePrices(source.price, source.discountPercentage);
    const images = (source.images || []).slice(0, 3);
    const gallery = [];

    for (let index = 0; index < images.length; index += 1) {
      const filename = `${slug}-${index + 1}.webp`;
      const destination = path.join(imageDir, filename);
      await download(images[index], destination);
      gallery.push(`images/products/${filename}`);
      downloaded += 1;
    }

    if (gallery.length === 0) {
      throw new Error(`Product ${pick.id} has no images.`);
    }

    catalogue.push({
      slug,
      name: source.title,
      brand,
      category: pick.category,
      priceCents: current,
      originalPriceCents: original,
      stock: source.stock,
      rating: Math.round(Number(source.rating) * 10) / 10,
      reviewCount: reviewCount(source.id),
      featured: pick.featured ? 1 : 0,
      image: gallery[0],
      gallery,
      description: source.description,
      highlights: [
        ...HIGHLIGHTS[pick.category],
        `Sold by ${brand} and shipped by NovaCart in protective packaging.`
      ]
    });

    console.log(`  ${source.title} (${gallery.length} photo${gallery.length === 1 ? '' : 's'})`);
  }

  const output = `// Generated by scripts/build-catalog.js — product photos courtesy of DummyJSON.
// Run "npm run catalog" to refresh the catalogue and download the photos again.
module.exports = ${JSON.stringify(catalogue, null, 2)};
`;

  fs.writeFileSync(path.join(__dirname, '..', 'seed-data.js'), output);
  console.log(`\nWrote ${catalogue.length} products to seed-data.js.`);
  console.log(`${downloaded} image request(s) handled in public/images/products.`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
