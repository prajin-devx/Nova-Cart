/* Checkout page: auth gate, order summary and order submission. */
document.addEventListener('DOMContentLoaded', async () => {
  const loading = document.getElementById('checkout-loading');
  const gate = document.getElementById('checkout-gate');
  const emptyState = document.getElementById('checkout-empty');
  const content = document.getElementById('checkout-content');
  const summaryMount = document.getElementById('checkout-summary');
  const form = document.getElementById('checkout-form');
  const errorBox = document.getElementById('checkout-error');
  const placeButton = document.getElementById('place-order-btn');
  if (!form || !summaryMount) return;

  let cart = null;

  const user = await NC.getUser();
  if (!user) {
    loading.classList.add('hidden');
    gate.classList.remove('hidden');
    return;
  }

  try {
    const data = await NC.api.get('/api/cart');
    cart = data.cart;

    if (cart.items.length === 0) {
      loading.classList.add('hidden');
      emptyState.classList.remove('hidden');
      return;
    }

    document.getElementById('fullName').value = user.name || '';
    document.getElementById('email').value = user.email || '';
    renderSummary();
    loading.classList.add('hidden');
    content.classList.remove('hidden');
  } catch (error) {
    loading.classList.add('hidden');
    gate.classList.remove('hidden');
    gate.innerHTML = `
      <div class="empty-state">
        <h3>Checkout is unavailable</h3>
        <p>${NC.escapeHtml(error.message)}</p>
        <button class="btn btn-ghost" type="button" data-retry-checkout>Try again</button>
      </div>`;
  }

  gate.addEventListener('click', (event) => {
    if (event.target.closest('[data-retry-checkout]')) window.location.reload();
  });

  function renderSummary() {
    const itemRows = cart.items
      .map(
        (item) => `
        <div class="summary-item">
          <img src="${NC.escapeHtml(item.image)}" alt="">
          <div class="summary-item-info">
            <strong>${NC.escapeHtml(item.name)}</strong>
            <span>Qty ${item.quantity}</span>
          </div>
          <span class="summary-item-price">${NC.money(item.lineTotalCents)}</span>
        </div>`
      )
      .join('');

    summaryMount.innerHTML = `
      <h2>Order summary</h2>
      <div class="checkout-items">${itemRows}</div>
      <div class="summary-row">
        <span>Subtotal</span>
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
      <p class="secure-note">
        ${NC.icons.lock}
        Your order is protected by our demo checkout. You can review everything before confirming.
      </p>`;

    placeButton.textContent = `Place order · ${NC.money(cart.totalCents)}`;
  }

  function showError(message) {
    errorBox.textContent = message;
    errorBox.classList.add('is-visible');
    errorBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorBox.classList.remove('is-visible');

    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    const formData = new FormData(form);
    const payload = {
      fullName: formData.get('fullName'),
      email: formData.get('email'),
      address: formData.get('address'),
      city: formData.get('city'),
      postalCode: formData.get('postalCode'),
      country: formData.get('country'),
      paymentMethod: formData.get('paymentMethod') || 'card'
    };

    placeButton.disabled = true;
    placeButton.textContent = 'Placing order…';

    try {
      const data = await NC.api.post('/api/orders', payload);
      NC.updateCartBadge(0);
      window.location.href = `order.html?id=${data.orderId}&placed=1`;
    } catch (error) {
      placeButton.disabled = false;
      placeButton.textContent = cart ? `Place order · ${NC.money(cart.totalCents)}` : 'Place order';
      if (error.status === 401) {
        window.location.href = 'login.html?redirect=checkout.html';
        return;
      }
      showError(error.message);
    }
  });
});
