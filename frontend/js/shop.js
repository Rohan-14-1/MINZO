import { apiFetch, escapeHtml } from './api.js';
import { initLayout } from './layout.js';
import { bindProductGridEvents, renderProductCardHTML } from './state.js';

let categories = [];

function getParams() {
  return new URLSearchParams(window.location.search);
}

function setParam(key, value) {
  const params = getParams();
  if (!value || value === 'all') params.delete(key);
  else params.set(key, value);
  params.set('page', '1');
  window.history.replaceState({}, '', `shop.html?${params.toString()}`);
  loadProducts();
  renderFilters();
}

function renderFilters() {
  const mount = document.getElementById('shop-filters-mount');
  if (!mount) return;
  const p = getParams();
  const activeCat = p.get('category') || 'all';
  const minRating = p.get('minRating') || '';
  const minDiscount = p.get('minDiscount') || '';

  mount.innerHTML = `
    <div class="flex-between mb-4">
      <h3 style="font-size:16px;">Filters</h3>
      <button type="button" id="reset-filters" class="text-xs text-primary font-bold">Reset All</button>
    </div>

    <div class="mb-4">
      <p class="text-xs text-muted font-bold mb-2" style="text-transform:uppercase;">Category</p>
      <button type="button" class="filter-btn ${activeCat === 'all' ? 'active' : ''}" data-cat="all">All Categories</button>
      ${categories
        .map(
          (c) => `<button type="button" class="filter-btn ${activeCat === c.slug ? 'active' : ''}" data-cat="${escapeHtml(c.slug)}">${escapeHtml(c.name)}</button>`
        )
        .join('')}
    </div>

    <div class="mb-4">
      <p class="text-xs text-muted font-bold mb-2" style="text-transform:uppercase;">Price Range</p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <input type="number" id="filter-min-price" class="input" placeholder="Min ₹" value="${escapeHtml(p.get('minPrice') || '')}" style="padding:8px;font-size:13px;" />
        <input type="number" id="filter-max-price" class="input" placeholder="Max ₹" value="${escapeHtml(p.get('maxPrice') || '')}" style="padding:8px;font-size:13px;" />
      </div>
    </div>

    <div class="mb-4">
      <p class="text-xs text-muted font-bold mb-2" style="text-transform:uppercase;">Rating</p>
      <button type="button" class="filter-btn ${minRating === '4.5' ? 'active' : ''}" data-rating="4.5">4.5★ &amp; above</button>
      <button type="button" class="filter-btn ${minRating === '4' ? 'active' : ''}" data-rating="4">4.0★ &amp; above</button>
      <button type="button" class="filter-btn ${minRating === '' ? 'active' : ''}" data-rating="">All Ratings</button>
    </div>

    <div>
      <p class="text-xs text-muted font-bold mb-2" style="text-transform:uppercase;">Discount</p>
      <button type="button" class="filter-btn ${minDiscount === '50' ? 'active' : ''}" data-disc="50">50% or more</button>
      <button type="button" class="filter-btn ${minDiscount === '30' ? 'active' : ''}" data-disc="30">30% or more</button>
      <button type="button" class="filter-btn ${minDiscount === '' ? 'active' : ''}" data-disc="">Any Discount</button>
    </div>
  `;

  mount.querySelector('#reset-filters')?.addEventListener('click', () => {
    window.history.replaceState({}, '', 'shop.html');
    loadProducts();
    renderFilters();
  });
  mount.querySelectorAll('[data-cat]').forEach((b) =>
    b.addEventListener('click', () => setParam('category', b.getAttribute('data-cat')))
  );
  mount.querySelectorAll('[data-rating]').forEach((b) =>
    b.addEventListener('click', () => setParam('minRating', b.getAttribute('data-rating')))
  );
  mount.querySelectorAll('[data-disc]').forEach((b) =>
    b.addEventListener('click', () => setParam('minDiscount', b.getAttribute('data-disc')))
  );

  let priceTimer;
  const onPrice = () => {
    clearTimeout(priceTimer);
    priceTimer = setTimeout(() => {
      const params = getParams();
      const min = document.getElementById('filter-min-price').value;
      const max = document.getElementById('filter-max-price').value;
      if (min) params.set('minPrice', min); else params.delete('minPrice');
      if (max) params.set('maxPrice', max); else params.delete('maxPrice');
      params.set('page', '1');
      window.history.replaceState({}, '', `shop.html?${params.toString()}`);
      loadProducts();
    }, 350);
  };
  mount.querySelector('#filter-min-price')?.addEventListener('input', onPrice);
  mount.querySelector('#filter-max-price')?.addEventListener('input', onPrice);
}

async function loadProducts() {
  const params = getParams();
  const heading = document.getElementById('shop-heading');
  const countEl = document.getElementById('shop-count');
  const grid = document.getElementById('shop-grid');
  const pagEl = document.getElementById('shop-pagination');

  if (params.get('search')) heading.textContent = `Search: "${params.get('search')}"`;
  else if (params.get('trending')) heading.textContent = 'Trending Products';
  else if (params.get('bestSeller')) heading.textContent = 'Best Sellers';
  else if (params.get('todaysDeal')) heading.textContent = "Today's Deals";
  else heading.textContent = 'All Products';

  if (!params.get('limit')) params.set('limit', '12');

  const data = await apiFetch(`/store/products?${params.toString()}`);
  const list = data.products || [];
  const pag = data.pagination || { total: 0, page: 1, totalPages: 1 };

  countEl.textContent = `Showing ${list.length} of ${pag.total} products`;

  if (!list.length) {
    grid.innerHTML = `
      <div class="card" style="grid-column:1/-1;text-align:center;padding:48px 24px;">
        <h2 style="font-size:20px;margin-bottom:8px;">No matching products found</h2>
        <p class="text-sm text-muted mb-4">Try adjusting your search or filters to discover more MINZO favourites.</p>
        <a href="shop.html" class="btn btn-primary btn-sm">Clear All Filters</a>
      </div>`;
    pagEl.innerHTML = '';
    return;
  }

  grid.innerHTML = list.map(renderProductCardHTML).join('');
  bindProductGridEvents(grid, list);

  pagEl.innerHTML = '';
  if (pag.totalPages > 1) {
    for (let i = 1; i <= pag.totalPages; i++) {
      const btn = document.createElement('button');
      btn.className = `btn btn-sm ${pag.page === i ? 'btn-primary' : 'btn-secondary'}`;
      btn.textContent = String(i);
      btn.addEventListener('click', () => {
        const next = getParams();
        next.set('page', String(i));
        window.history.replaceState({}, '', `shop.html?${next.toString()}`);
        loadProducts();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
      pagEl.appendChild(btn);
    }
  }
}

async function main() {
  await initLayout();
  const catRes = await apiFetch('/store/categories').catch(() => ({ categories: [] }));
  categories = catRes.categories || [];

  const sortEl = document.getElementById('shop-sort');
  sortEl.value = getParams().get('sort') || 'popularity';
  sortEl.addEventListener('change', () => setParam('sort', sortEl.value));

  renderFilters();
  await loadProducts();
}

main();
