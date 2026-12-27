import { escapeHtml, FALLBACK_IMAGE, formatINR, resolveImageUrl } from './api.js';
import { initLayout } from './layout.js';
import { addToCart, getWishlist, toggleWishlist } from './state.js';

function render() {
  const root = document.getElementById('wishlist-root');
  const list = getWishlist();

  if (!list.length) {
    root.innerHTML = `
      <div class="card" style="max-width:520px;margin:40px auto;text-align:center;padding:48px 24px;">
        <div style="font-size:38px;margin-bottom:10px;">♡</div>
        <h1 style="font-size:24px;margin-bottom:8px;">Your Wishlist is Empty</h1>
        <p class="text-sm text-muted mb-6">Save items you love to revisit or move to cart anytime.</p>
        <a href="shop.html" class="btn btn-primary">Explore Products</a>
      </div>`;
    return;
  }

  root.innerHTML = `
    <h1 class="section-title mb-6">My Wishlist (${list.length})</h1>
    <div class="product-grid cols-4">
      ${list
        .map(
          (p) => `
        <div class="product-card">
          <a href="product.html?slug=${encodeURIComponent(p.slug)}" class="product-thumb">
            <img src="${escapeHtml(resolveImageUrl(p.images?.[0]?.url))}" onerror="this.src='${FALLBACK_IMAGE}'" alt="${escapeHtml(p.name)}" />
          </a>
          <div class="product-body">
            <div>
              <a href="product.html?slug=${encodeURIComponent(p.slug)}" class="product-title">${escapeHtml(p.name)}</a>
              <p class="font-bold mt-1">${formatINR(p.sellingPrice)}</p>
            </div>
            <div style="display:flex;gap:8px;">
              <button type="button" data-move="${p._id}" class="btn btn-primary btn-sm" style="flex:1;border-radius:12px;">Move to Cart</button>
              <button type="button" data-rem="${p._id}" class="btn btn-secondary btn-sm" style="border-radius:12px;padding:8px 12px;">🗑</button>
            </div>
          </div>
        </div>`
        )
        .join('')}
    </div>
  `;

  const map = new Map(list.map((p) => [p._id, p]));
  root.querySelectorAll('[data-move]').forEach((b) =>
    b.addEventListener('click', async () => {
      const p = map.get(b.getAttribute('data-move'));
      if (p && addToCart(p, 1)) {
        await toggleWishlist(p);
        render();
      }
    })
  );
  root.querySelectorAll('[data-rem]').forEach((b) =>
    b.addEventListener('click', async () => {
      const p = map.get(b.getAttribute('data-rem'));
      if (p) {
        await toggleWishlist(p);
        render();
      }
    })
  );
}

async function main() {
  await initLayout();
  render();
}

main();
