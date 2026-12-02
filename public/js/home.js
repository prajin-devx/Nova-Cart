/* Home page: deals rail, filters, search and sort for the marketplace. */
document.addEventListener('DOMContentLoaded', () => {
  const grid = document.getElementById('product-grid');
  if (!grid) return;

  const rail = document.getElementById('deals-rail');
  const countLabel = document.getElementById('result-count');
  const subtitle = document.getElementById('shop-subtitle');
  const sortSelect = document.getElementById('sort-select');
  const activeMount = document.getElementById('active-filters');
  const categoryMount = document.getElementById('filter-categories');
  const filterPanel = document.getElementById('filter-panel');
  const filterToggle = document.querySelector('[data-toggle-filters]');
  const filterBadge = document.getElementById('filter-badge');
  const dealsCheckbox = document.querySelector('[data-filter-deals]');
  const stockCheckbox = document.querySelector('[data-filter-stock]');
  const headerSearch = document.getElementById('global-search');

  const PRICE_RANGES = {
    'under-2k': { label: 'Under ₹2,000', minPrice: 0, maxPrice: 199900 },
    '2k-4k': { label: '₹2,000 to ₹4,000', minPrice: 200000, maxPrice: 399900 },
    '4k-8k': { label: '₹4,000 to ₹8,000', minPrice: 400000, maxPrice: 799900 },
    '8k-20k': { label: '₹8,000 to ₹20,000', minPrice: 800000, maxPrice: 1999900 },
    'over-20k': { label: '₹20,000 & above', minPrice: 2000000, maxPrice: null }
  };

  const params = new URLSearchParams(window.location.search);
  const state = {
    category: params.get('category') || 'All',
    search: (params.get('search') || '').trim(),
    deals: params.get('deals') === '1',
    minRating: Number(params.get('minRating')) || 0,
    priceKey: PRICE_RANGES[params.get('price')] ? params.get('price') : '',
    inStock: params.get('inStock') === '1',
    sort: params.get('sort') || 'featured'
  };

  let catalogTotal = 0;
  let requestSeq = 0;

  grid.innerHTML = NC.skeletonCards(9);
  if (rail) rail.innerHTML = NC.skeletonCards(4);

  NC.api
    .get('/api/categories')
    .then((data) => {
      const categories = data.categories || [];
      catalogTotal = categories.reduce((sum, category) => sum + category.count, 0);
      if (state.category !== 'All' && !categories.some((category) => category.name === state.category)) {
        state.category = 'All';
      }
      renderCategoryFilters(categories);
      const dealCount = document.getElementById('deal-count');
      if (dealCount) dealCount.textContent = String(data.dealCount || 0);
      categories.forEach((category) => {
        document.querySelectorAll(`[data-category-count="${category.name}"]`).forEach((label) => {
          label.textContent = `${category.count} ${category.count === 1 ? 'find' : 'finds'}`;
        });
      });
    })
    .catch(() => renderCategoryFilters([]))
    .finally(() => {
      syncControls();
      updateDepartmentNav();
      loadProducts();
      loadDeals();
    });

  function renderCategoryFilters(categories) {
    const rows = [
      { name: 'All', count: categories.reduce((sum, category) => sum + category.count, 0), label: 'All finds' },
      ...categories.map((category) => ({
        name: category.name,
        count: category.count,
        label: category.name
      }))
    ];

    categoryMount.innerHTML = rows
      .map(
        (row) => `
        <label class="filter-option">
          <input type="radio" name="category-filter" value="${NC.escapeHtml(row.name)}"
            ${state.category === row.name ? 'checked' : ''}>
          <span>${NC.escapeHtml(row.label)}</span>
          <span class="filter-count">${row.count}</span>
        </label>`
      )
      .join('');
  }

  function syncControls() {
    categoryMount.querySelectorAll('input[name="category-filter"]').forEach((input) => {
      input.checked = input.value === state.category;
    });
    if (dealsCheckbox) dealsCheckbox.checked = state.deals;
    if (stockCheckbox) stockCheckbox.checked = state.inStock;
    document.querySelectorAll('input[name="rating-filter"]').forEach((input) => {
      input.checked = Number(input.value) === state.minRating;
    });
    document.querySelectorAll('input[name="price-filter"]').forEach((input) => {
      input.checked = input.value === state.priceKey;
    });
    if (sortSelect) sortSelect.value = state.sort;

    const activeCount =
      (state.category !== 'All' ? 1 : 0) +
      (state.deals ? 1 : 0) +
      (state.minRating ? 1 : 0) +
      (state.priceKey ? 1 : 0) +
      (state.inStock ? 1 : 0);

    if (filterBadge) {
      filterBadge.textContent = String(activeCount);
      filterBadge.hidden = activeCount === 0;
    }

    if (subtitle) {
      if (state.search) {
        subtitle.textContent = `Results for “${state.search}” across the marketplace.`;
      } else if (state.category !== 'All') {
        subtitle.textContent = `${state.category} picks, ready to ship.`;
      } else if (state.deals) {
        subtitle.textContent = 'Every find on sale right now, sorted your way.';
      } else {
        subtitle.textContent = 'Browse the full collection, or narrow it down.';
      }
    }

    renderActiveFilters();
  }

  function renderActiveFilters() {
    const chips = [];

    if (state.search) {
      chips.push(
        `<button class="filter-chip" type="button" data-clear-filter="search">
          <span class="sr-only">Remove search filter: </span>“${NC.escapeHtml(state.search)}” <span aria-hidden="true">&times;</span></button>`
      );
    }
    if (state.category !== 'All') {
      chips.push(
        `<button class="filter-chip" type="button" data-clear-filter="category">
          <span class="sr-only">Remove filter: </span>${NC.escapeHtml(state.category)} <span aria-hidden="true">&times;</span></button>`
      );
    }
    if (state.deals) {
      chips.push(
        `<button class="filter-chip" type="button" data-clear-filter="deals">
          <span class="sr-only">Remove filter: </span>On sale <span aria-hidden="true">&times;</span></button>`
      );
    }
    if (state.minRating) {
      chips.push(
        `<button class="filter-chip" type="button" data-clear-filter="rating">
          <span class="sr-only">Remove filter: </span>${state.minRating}&#9733; &amp; up <span aria-hidden="true">&times;</span></button>`
      );
    }
    if (state.priceKey) {
      chips.push(
        `<button class="filter-chip" type="button" data-clear-filter="price">
          <span class="sr-only">Remove filter: </span>${PRICE_RANGES[state.priceKey].label} <span aria-hidden="true">&times;</span></button>`
      );
    }
    if (state.inStock) {
      chips.push(
        `<button class="filter-chip" type="button" data-clear-filter="stock">
          <span class="sr-only">Remove filter: </span>In stock <span aria-hidden="true">&times;</span></button>`
      );
    }

    activeMount.innerHTML = chips.join('');
    activeMount.hidden = chips.length === 0;
  }

  function buildParams(includeSort = true) {
    const query = new URLSearchParams();
    if (state.category !== 'All') query.set('category', state.category);
    if (state.search) query.set('search', state.search);
    if (state.deals) query.set('deals', '1');
    if (state.minRating) query.set('minRating', String(state.minRating));
    if (state.priceKey) {
      const range = PRICE_RANGES[state.priceKey];
      query.set('minPrice', String(range.minPrice));
      if (range.maxPrice !== null) query.set('maxPrice', String(range.maxPrice));
    }
    if (state.inStock) query.set('inStock', '1');
    if (includeSort) query.set('sort', state.sort);
    return query;
  }

  function updateUrl() {
    const query = buildParams(false);
    if (state.sort !== 'featured') query.set('sort', state.sort);
    const suffix = query.toString();
    try {
      window.history.replaceState(null, '', `${window.location.pathname}${suffix ? `?${suffix}` : ''}#shop`);
    } catch {
      /* history is unavailable in sandboxed previews */
    }
    updateDepartmentNav();
  }

  function updateDepartmentNav() {
    document.querySelectorAll('.dept-link').forEach((link) => {
      const href = link.getAttribute('href') || '';
      let active = false;

      if (href.includes('deals=1')) {
        active = state.deals;
      } else if (href.includes('category=')) {
        const value = decodeURIComponent(href.split('category=')[1].split('#')[0]);
        active = !state.deals && state.category === value;
      } else {
        active = !state.deals && state.category === 'All';
      }

      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  }

  async function loadProducts() {
    const seq = ++requestSeq;
    if (!grid.querySelector('.product-card')) grid.innerHTML = NC.skeletonCards(9);
    grid.setAttribute('aria-busy', 'true');

    try {
      const data = await NC.api.get(`/api/products?${buildParams().toString()}&limit=60`);
      if (seq !== requestSeq) return;
      renderProducts(data.products, data.total);
      updateUrl();
    } catch (error) {
      if (seq !== requestSeq) return;
      countLabel.textContent = '';
      grid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1">
          <h3>We couldn't load the marketplace</h3>
          <p>${NC.escapeHtml(error.message)}</p>
          <button class="btn btn-ghost" type="button" data-retry>Try again</button>
        </div>`;
    } finally {
      if (seq === requestSeq) grid.removeAttribute('aria-busy');
    }
  }

  function renderProducts(products, total) {
    const countText =
      catalogTotal > 0 && total !== catalogTotal ? `${total} of ${catalogTotal} finds` : `${total} finds`;
    countLabel.textContent = countText;

    if (!products.length) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.35-4.35"/></svg>
          <h3>Nothing matched those filters</h3>
          <p>Try a different keyword, raise your price range or clear the filters.</p>
          <button class="btn btn-ghost" type="button" data-clear-filters>Clear filters</button>
        </div>`;
      return;
    }

    grid.innerHTML = products.map((product) => NC.productCard(product)).join('');
  }

  async function loadDeals() {
    if (!rail) return;
    try {
      const data = await NC.api.get('/api/products?deals=1&sort=discount&limit=8');
      rail.innerHTML = data.products.map((product) => NC.productCard(product)).join('');
      rail.removeAttribute('aria-busy');
    } catch {
      rail.innerHTML = '<p class="rail-note">Deals are taking a short break. Try again soon.</p>';
    }
  }

  function clearFilter(key) {
    if (key === 'search') {
      state.search = '';
      if (headerSearch) headerSearch.value = '';
    } else if (key === 'category') {
      state.category = 'All';
    } else if (key === 'deals') {
      state.deals = false;
    } else if (key === 'rating') {
      state.minRating = 0;
    } else if (key === 'price') {
      state.priceKey = '';
    } else if (key === 'stock') {
      state.inStock = false;
    }
    syncControls();
    loadProducts();
  }

  function clearAll() {
    state.category = 'All';
    state.search = '';
    state.deals = false;
    state.minRating = 0;
    state.priceKey = '';
    state.inStock = false;
    if (headerSearch) headerSearch.value = '';
    syncControls();
    loadProducts();
  }

  filterPanel.addEventListener('change', (event) => {
    const input = event.target;
    if (input.name === 'category-filter') {
      state.category = input.value;
    } else if (input.matches('[data-filter-deals]')) {
      state.deals = input.checked;
    } else if (input.name === 'rating-filter') {
      state.minRating = Number(input.value) || 0;
    } else if (input.name === 'price-filter') {
      state.priceKey = input.value;
    } else if (input.matches('[data-filter-stock]')) {
      state.inStock = input.checked;
    } else {
      return;
    }
    syncControls();
    loadProducts();
  });

  filterPanel.addEventListener('click', (event) => {
    if (event.target.closest('[data-clear-filters]')) clearAll();
  });

  activeMount.addEventListener('click', (event) => {
    const chip = event.target.closest('[data-clear-filter]');
    if (chip) clearFilter(chip.dataset.clearFilter);
  });

  sortSelect.addEventListener('change', () => {
    state.sort = sortSelect.value;
    loadProducts();
  });

  if (filterToggle) {
    filterToggle.addEventListener('click', () => {
      const isOpen = filterPanel.classList.toggle('is-open');
      filterToggle.setAttribute('aria-expanded', String(isOpen));
    });
  }

  grid.addEventListener('click', (event) => {
    if (event.target.closest('[data-clear-filters]')) clearAll();
    if (event.target.closest('[data-retry]')) loadProducts();
  });

  // The header search submits normally; this keeps the in-page field in sync.
  if (headerSearch && state.search) headerSearch.value = state.search;
});
