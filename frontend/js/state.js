import { apiFetch, escapeHtml, FALLBACK_IMAGE, formatINR, resolveImageUrl, FREE_SHIPPING_THRESHOLD, STANDARD_SHIPPING_CHARGE } from './api.js';

const CART_KEY = 'minzo_cart_v1';
const WISHLIST_KEY = 'minzo_wishlist_v1';
const RECENT_VIEWED_KEY = 'minzo_recent_viewed_v1';
const RECENT_SEARCH_KEY = 'minzo_recent_searches_v1';

export function getCart() {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY) || '[]');
  } catch {
    return [];
  }
}

export function saveCart(cart) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  updateHeaderBadges();
}

export function getWishlist() {
  try {
    return JSON.parse(localStorage.getItem(WISHLIST_KEY) || '[]');
  } catch {
    return [];
  }
}

export function saveWishlist(list) {
  localStorage.setItem(WISHLIST_KEY, JSON.stringify(list));
  updateHeaderBadges();
}

export function isInWishlist(productId) {
  return getWishlist().some((p) => p._id === productId);
}

export function showToast(message) {
  const el = document.getElementById('minzo-toast');
  if (!el) return;
  el.innerHTML = `<span style="color:#269B65">✓</span> <span>${escapeHtml(message)}</span>`;
  el.classList.add('show');
  clearTimeout(window.__minzoToastTimer);
  window.__minzoToastTimer = setTimeout(() => el.classList.remove('show'), 3000);
}

export function updateHeaderBadges() {
  const cart = getCart();
  const wishlist = getWishlist();
  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);
  const cartBadge = document.getElementById('nav-cart-badge');
  const wishBadge = document.getElementById('nav-wish-badge');

  if (cartBadge) {
    cartBadge.textContent = String(cartCount);
    cartBadge.style.display = cartCount > 0 ? 'flex' : 'none';
  }
  if (wishBadge) {
    wishBadge.textContent = String(wishlist.length);
    wishBadge.style.display = wishlist.length > 0 ? 'flex' : 'none';
  }
}

export function addToCart(product, quantity = 1) {
  if (!product.isAvailable || product.stock <= 0) {
    showToast('Sorry, this product is currently out of stock.');
    return false;
  }
  const cart = getCart();
  const idx = cart.findIndex((i) => i.product._id === product._id);
  if (idx >= 0) {
    const nextQty = cart[idx].quantity + quantity;
    if (nextQty > product.stock) {
      showToast(`Only ${product.stock} left in stock!`);
      return false;
    }
    cart[idx].quantity = nextQty;
  } else {
    if (quantity > product.stock) {
      showToast(`Only ${product.stock} left in stock!`);
      return false;
    }
    cart.push({ product, quantity });
  }
  saveCart(cart);
  showToast(`Added "${product.name}" to cart`);
  return true;
}

export async function toggleWishlist(product) {
  const token = localStorage.getItem('minzo_token');
  if (token) {
    try {
      const data = await apiFetch(`/auth/wishlist/${product._id}`, { method: 'POST' });
      saveWishlist(data.wishlist || []);
      showToast(data.added ? 'Saved to your wishlist!' : 'Removed from wishlist');
      return;
    } catch {
      // fallback to local if token expired
    }
  }
  let list = getWishlist();
  const exists = list.some((p) => p._id === product._id);
  if (exists) {
    list = list.filter((p) => p._id !== product._id);
    showToast('Removed from wishlist');
  } else {
    list = [product, ...list];
    showToast('Saved to wishlist');
  }
  saveWishlist(list);
}

export function getCartTotals() {
  const cart = getCart();
  const subtotal = cart.reduce((s, i) => s + i.product.sellingPrice * i.quantity, 0);
  const shippingCharge =
    subtotal === 0 ? 0 : subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_CHARGE;
  return { subtotal, shippingCharge };
}

export function addRecentlyViewed(product) {
  try {
    const prev = JSON.parse(localStorage.getItem(RECENT_VIEWED_KEY) || '[]');
    const next = [product, ...prev.filter((p) => p._id !== product._id)].slice(0, 6);
    localStorage.setItem(RECENT_VIEWED_KEY, JSON.stringify(next));
  } catch {}
}

export function getRecentlyViewed() {
  try {
    return JSON.parse(localStorage.getItem(RECENT_VIEWED_KEY) || '[]');
  } catch {
    return [];
  }
}

