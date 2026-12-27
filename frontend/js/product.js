import { apiFetch, escapeHtml, FALLBACK_IMAGE, formatINR, resolveImageUrl } from './api.js';
import { initLayout } from './layout.js';
import {
  addRecentlyViewed,
  addToCart,
  bindProductGridEvents,
  getRecentlyViewed,
  isInWishlist,
  renderProductCardHTML,
  showToast,
  toggleWishlist,
} from './state.js';

async function main() {
  const user = await initLayout();
  const root = document.getElementById('pdp-root');
  const slug = new URLSearchParams(window.location.search).get('slug');

  if (!slug) {
    root.innerHTML = `<div class="card" style="text-align:center;"><h2>Product Not Found</h2><a href="shop.html" class="btn btn-primary btn-sm mt-4">Back to Shop</a></div>`;
    return;
  }

  try {
    const data = await apiFetch(`/store/products/${encodeURIComponent(slug)}`);
    const product = data.product;
    const similar = data.similarProducts || [];
    const fbt = data.frequentlyBoughtTogether || [];

    document.title = `${product.name} | MINZO`;
    addRecentlyViewed(product);

    const outOfStock = !product.isAvailable || product.stock <= 0;
    let qty = 1;
    let activeImg = 0;

    const recent = getRecentlyViewed().filter((p) => p._id !== product._id).slice(0, 4);

    root.innerHTML = `
      <nav class="text-xs text-muted mb-6">
        <a href="index.html">Home</a> / <a href="shop.html?category=${encodeURIComponent(product.categorySlug)}">${escapeHtml(product.category)}</a> / <strong style="color:#252525">${escapeHtml(product.name)}</strong>
      </nav>

      <div class="pdp-grid">
        <div>
          <div class="pdp-main-img">
            <img id="pdp-main-img" src="${escapeHtml(resolveImageUrl(product.images?.[0]?.url))}" onerror="this.src='${FALLBACK_IMAGE}'" alt="${escapeHtml(product.name)}" />
          </div>
          ${
            product.images?.length > 1
              ? `<div class="pdp-thumbs">
                  ${product.images
                    .map(
                      (img, i) => `
                    <button type="button" class="pdp-thumb ${i === 0 ? 'active' : ''}" data-thumb-idx="${i}">
                      <img src="${escapeHtml(resolveImageUrl(img.url))}" onerror="this.src='${FALLBACK_IMAGE}'" alt="" />
                    </button>`
                    )
                    .join('')}
                </div>`
              : ''
          }
        </div>

        <div style="display:flex;flex-direction:column;gap:18px;">
          <div>
            <span class="badge" style="background:var(--secondary);border:1px solid var(--accent);color:var(--primary);">${escapeHtml(product.category)}</span>
            ${product.isDemo ? '<span class="badge badge-demo" style="margin-left:6px;">Demo Catalogue Item</span>' : ''}
            <h1 style="font-size:28px;margin-top:10px;">${escapeHtml(product.name)}</h1>
            <div style="display:flex;align-items:center;gap:12px;margin-top:8px;font-size:13px;">
              <span class="product-rating" style="margin-top:0;">★ ${Number(product.rating).toFixed(1)}</span>
              <span class="text-muted">${product.numReviews} Reviews</span>
              <span class="text-success font-bold">${outOfStock ? 'Out of Stock' : `In Stock (${product.stock} available)`}</span>
            </div>
          </div>

          <div class="card" style="background:var(--secondary);padding:16px 20px;display:flex;align-items:baseline;gap:12px;">
            <span style="font-family:Poppins,sans-serif;font-weight:700;font-size:28px;">${formatINR(product.sellingPrice)}</span>
            ${
              product.mrp > product.sellingPrice
                ? `<span class="price-mrp" style="font-size:15px;">${formatINR(product.mrp)}</span>
                   <span class="badge" style="background:var(--success);color:#fff;">Save ${product.discountPercentage}%</span>`
                : ''
            }
          </div>

          <p class="text-sm" style="line-height:1.7;">${escapeHtml(product.description)}</p>

          <div style="display:flex;align-items:center;gap:14px;">
            <span class="text-sm font-bold">Quantity</span>
            <div style="display:inline-flex;align-items:center;border:1px solid var(--accent);border-radius:12px;background:#fff;">
              <button type="button" id="qty-dec" style="padding:8px 14px;font-weight:700;">−</button>
              <span id="qty-val" style="padding:0 12px;font-weight:600;font-size:14px;">1</span>
              <button type="button" id="qty-inc" style="padding:8px 14px;font-weight:700;">+</button>
            </div>
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:10px;">
            <button type="button" id="pdp-add-cart" class="btn btn-primary" style="flex:1;" ${outOfStock ? 'disabled' : ''}>🛍 Add to Cart</button>
            <button type="button" id="pdp-buy-now" class="btn btn-dark" style="flex:1;" ${outOfStock ? 'disabled' : ''}>⚡ Buy Now</button>
            <button type="button" id="pdp-wish" class="btn btn-secondary" style="padding:12px 16px;">${isInWishlist(product._id) ? '♥' : '♡'}</button>
          </div>

          <div class="card" style="padding:16px;">
            <p class="text-sm font-bold mb-2">🚚 Check Delivery Availability</p>
            <form id="pin-form" style="display:flex;gap:8px;">
              <input type="text" id="pin-input" maxlength="6" class="input" placeholder="Enter 6-digit PIN code (e.g. 560038)" />
              <button type="submit" class="btn btn-secondary btn-sm">Check</button>
            </form>
            <p id="pin-msg" class="text-xs mt-2"></p>
          </div>

          ${
            product.specifications?.length
              ? `<div class="card" style="padding:18px;">
                  <h3 style="font-size:16px;margin-bottom:10px;">Specifications</h3>
                  ${product.specifications
                    .map(
                      (s) => `<div class="flex-between" style="padding:8px 0;border-bottom:1px solid var(--accent);font-size:13px;"><span class="text-muted">${escapeHtml(s.key)}</span><strong>${escapeHtml(s.value)}</strong></div>`
                    )
                    .join('')}
                </div>`
              : ''
          }
        </div>
      </div>

      ${
        fbt.length
          ? `<section class="card mt-6" style="background:var(--secondary);margin-top:48px;">
              <div class="flex-between mb-4" style="flex-wrap:wrap;">
                <div><h2 style="font-size:20px;">Frequently Bought Together</h2><p class="text-xs text-muted">Complete your aesthetic setup</p></div>
                <button type="button" id="fbt-bundle-btn" class="btn btn-primary btn-sm">Add Top Bundle to Cart</button>
              </div>
              <div class="product-grid" id="pdp-fbt-grid"></div>
            </section>`
          : ''
      }

      <section style="margin-top:48px;display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:24px;">
        <div>
          <h2 style="font-size:20px;margin-bottom:14px;">Customer Reviews (${product.numReviews})</h2>
          <div id="pdp-reviews-list" style="display:flex;flex-direction:column;gap:12px;">
            ${
              product.reviews?.length
                ? product.reviews
                    .map(
                      (r) => `<div class="card" style="padding:16px;">
                        <div class="flex-between mb-2"><strong>✓ ${escapeHtml(r.userName)}</strong><span class="product-rating" style="margin:0;">★ ${r.rating}</span></div>
                        <p class="text-sm">${escapeHtml(r.comment)}</p>
                      </div>`
                    )
                    .join('')
                : '<p class="text-sm text-muted">No reviews yet. Be the first to review!</p>'
            }
          </div>
        </div>
        <div class="card" style="height:fit-content;">
          <h3 style="font-size:16px;margin-bottom:12px;">Write a Review</h3>
          ${
            user
              ? `<form id="review-form" style="display:flex;flex-direction:column;gap:10px;">
                  <select id="rev-rating" class="input"><option value="5">5 Stars</option><option value="4">4 Stars</option><option value="3">3 Stars</option><option value="2">2 Stars</option><option value="1">1 Star</option></select>
                  <textarea id="rev-comment" rows="3" required class="input" placeholder="Share what you liked..."></textarea>
                  <button type="submit" class="btn btn-primary btn-sm">Submit Review</button>
                </form>`
              : `<p class="text-sm text-muted">Customer reviews are verified from past orders.</p>`
          }
        </div>
      </section>

      ${similar.length ? `<section style="margin-top:48px;"><h2 style="font-size:22px;margin-bottom:18px;">Similar Products</h2><div class="product-grid cols-4" id="pdp-similar-grid"></div></section>` : ''}
      ${recent.length ? `<section style="margin-top:48px;"><h2 style="font-size:22px;margin-bottom:18px;">Recently Viewed</h2><div class="product-grid cols-4" id="pdp-recent-grid"></div></section>` : ''}
    `;

    // Gallery thumbnails
    root.querySelectorAll('[data-thumb-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeImg = Number(btn.getAttribute('data-thumb-idx'));
        document.getElementById('pdp-main-img').src = resolveImageUrl(product.images[activeImg]?.url);
        root.querySelectorAll('.pdp-thumb').forEach((t, i) => t.classList.toggle('active', i === activeImg));
      });
    });

    // Quantity
    document.getElementById('qty-dec')?.addEventListener('click', () => {
      qty = Math.max(1, qty - 1);
      document.getElementById('qty-val').textContent = String(qty);
    });
    document.getElementById('qty-inc')?.addEventListener('click', () => {
      qty = Math.min(product.stock || 1, qty + 1);
      document.getElementById('qty-val').textContent = String(qty);
    });

    // Add to Cart / Buy Now / Wishlist
    document.getElementById('pdp-add-cart')?.addEventListener('click', () => addToCart(product, qty));
    document.getElementById('pdp-buy-now')?.addEventListener('click', () => {
      if (addToCart(product, qty)) window.location.href = 'checkout.html';
    });
    document.getElementById('pdp-wish')?.addEventListener('click', async (e) => {
      await toggleWishlist(product);
      e.currentTarget.textContent = isInWishlist(product._id) ? '♥' : '♡';
    });

    // PIN checker
    document.getElementById('pin-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const pin = document.getElementById('pin-input').value.trim();
      const msg = document.getElementById('pin-msg');
      try {
        const res = await apiFetch(`/store/pincode/${encodeURIComponent(pin)}`);
        msg.style.color = '#269B65';
        msg.textContent = res.message;
      } catch (err) {
        msg.style.color = '#FF6B5A';
        msg.textContent = err.message;
      }
    });

    // Review form
    document.getElementById('review-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await apiFetch(`/store/products/${product._id}/reviews`, {
          method: 'POST',
          body: JSON.stringify({
            rating: Number(document.getElementById('rev-rating').value),
            comment: document.getElementById('rev-comment').value,
          }),
        });
        showToast('Review submitted!');
        window.location.reload();
      } catch (err) {
        showToast(err.message);
      }
    });

    // Grids
    const mountGrid = (id, list) => {
      const el = document.getElementById(id);
      if (el && list.length) {
        el.innerHTML = list.map(renderProductCardHTML).join('');
        bindProductGridEvents(el, list);
      }
    };
    mountGrid('pdp-fbt-grid', fbt);
    mountGrid('pdp-similar-grid', similar);
    mountGrid('pdp-recent-grid', recent);

    document.getElementById('fbt-bundle-btn')?.addEventListener('click', () => {
      addToCart(product, 1);
      fbt.slice(0, 2).forEach((p) => addToCart(p, 1));
      showToast('Bundle items added to cart!');
    });
  } catch {
    root.innerHTML = `<div class="card" style="text-align:center;"><h2>Product Not Found</h2><a href="shop.html" class="btn btn-primary btn-sm mt-4">Back to Shop</a></div>`;
  }
}

main();
