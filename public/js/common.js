/* Shared storefront helpers: API client, header/footer, toasts, product cards. */
window.NC = (function () {
  'use strict';

  const state = {
    user: null,
    userLoaded: false,
    userPromise: null
  };

  const moneyFormatter = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  });

  const icons = {
    cart: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>`,
    search: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.35-4.35"/></svg>`,
    plus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>`,
    user: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/></svg>`,
    calendar: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/></svg>`,
    check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 13 4 4L19 7"/></svg>`,
    checkCircle: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.5 2.5 4.5-5"/></svg>`,
    alert: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg>`,
    lock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`,
    truck: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 3h13v13H1zM14 8h4l3 3v5h-7z"/><circle cx="5.5" cy="18.5" r="1.5"/><circle cx="17.5" cy="18.5" r="1.5"/></svg>`,
    returnBox: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h18v13H3zM3 7l2-4h14l2 4"/><path d="M9 11h6"/></svg>`,
    shield: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/></svg>`,
    package: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 8v8a2 2 0 0 1-1 1.73l-7 4a2 2 0 0 1-2 0l-7-4A2 2 0 0 1 3 16V8a2 2 0 0 1 1-1.73l7-4a2 2 0 0 1 2 0l7 4A2 2 0 0 1 21 8Z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12"/></svg>`,
    tag: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.6 13.4 12 22l-9-9V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg>`,
    arrowRight: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg>`,
    star: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2Z"/></svg>`,
    sliders: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/></svg>`,
    arrowLeft: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>`
  };

  function money(cents) {
    return moneyFormatter.format((Number(cents) || 0) / 100);
  }

  function escapeHtml(value) {
    const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return String(value == null ? '' : value).replace(/[&<>"']/g, (character) => map[character]);
  }

  function formatDate(iso) {
    if (!iso) return '';
    const value = String(iso).includes('T') ? iso : `${String(iso).replace(' ', 'T')}Z`;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });
  }

  async function request(path, options = {}) {
    const config = {
      method: options.method || 'GET',
      headers: { Accept: 'application/json' }
    };
    if (options.body !== undefined) {
      config.headers['Content-Type'] = 'application/json';
      config.body = JSON.stringify(options.body);
    }

    let response;
    try {
      response = await fetch(path, config);
    } catch {
      throw new Error('Network error — please check your connection.');
    }

    const text = await response.text();
    let data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = null;
      }
    }

    if (!response.ok) {
      const error = new Error((data && data.error) || `Request failed (${response.status}).`);
      error.status = response.status;
      throw error;
    }

    return data;
  }

  const api = {
    get: (path) => request(path),
    post: (path, body) => request(path, { method: 'POST', body: body ?? {} }),
    patch: (path, body) => request(path, { method: 'PATCH', body: body ?? {} }),
    del: (path) => request(path, { method: 'DELETE' })
  };

  /* ------------------------------------------------------------------ */
  /* Toasts                                                              */
  /* ------------------------------------------------------------------ */

  function getToastStack() {
    let stack = document.querySelector('.toast-stack');
    if (!stack) {
      stack = document.createElement('div');
      stack.className = 'toast-stack';
      stack.setAttribute('role', 'status');
      stack.setAttribute('aria-live', 'polite');
      document.body.appendChild(stack);
    }
    return stack;
  }

  function toast(message, type = 'success') {
    const stack = getToastStack();
    const element = document.createElement('div');
    element.className = `toast${type === 'error' ? ' is-error' : ''}`;
    element.innerHTML = `${type === 'error' ? icons.alert : icons.checkCircle}<span>${escapeHtml(message)}</span>`;
    stack.appendChild(element);

    window.setTimeout(() => {
      element.classList.add('is-leaving');
      window.setTimeout(() => element.remove(), 220);
    }, 3400);
  }

  /* ------------------------------------------------------------------ */
  /* Auth state                                                          */
  /* ------------------------------------------------------------------ */

  async function getUser(force = false) {
    if (state.userLoaded && !force) return state.user;

    if (!state.userPromise || force) {
      state.userPromise = api
        .get('/api/auth/me')
        .then((data) => {
          state.user = data.user;
          state.userLoaded = true;
          updateAccountArea();
          return state.user;
        })
        .catch(() => {
          state.userLoaded = true;
          return state.user;
        })
        .finally(() => {
          state.userPromise = null;
        });
    }

    return state.userPromise;
  }

  function updateCartBadge(count) {
    document.querySelectorAll('[data-cart-badge]').forEach((badge) => {
      badge.textContent = String(count);
      badge.hidden = !count || count <= 0;
    });
  }

  async function refreshCartBadge() {
    try {
      const data = await api.get('/api/cart');
      updateCartBadge(data.cart.count);
    } catch {
      /* the badge is non-critical */
    }
  }

  /* ------------------------------------------------------------------ */
  /* Header / footer                                                     */
  /* ------------------------------------------------------------------ */

  function renderHeader() {
    const mount = document.getElementById('site-header');
    if (!mount) return;

    const page = document.body.dataset.page || '';
    const params = new URLSearchParams(window.location.search);
    const activeCategory = page === 'home' ? params.get('category') : '';
    const dealsActive = page === 'home' && params.get('deals') === '1';
    const searchTerm = page === 'home' ? params.get('search') || '' : '';
    const ordersActive = page === 'orders' || page === 'order';
    const cartActive = page === 'cart';

    const departments = [
      { label: 'All finds', href: 'index.html#shop', active: !activeCategory && !dealsActive },
      { label: 'Electronics', href: 'index.html?category=Electronics#shop', active: activeCategory === 'Electronics' },
      { label: 'Fashion', href: 'index.html?category=Fashion#shop', active: activeCategory === 'Fashion' },
      { label: 'Home', href: 'index.html?category=Home#shop', active: activeCategory === 'Home' },
      { label: 'Beauty', href: 'index.html?category=Beauty#shop', active: activeCategory === 'Beauty' },
      { label: 'Sports', href: 'index.html?category=Sports#shop', active: activeCategory === 'Sports' }
    ];

    mount.innerHTML = `
      <div class="announcement-bar">
        <div class="container announcement-inner">
          <span class="announcement-item">${icons.truck} Free shipping over ₹9,999</span>
          <span class="announcement-mid">47 curated finds &middot; new season edit</span>
          <span class="announcement-item announcement-right">${icons.returnBox} 30-day easy returns</span>
        </div>
      </div>

      <header class="site-header">
        <div class="container header-inner header-main">
          <a class="brand" href="index.html">
            <span class="brand-mark" aria-hidden="true">N</span>
            <span class="brand-name">NovaCart</span>
          </a>

          <form class="global-search" action="index.html#shop" method="get" role="search">
            <label class="sr-only" for="global-search">Search products, brands and categories</label>
            <input id="global-search" name="search" type="search" value="${escapeHtml(searchTerm)}"
              placeholder="Search products, brands and categories" autocomplete="off">
            <button type="submit" aria-label="Search NovaCart">${icons.search}</button>
          </form>

          <div class="header-actions">
            <a class="header-action header-action-orders${ordersActive ? ' is-active' : ''}" href="orders.html"
              ${ordersActive ? 'aria-current="page"' : ''}>
              ${icons.package}
              <span class="header-action-copy" aria-hidden="true"><small>Returns</small><strong>Orders</strong></span>
              <span class="sr-only">Returns and orders</span>
            </a>

            <div class="header-account" data-account-area>
              <a class="header-action" href="login.html">
                <span class="avatar" aria-hidden="true">${icons.user}</span>
                <span class="header-action-copy" aria-hidden="true"><small>Hello, sign in</small><strong>Account</strong></span>
                <span class="sr-only">Sign in to your account</span>
              </a>
            </div>

            <a class="header-action header-action-cart${cartActive ? ' is-active' : ''}" href="cart.html"
              ${cartActive ? 'aria-current="page"' : ''}>
              <span class="cart-icon-wrap">
                ${icons.cart}
                <span class="cart-badge" data-cart-badge hidden>0</span>
              </span>
              <span class="header-action-copy" aria-hidden="true"><small>Your</small><strong>Cart</strong></span>
              <span class="sr-only">Shopping cart</span>
            </a>
          </div>
        </div>

        <nav class="dept-nav" aria-label="Shop by department">
          <div class="container dept-nav-inner">
            ${departments
              .map(
                (department) => `<a class="dept-link${department.active ? ' is-active' : ''}" href="${department.href}"
                  ${department.active ? 'aria-current="page"' : ''}>${department.label}</a>`
              )
              .join('')}
            <a class="dept-link dept-link-deals${dealsActive ? ' is-active' : ''}" href="index.html?deals=1#shop"
              ${dealsActive ? 'aria-current="page"' : ''}>${icons.tag} Deals</a>
            <span class="dept-note">Free 30-day returns on every order</span>
          </div>
        </nav>
      </header>
    `;
  }

  function updateAccountArea() {
    const area = document.querySelector('[data-account-area]');
    if (!area) return;

    if (state.user) {
      const firstName = state.user.name.split(' ')[0];
      area.innerHTML = `
        <details class="account-menu">
          <summary>
            <span class="avatar" aria-hidden="true">${icons.user}</span>
            <span class="header-action-copy" aria-hidden="true"><small>Hello, ${escapeHtml(firstName)}</small><strong>Account</strong></span>
            <span class="sr-only">Account menu for ${escapeHtml(state.user.name)}</span>
          </summary>
          <div class="account-panel">
            <div class="account-details">
              <strong>${escapeHtml(state.user.name)}</strong>
              <span>${escapeHtml(state.user.email)}</span>
            </div>
            <a href="orders.html">My orders</a>
            <a href="cart.html">My cart</a>
            <button type="button" data-logout>Sign out</button>
          </div>
        </details>
      `;
    } else {
      area.innerHTML = `
        <a class="header-action" href="login.html">
          <span class="avatar" aria-hidden="true">${icons.user}</span>
          <span class="header-action-copy" aria-hidden="true"><small>Hello, sign in</small><strong>Account</strong></span>
          <span class="sr-only">Sign in to your account</span>
        </a>
      `;
    }
  }

  function renderFooter() {
    const mount = document.getElementById('site-footer');
    if (!mount) return;

    mount.innerHTML = `
      <footer class="site-footer">
        <div class="container">
          <div class="footer-grid">
            <div class="footer-brand">
              <a class="brand" href="index.html">
                <span class="brand-mark" aria-hidden="true">N</span>
                <span class="brand-name">NovaCart</span>
              </a>
              <p>47 considered finds across tech, style, home, beauty and sport. A small demo
                marketplace built with Express, SQLite and vanilla JavaScript.</p>
            </div>
            <div class="footer-col">
              <h4>Shop</h4>
              <a href="index.html#shop">All finds</a>
              <a href="index.html?deals=1#shop">Today's deals</a>
              <a href="index.html?category=Electronics#shop">Electronics</a>
              <a href="index.html?category=Fashion#shop">Fashion</a>
              <a href="cart.html">Shopping cart</a>
            </div>
            <div class="footer-col">
              <h4>Account</h4>
              <a href="login.html">Sign in</a>
              <a href="register.html">Create account</a>
              <a href="orders.html">My orders</a>
              <a href="index.html?category=Beauty#shop">Beauty</a>
            </div>
          </div>
          <div class="footer-bottom">
            <span>&copy; <span data-year></span> NovaCart <span class="dot">&bull;</span> Demo storefront</span>
            <span>Free shipping over ₹9,999 <span class="dot">&bull;</span> 30-day returns</span>
          </div>
        </div>
      </footer>
    `;

    const year = mount.querySelector('[data-year]');
    if (year) year.textContent = String(new Date().getFullYear());
  }

  /* ------------------------------------------------------------------ */
  /* Product card                                                        */
  /* ------------------------------------------------------------------ */

  function starsFor(rating) {
    const filled = Math.max(0, Math.min(5, Math.round(Number(rating) || 0)));
    return `${'\u2605'.repeat(filled)}${'\u2606'.repeat(5 - filled)}`;
  }

  function formatCount(value) {
    const count = Number(value) || 0;
    return count.toLocaleString('en-IN');
  }

  function deliveryEstimate(days = 4) {
    const date = new Date();
    let businessDays = 0;
    while (businessDays < days) {
      date.setDate(date.getDate() + 1);
      const day = date.getDay();
      if (day !== 0 && day !== 6) businessDays += 1;
    }
    return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  }

  function productCard(product) {
    const id = Number(product.id);
    const name = escapeHtml(product.name);
    const brand = escapeHtml(product.brand || 'Nova Select');
    const category = escapeHtml(product.category);
    const rating = Number(product.rating) || 0;
    const reviews = Number(product.reviewCount) || 0;
    const price = Number(product.priceCents) || 0;
    const original = Number(product.originalPriceCents) || 0;
    const discount =
      Number(product.discountPercent) ||
      (original > price ? Math.round((1 - price / original) * 100) : 0);
    const stock = Number(product.stock);
    const soldOut = stock <= 0;
    const lowStock = !soldOut && stock <= 10;
    const onSale = original > price && discount > 0;
    const dealBadge =
      onSale && discount >= 10
        ? `<span class="card-deal">-${discount}%<span class="sr-only"> off</span></span>`
        : '';
    const flag = product.featured ? '<span class="card-flag">Bestseller</span>' : '';

    return `
      <article class="product-card">
        <a class="card-media" href="product.html?id=${id}">
          <img src="${escapeHtml(product.image)}" alt="${name}" loading="lazy" width="400" height="400">
          <span aria-hidden="true">${dealBadge}${flag}</span>
          <span class="card-category" aria-hidden="true">${category}</span>
        </a>
        <div class="card-body">
          <span class="card-brand">${brand}</span>
          <h3 class="card-title"><a href="product.html?id=${id}">${name}</a></h3>
          <div class="card-rating">
            <span class="stars" aria-hidden="true">${starsFor(rating)}</span>
            <span class="rating-value" aria-hidden="true">${rating.toFixed(1)}</span>
            <span class="review-count" aria-hidden="true">(${formatCount(reviews)})</span>
            <span class="sr-only">Rated ${rating.toFixed(1)} out of 5 from ${formatCount(reviews)} reviews</span>
          </div>
          <div class="card-price-row">
            <span class="price">${money(price)}</span>
            ${onSale ? `<span class="price-was"><span class="sr-only">List price </span>${money(original)}</span>` : ''}
            ${onSale && discount < 10 ? `<span class="price-off">${discount}% off</span>` : ''}
          </div>
          <p class="card-delivery">Free delivery <strong>${deliveryEstimate(4)}</strong></p>
          ${lowStock ? `<p class="card-stock">Only ${stock} left</p>` : ''}
          <button class="card-add" type="button" data-add-to-cart="${id}" data-product-name="${name}"
            ${soldOut ? 'disabled' : ''}>${soldOut ? 'Out of stock' : 'Add to cart'}</button>
        </div>
      </article>
    `;
  }

  function skeletonCards(count = 8) {
    return Array.from({ length: count })
      .map(
        () => `
      <div class="skeleton-card" aria-hidden="true">
        <div class="skeleton skeleton-media"></div>
        <div class="skeleton skeleton-line"></div>
        <div class="skeleton skeleton-line short"></div>
      </div>`
      )
      .join('');
  }

  /* ------------------------------------------------------------------ */
  /* Global interactions                                                 */
  /* ------------------------------------------------------------------ */

  document.addEventListener('click', async (event) => {
    const addButton = event.target.closest('[data-add-to-cart]');
    if (addButton) {
      event.preventDefault();
      if (addButton.disabled) return;

      const productId = Number(addButton.dataset.addToCart);
      const quantity = Math.max(1, Number(addButton.dataset.quantity) || 1);
      const productName = addButton.dataset.productName || 'Item';
      const buyNow = addButton.hasAttribute('data-buy-now');

      addButton.disabled = true;
      addButton.setAttribute('aria-busy', 'true');
      try {
        const data = await api.post('/api/cart', { productId, quantity });
        updateCartBadge(data.cart.count);
        if (buyNow) {
          window.location.href = 'checkout.html';
          return;
        }
        toast(`${productName} added to cart.`);
      } catch (error) {
        toast(error.message, 'error');
      } finally {
        addButton.disabled = false;
        addButton.removeAttribute('aria-busy');
      }
      return;
    }

    const logoutButton = event.target.closest('[data-logout]');
    if (logoutButton) {
      logoutButton.disabled = true;
      try {
        await api.post('/api/auth/logout');
      } catch {
        /* sign out locally regardless */
      }
      state.user = null;
      state.userLoaded = true;
      updateAccountArea();
      updateCartBadge(0);
      toast('You have been signed out.');
      window.location.href = 'index.html';
      return;
    }

    if (!event.target.closest('.account-menu')) {
      document.querySelectorAll('.account-menu[open]').forEach((menu) => menu.removeAttribute('open'));
    }
  });

  function init() {
    renderHeader();
    renderFooter();
    getUser().then(() => refreshCartBadge());
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  return {
    api,
    money,
    escapeHtml,
    formatDate,
    toast,
    getUser,
    updateCartBadge,
    refreshCartBadge,
    productCard,
    skeletonCards,
    starsFor,
    formatCount,
    deliveryEstimate,
    icons
  };
})();