export function addRecentSearch(term) {
  const clean = term.trim();
  if (!clean) return;
  try {
    const prev = JSON.parse(localStorage.getItem(RECENT_SEARCH_KEY) || '[]');
    const next = [clean, ...prev.filter((t) => t.toLowerCase() !== clean.toLowerCase())].slice(0, 5);
    localStorage.setItem(RECENT_SEARCH_KEY, JSON.stringify(next));
  } catch {}
}

export function getRecentSearches() {
  try {
    return JSON.parse(localStorage.getItem(RECENT_SEARCH_KEY) || '[]');
  } catch {
    return [];
  }
}

export async function getCurrentUser() {
  const token = localStorage.getItem('minzo_token');
  if (!token) return null;
  try {
    const data = await apiFetch('/auth/me');
    if (Array.isArray(data.user?.wishlist)) {
      // keep wishlist synced
      const wishRes = await apiFetch('/auth/wishlist').catch(() => null);
      if (wishRes?.wishlist) saveWishlist(wishRes.wishlist);
    }
    return data.user;
  } catch {
    localStorage.removeItem('minzo_token');
    return null;
  }
}

// Shared Product Card HTML + Event Binding
export function renderProductCardHTML(product) {
  const outOfStock = !product.isAvailable || product.stock <= 0;
  const wishlisted = isInWishlist(product._id);
  const imgUrl = resolveImageUrl(product.images?.[0]?.url);

  return `
    <div class="product-card" data-product-id="${product._id}">
      <a href="product.html?slug=${encodeURIComponent(product.slug)}" class="product-thumb">
        <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(product.name)}" loading="lazy" onerror="this.src='${FALLBACK_IMAGE}'" />
        <div class="product-badges">
          ${product.isTrending ? '<span class="badge badge-trending">Trending</span>' : product.isTodaysDeal ? '<span class="badge badge-deal">Today\'s Deal</span>' : ''}
          ${product.isDemo ? '<span class="badge badge-demo">Demo Item</span>' : ''}
        </div>
        <button type="button" class="wishlist-fab ${wishlisted ? 'active' : ''}" data-wish-id="${product._id}" aria-label="Toggle Wishlist">
          ${wishlisted ? '♥' : '♡'}
        </button>
      </a>
      <div class="product-body">
        <div>
          <p class="product-cat">${escapeHtml(product.category)}</p>
          <a href="product.html?slug=${encodeURIComponent(product.slug)}" class="product-title">${escapeHtml(product.name)}</a>
          <div class="product-rating">★ ${Number(product.rating || 4.5).toFixed(1)} <span class="text-muted">(${product.numReviews || 0})</span></div>
        </div>
        <div>
          <div class="price-row">
            <span class="price-sell">${formatINR(product.sellingPrice)}</span>
            ${product.mrp > product.sellingPrice ? `<span class="price-mrp">${formatINR(product.mrp)}</span><span class="price-off">${product.discountPercentage}% off</span>` : ''}
          </div>
          <div class="product-card-actions">
            <button type="button" class="btn-add-cart" data-cart-id="${product._id}" ${outOfStock ? 'disabled' : ''}>
              ${outOfStock ? 'Unavailable' : 'Add to Cart'}
            </button>
            <button type="button" class="btn-buy-now" data-buy-id="${product._id}" ${outOfStock ? 'disabled' : ''}>
              Buy Now
            </button>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function bindProductGridEvents(container, products) {
  if (!container) return;
  const map = new Map(products.map((p) => [p._id, p]));

  container.querySelectorAll('[data-cart-id]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const prod = map.get(btn.getAttribute('data-cart-id'));
      if (prod) addToCart(prod, 1);
    });
  });

  container.querySelectorAll('[data-buy-id]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const prod = map.get(btn.getAttribute('data-buy-id'));
      if (prod && addToCart(prod, 1)) {
        window.location.href = 'checkout.html';
      }
    });
  });

  container.querySelectorAll('[data-wish-id]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      const prod = map.get(btn.getAttribute('data-wish-id'));
      if (!prod) return;
      await toggleWishlist(prod);
      const active = isInWishlist(prod._id);
      btn.classList.toggle('active', active);
      btn.textContent = active ? '♥' : '♡';
    });
  });
}
