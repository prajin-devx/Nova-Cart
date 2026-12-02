/* Order detail / confirmation page. */
document.addEventListener('DOMContentLoaded', async () => {
  const loading = document.getElementById('order-loading');
  const gate = document.getElementById('order-gate');
  const errorMount = document.getElementById('order-error');
  const content = document.getElementById('order-content');
  if (!content) return;

  const params = new URLSearchParams(window.location.search);
  const orderId = Number(params.get('id'));
  const isNewOrder = params.get('placed') === '1';

  if (!orderId) {
    loading.classList.add('hidden');
    showError('That order link looks incomplete.');
    return;
  }

  const user = await NC.getUser();
  if (!user) {
    loading.classList.add('hidden');
    gate.classList.remove('hidden');
    return;
  }

  try {
    const data = await NC.api.get(`/api/orders/${orderId}`);
    loading.classList.add('hidden');
    render(data.order);
  } catch (error) {
    loading.classList.add('hidden');
    if (error.status === 401) {
      gate.classList.remove('hidden');
    } else {
      showError(error.message);
    }
  }

  function render(order) {
    document.title = `Order #${order.id} — NovaCart`;
    document.getElementById('order-crumb').textContent = `Order #${order.id}`;

    const status = ['processing', 'shipped', 'delivered', 'cancelled'].includes(order.status)
      ? order.status
      : 'processing';

    document.getElementById('order-title').textContent = `Order #${order.id}`;
    document.getElementById('order-date').textContent = `Placed ${NC.formatDate(order.createdAt)}`;

    const statusBadge = document.getElementById('order-status');
    statusBadge.textContent = order.status;
    statusBadge.className = `status-badge status-${status}`;

    if (isNewOrder) {
      const success = document.getElementById('order-success');
      document.getElementById('success-order-id').textContent = String(order.id);
      document.getElementById('success-email').textContent = order.email;
      success.classList.remove('hidden');
      success.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    document.getElementById('order-items').innerHTML = order.items
      .map(
        (item) => `
        <div class="order-line">
          <img src="${NC.escapeHtml(item.image)}" alt="${NC.escapeHtml(item.name)}" loading="lazy">
          <div class="order-line-info">
            <strong>${NC.escapeHtml(item.name)}</strong>
            <span>${NC.money(item.priceCents)} &times; ${item.quantity}</span>
          </div>
          <span class="order-line-price">${NC.money(item.lineTotalCents)}</span>
        </div>`
      )
      .join('');

    const paymentLabel = order.paymentMethod === 'cod' ? 'Cash on delivery' : 'Credit card (demo)';

    document.getElementById('order-summary').innerHTML = `
      <h2>Summary</h2>
      <div class="summary-row">
        <span>Subtotal</span>
        <strong>${NC.money(order.subtotalCents)}</strong>
      </div>
      <div class="summary-row">
        <span>Shipping</span>
        <strong>${order.shippingCents === 0 ? 'Free' : NC.money(order.shippingCents)}</strong>
      </div>
      <div class="summary-total">
        <span>Total</span>
        <span>${NC.money(order.totalCents)}</span>
      </div>
      <div class="summary-row" style="margin-top: 14px">
        <span>Payment</span>
        <strong>${paymentLabel}</strong>
      </div>`;

    document.getElementById('order-address').innerHTML = `
      <strong>${NC.escapeHtml(order.fullName)}</strong><br>
      ${NC.escapeHtml(order.address)}<br>
      ${NC.escapeHtml(order.city)}, ${NC.escapeHtml(order.postalCode)}<br>
      ${NC.escapeHtml(order.country)}<br>
      <span style="color: var(--muted)">${NC.escapeHtml(order.email)}</span>`;

    content.classList.remove('hidden');
  }

  function showError(message) {
    errorMount.innerHTML = `
      <div class="empty-state">
        <h3>Order unavailable</h3>
        <p>${NC.escapeHtml(message || 'We could not find that order.')}</p>
        <a class="btn btn-primary" href="orders.html">Back to my orders</a>
      </div>`;
    errorMount.classList.remove('hidden');
  }
});
