/* Orders page: list every order belonging to the signed-in shopper. */
document.addEventListener('DOMContentLoaded', async () => {
  const loading = document.getElementById('orders-loading');
  const gate = document.getElementById('orders-gate');
  const empty = document.getElementById('orders-empty');
  const errorMount = document.getElementById('orders-error');
  const list = document.getElementById('orders-list');
  const statsMount = document.getElementById('orders-stats');
  if (!list) return;

  const user = await NC.getUser();
  if (!user) {
    loading.classList.add('hidden');
    gate.classList.remove('hidden');
    return;
  }

  try {
    const data = await NC.api.get('/api/orders');
    loading.classList.add('hidden');

    if (data.orders.length === 0) {
      empty.classList.remove('hidden');
      return;
    }

    renderStats(data.orders);
    list.innerHTML = data.orders.map(renderOrder).join('');
    list.classList.remove('hidden');
  } catch (error) {
    loading.classList.add('hidden');
    errorMount.innerHTML = `
      <div class="empty-state">
        <h3>We couldn't load your orders</h3>
        <p>${NC.escapeHtml(error.message)}</p>
        <button class="btn btn-ghost" type="button" id="retry-orders">Try again</button>
      </div>`;
    errorMount.classList.remove('hidden');
    const retry = document.getElementById('retry-orders');
    if (retry) retry.addEventListener('click', () => window.location.reload());
  }

  function renderStats(orders) {
    if (!statsMount || orders.length === 0) return;

    const itemCount = orders.reduce(
      (sum, order) => sum + order.items.reduce((itemSum, item) => itemSum + item.quantity, 0),
      0
    );
    const totalSpent = orders.reduce((sum, order) => sum + order.totalCents, 0);

    statsMount.innerHTML = `
      <div class="order-stat">
        <span>Orders placed</span>
        <strong>${orders.length}</strong>
      </div>
      <div class="order-stat">
        <span>Items purchased</span>
        <strong>${itemCount}</strong>
      </div>
      <div class="order-stat">
        <span>Total spent</span>
        <strong>${NC.money(totalSpent)}</strong>
      </div>`;
    statsMount.classList.remove('hidden');
  }

  function renderOrder(order) {
    const totalQty = order.items.reduce((sum, item) => sum + item.quantity, 0);
    const thumbs = order.items
      .slice(0, 4)
      .map((item) => `<img src="${NC.escapeHtml(item.image)}" alt="" loading="lazy">`)
      .join('');

    const names = order.items.map((item) => item.name);
    const nameSummary =
      names.slice(0, 2).join(', ') + (names.length > 2 ? ` + ${names.length - 2} more` : '');
    const status = ['processing', 'shipped', 'delivered', 'cancelled'].includes(order.status)
      ? order.status
      : 'processing';

    return `
      <article class="order-card">
        <div class="order-card-head">
          <div>
            <div class="order-number">Order #${order.id}</div>
            <div class="order-date">Placed ${NC.formatDate(order.createdAt)}</div>
          </div>
          <div class="order-head-right">
            <span class="status-badge status-${status}">${NC.escapeHtml(order.status)}</span>
            <span class="order-total">${NC.money(order.totalCents)}</span>
          </div>
        </div>
        <div class="order-card-body">
          <div class="order-thumbs">${thumbs}</div>
          <div class="order-item-summary">
            ${NC.escapeHtml(nameSummary)}
            <span>${totalQty} ${totalQty === 1 ? 'item' : 'items'}</span>
          </div>
          <div class="order-card-actions">
            <a class="btn btn-ghost btn-sm" href="order.html?id=${order.id}">View details</a>
          </div>
        </div>
      </article>`;
  }
});
