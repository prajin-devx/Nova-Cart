/* Product detail page: gallery, buy box, quantity and related products. */
document.addEventListener('DOMContentLoaded', () => {
  const mount = document.getElementById('product-detail');
  if (!mount) return;

  const crumb = document.getElementById('breadcrumb-product');
  const crumbCategory = document.getElementById('breadcrumb-category');
  const relatedSection = document.getElementById('related-section');
  const relatedGrid = document.getElementById('related-grid');

  const productId = Number(new URLSearchParams(window.location.search).get('id'));
  if (!productId) {
    renderNotFound('We could not find that product.');
    return;
  }

  NC.api
    .get(`/api/products/${productId}`)
    .then((data) => {
      renderProduct(data.product);
      loadRelated(data.product);
    })
    .catch((error) => renderNotFound(error.message));

  function renderProduct(product) {
    document.title = `${product.name} — NovaCart`;
    if (crumb) crumb.textContent = product.name;
    if (crumbCategory) {
      crumbCategory.textContent = product.category;
      crumbCategory.href = `index.html?category=${encodeURIComponent(product.category)}#shop`;
    }

    const stock = Number(product.stock);
    const soldOut = stock <= 0;
    const rating = Number(product.rating) || 0;
    const reviews = Number(product.reviewCount) || 0;
    const price = Number(product.priceCents) || 0;
    const original = Number(product.originalPriceCents) || 0;
    const discount =
      Number(product.discountPercent) ||
      (original > price ? Math.round((1 - price / original) * 100) : 0);
    const onSale = original > price && discount > 0;
    const gallery = Array.isArray(product.gallery) && product.gallery.length ? product.gallery : [product.image];
    const highlights = Array.isArray(product.highlights) ? product.highlights : [];

    let stockClass = 'stock-pill';
    let stockText = `In stock — ${stock} available`;
    if (soldOut) {
      stockClass += ' out';
      stockText = 'Out of stock';
    } else if (stock <= 5) {
      stockClass += ' low';
      stockText = `Low stock — only ${stock} left`;
    }

    mount.innerHTML = `
      <div class="product-detail">
        <div class="detail-media">
          <div class="gallery-main">
            <img id="gallery-main-image" src="${NC.escapeHtml(gallery[0])}" alt="${NC.escapeHtml(product.name)}">
            ${onSale ? `<span class="detail-deal">-${discount}%<span class="sr-only"> off</span></span>` : ''}
            ${product.featured ? '<span class="detail-flag">Bestseller</span>' : ''}
          </div>
          ${
            gallery.length > 1
              ? `<div class="gallery-thumbs" role="group" aria-label="Product photos">
                   ${gallery
                     .map(
                       (image, index) => `
                       <button class="gallery-thumb${index === 0 ? ' is-active' : ''}" type="button"
                         data-gallery-index="${index}" aria-label="View photo ${index + 1} of ${gallery.length}"
                         aria-pressed="${index === 0}">
                         <img src="${NC.escapeHtml(image)}" alt="">
                       </button>`
                     )
                     .join('')}
                 </div>`
              : ''
          }
        </div>

        <div class="detail-info">
          <div class="detail-labels">
            <span class="category-label">${NC.escapeHtml(product.category)}</span>
            <span class="detail-brand">${NC.escapeHtml(product.brand || 'Nova Select')}</span>
          </div>
          <h1>${NC.escapeHtml(product.name)}</h1>

          <div class="detail-rating-row">
            <span class="stars stars-lg" aria-hidden="true">${NC.starsFor(rating)}</span>
            <strong class="rating-big" aria-hidden="true">${rating.toFixed(1)}</strong>
            <span class="review-link" aria-hidden="true">${NC.formatCount(reviews)} ratings</span>
            <span class="sr-only">Rated ${rating.toFixed(1)} out of 5 from ${NC.formatCount(reviews)} ratings</span>
          </div>

          <div class="detail-price-block">
            <span class="detail-price">${NC.money(price)}</span>
            ${onSale ? `<span class="detail-price-was"><span class="sr-only">List price </span><s>${NC.money(original)}</s></span>` : ''}
            ${onSale ? `<span class="detail-save">You save ${NC.money(original - price)} (${discount}%)</span>` : ''}
          </div>

          <p class="detail-description">${NC.escapeHtml(product.description)}</p>

          ${
            highlights.length
              ? `<div class="detail-highlights">
                   <h2>About this item</h2>
                   <ul>${highlights.map((highlight) => `<li>${NC.escapeHtml(highlight)}</li>`).join('')}</ul>
                 </div>`
              : ''
          }

          <dl class="detail-specs">
            <div><dt>Brand</dt><dd>${NC.escapeHtml(product.brand || 'Nova Select')}</dd></div>
            <div><dt>Department</dt><dd>${NC.escapeHtml(product.category)}</dd></div>
            <div><dt>Item ID</dt><dd>NC-${String(product.id).padStart(4, '0')}</dd></div>
            <div><dt>Availability</dt><dd>${soldOut ? 'Out of stock' : 'In stock'}</dd></div>
          </dl>
        </div>

        <aside class="buy-box" aria-label="Purchase options">
          <div class="buy-box-price-row">
            <span class="buy-box-price">${NC.money(price)}</span>
            ${onSale ? `<span class="buy-box-was">${NC.money(original)}</span>` : ''}
          </div>
          ${onSale ? `<p class="buy-box-save">Save ${NC.money(original - price)} today</p>` : ''}
          <p class="buy-box-delivery">${NC.icons.truck} Free delivery <strong>${NC.deliveryEstimate(4)}</strong></p>
          <p class="buy-box-stock ${stockClass}">${stockText}</p>

          ${
            soldOut
              ? ''
              : `<div class="buy-box-qty">
                   <span>Quantity</span>
                   <div class="qty-control" role="group" aria-label="Quantity">
                     <button type="button" data-qty-minus><span aria-hidden="true">&minus;</span><span class="sr-only">Decrease quantity</span></button>
                     <span class="qty-value" data-qty-value aria-live="polite">1</span>
                     <button type="button" data-qty-plus><span aria-hidden="true">+</span><span class="sr-only">Increase quantity</span></button>
                   </div>
                 </div>`
          }

          <button class="btn btn-primary btn-block buy-box-add" type="button"
            data-add-to-cart="${product.id}" data-quantity="1" data-product-name="${NC.escapeHtml(product.name)}"
            ${soldOut ? 'disabled' : ''}>
            ${soldOut ? 'Out of stock' : `${NC.icons.cart} Add to cart`}
          </button>
          <button class="btn btn-dark btn-block" type="button"
            data-add-to-cart="${product.id}" data-quantity="1" data-buy-now
            data-product-name="${NC.escapeHtml(product.name)}" ${soldOut ? 'disabled' : ''}>
            Buy now
          </button>

          <ul class="buy-box-notes">
            <li>${NC.icons.truck} Free shipping on orders over ₹9,999</li>
            <li>${NC.icons.returnBox} 30-day returns, no questions asked</li>
            <li>${NC.icons.shield} Secure demo checkout</li>
          </ul>

          <p class="buy-box-seller">Ships from <strong>NovaCart</strong><br>Sold by <strong>${NC.escapeHtml(product.brand || 'Nova Select')}</strong></p>
        </aside>
      </div>
    `;

    wireGallery(gallery, product.name);
    if (!soldOut) wireQuantity(stock);
  }

  function wireGallery(gallery, name) {
    const mainImage = mount.querySelector('#gallery-main-image');
    const thumbs = mount.querySelectorAll('[data-gallery-index]');
    thumbs.forEach((thumb) => {
      thumb.addEventListener('click', () => {
        const index = Number(thumb.dataset.galleryIndex);
        mainImage.src = gallery[index];
        mainImage.alt = name;
        thumbs.forEach((item) => {
          const active = item === thumb;
          item.classList.toggle('is-active', active);
          item.setAttribute('aria-pressed', String(active));
        });
      });
    });
  }

  function wireQuantity(stock) {
    const addButtons = mount.querySelectorAll('[data-add-to-cart]');
    const valueLabel = mount.querySelector('[data-qty-value]');
    const minusButton = mount.querySelector('[data-qty-minus]');
    const plusButton = mount.querySelector('[data-qty-plus]');
    let quantity = 1;

    const sync = () => {
      if (valueLabel) valueLabel.textContent = String(quantity);
      addButtons.forEach((button) => {
        button.dataset.quantity = String(quantity);
      });
      if (minusButton) minusButton.disabled = quantity <= 1;
      if (plusButton) plusButton.disabled = quantity >= stock;
    };

    if (minusButton) {
      minusButton.addEventListener('click', () => {
        if (quantity > 1) {
          quantity -= 1;
          sync();
        }
      });
    }

    if (plusButton) {
      plusButton.addEventListener('click', () => {
        if (quantity < stock) {
          quantity += 1;
          sync();
        }
      });
    }

    sync();
  }

  function loadRelated(product) {
    NC.api
      .get(`/api/products?category=${encodeURIComponent(product.category)}&sort=rating&limit=8`)
      .then((data) => {
        const related = data.products.filter((item) => item.id !== product.id).slice(0, 4);
        if (related.length === 0) return;
        relatedGrid.innerHTML = related.map((item) => NC.productCard(item)).join('');
        relatedSection.classList.remove('hidden');
      })
      .catch(() => {
        /* related products are optional */
      });
  }

  function renderNotFound(message) {
    mount.innerHTML = `
      <div class="empty-state" style="margin-top: 36px">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9 9h.01M15 9h.01M9.5 15.5c.8-.7 1.6-1 2.5-1s1.7.3 2.5 1"/></svg>
        <h3>Product unavailable</h3>
        <p>${NC.escapeHtml(message || 'That product could not be found.')}</p>
        <a class="btn btn-primary" href="index.html#shop">Back to the shop</a>
      </div>`;
  }
});
