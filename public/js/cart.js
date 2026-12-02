/* Cart page: quantity updates, removals and checkout entry point. */
document.addEventListener('DOMContentLoaded', () => {
  const loading = document.getElementById('cart-loading');
  const empty = document.getElementById('cart-empty');
  const content = document.getElementById('cart-content');
  const itemsMount = document.getElementById('cart-items');
  const summaryMount = document.getElementById('cart-summary');
  const subtitle = document.getElementById('cart-subtitle');
  if (!itemsMount || !summaryMount) return;

  const emptyMarkup = empty.innerHTML;
  let cart = null;
  let updating = false;

  loadCart();

  async function loadCart() {
    try {
      const data = await NC.api.get('/api/cart');
      cart = data.cart;
      render();
    } catch (error) {
      loading.classList.add('hidden');
      content.classList.add('hidden');
      empty.classList.remove('hidden');
      empty.innerHTML = `
        <div class="empty-state">
          <h3>We couldn't load your cart</h3>
          <p>${NC.escapeHtml(error.message)}</p>
          <button class="btn btn-ghost" type="button" data-retry>Try again</button>
        </div>`;
    }
  }

  function render() {
    if (!cart) return;

    NC.updateCartBadge(cart.count);
    loading.classList.add('hidden');

    if (cart.items.length === 0) {
      empty.innerHTML = emptyMarkup;
      empty.classList.remove('hidden');
      content.classList.add('hidden');
      if (subtitle) subtitle.textContent = 'A few favourites, ready when you are.';
      return;
    }

    empty.classList.add('hidden');
    content.classList.remove('hidden');

    if (subtitle) {
      subtitle.textContent = `${cart.count} ${cart.count === 1 ? 'item' : 'items'} in your bag.`;
    }

    itemsMount.innerHTML = cart.items.map(renderItem).join('');
    summaryMount.innerHTML = renderSummary();
  }

  function renderItem(item) {
    const name = NC.escapeHtml(item.name);
    return `
      <article class="cart-item" data-product-id="${item.productId}">
        <a class="cart-item-media" href="product.html?id=${item.productId}" aria-label="View ${name}">
          <img src="${NC.escapeHtml(item.image)}" alt="${name}">
        </a>
        <div class="cart-item-info">
          <h3><a href="product.html?id=${item.productId}">${name}</a></h3>
          <div class="cart-item-category">${NC.escapeHtml(item.category)}</div>
          <div class="cart-item-controls">
            <div class="qty-control qty-control-sm" role="group" aria-label="Quantity for ${name}">
              <button type="button" data-cart-minus
                ${item.quantity <= 1 ? 'disabled' : ''}><span aria-hidden="true">&minus;</span><span class="sr-only">Decrease quantity</span></button>
              <span class="qty-value">${item.quantity}</span>
              <button type="button" data-cart-plus
                ${item.quantity >= item.stock ? 'disabled' : ''}><span aria-hidden="true">+</span><span class="sr-only">Increase quantity</span></button>
            </div>
            <button type="button" class="remove-btn" data-remove>Remove</button>
          </div>
        </div>
        <div class="cart-item-price">
          <span class="unit-price">${NC.money(item.priceCents)} each</span>
          <span class="line-total">${NC.money(item.lineTotalCents)}</span>
        </div>
      </article>`;
  }

  function renderSummary() {
    const threshold = cart.freeShippingThresholdCents;
    const remaining = Math.max(threshold - cart.subtotalCents, 0);
    const progress = Math.min(100, Math.round((cart.subtotalCents / threshold) * 100));
    const meterText =
      remaining > 0
        ? `Add ${NC.money(remaining)} for free shipping`
        : 'Free shipping unlocked — nice one';

    return `
      <aside class="summary-card">
        <h2>Order summary</h2>
        <div class="summary-row">
          <span>Subtotal (${cart.count} ${cart.count === 1 ? 'item' : 'items'})</span>
          <strong>${NC.money(cart.subtotalCents)}</strong>
        </div>
        <div class="summary-row">
          <span>Shipping</span>
          <strong>${cart.shippingCents === 0 ? 'Free' : NC.money(cart.shippingCents)}</strong>
        </div>
        <div class="summary-total">
          <span>Total</span>
          <span>${NC.money(cart.totalCents)}</span>
        </div>
        <div class="shipping-meter${remaining === 0 ? ' is-unlocked' : ''}">
          <div class="shipping-meter-head">
            <span>${meterText}</span>
            <span>${NC.money(threshold)}</span>
          </div>
          <div class="shipping-meter-track" role="progressbar" aria-label="Progress toward free shipping"
            aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress}">
            <span class="shipping-meter-fill" style="width: ${progress}%"></span>
          </div>
        </div>
        <button class="btn btn-primary btn-block" type="button" id="checkout-btn">
          Proceed to checkout
        </button>
        <a class="link-quiet" href="index.html#shop">Continue shopping</a>
      </aside>`;
  }

  async function changeQuantity(productId, quantity) {
    if (updating) return;
    if (quantity <= 0) {
      removeItem(productId);
      return;
    }

    updating = true;
    try {
      const data = await NC.api.patch(`/api/cart/${productId}`, { quantity });
      cart = data.cart;
      render();
    } catch (error) {
      NC.toast(error.message, 'error');
    } finally {
      updating = false;
    }
  }

  async function removeItem(productId) {
    if (updating) return;
    updating = true;
    try {
      const data = await NC.api.del(`/api/cart/${productId}`);
      cart = data.cart;
      render();
      NC.toast('Item removed from cart.');
    } catch (error) {
      NC.toast(error.message, 'error');
    } finally {
      updating = false;
    }
  }

  itemsMount.addEventListener('click', (event) => {
    const row = event.target.closest('[data-product-id]');
    if (!row || !cart) return;

    const productId = Number(row.dataset.productId);
    const item = cart.items.find((entry) => entry.productId === productId);
    if (!item) return;

    if (event.target.closest('[data-cart-plus]')) {
      changeQuantity(productId, item.quantity + 1);
    } else if (event.target.closest('[data-cart-minus]')) {
      changeQuantity(productId, item.quantity - 1);
    } else if (event.target.closest('[data-remove]')) {
      removeItem(productId);
    }
  });

  summaryMount.addEventListener('click', async (event) => {
    const button = event.target.closest('#checkout-btn');
    if (!button) return;

    button.disabled = true;
    const user = await NC.getUser();
    window.location.href = user ? 'checkout.html' : 'login.html?redirect=checkout.html';
  });

  empty.addEventListener('click', (event) => {
    if (event.target.closest('[data-retry]')) {
      loading.classList.remove('hidden');
      empty.classList.add('hidden');
      loadCart();
    }
  });
});
