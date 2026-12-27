import { apiFetch, escapeHtml, FALLBACK_IMAGE, formatINR, resolveImageUrl } from './api.js';
import { initLayout } from './layout.js';
import { showToast } from './state.js';

const CATEGORIES = [
  'Home & Decor',
  'Cute Accessories',
  'Soft Toys & Teddy',
  'Fashion & Lifestyle',
  'Beauty & Personal Care',
  'Gadgets & Accessories',
  'Stationery',
  'Gifts & Collectibles',
];

const ORDER_STATUSES = [
  'Order Placed',
  'Confirmed',
  'Processing',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
  'Returned',
];

let tab = 'analytics';
let analytics = null;
let products = [];
let orders = [];
let customers = [];
let coupons = [];
let editingId = null;
let productSearch = '';
let orderTab = 'placed'; // 'placed' | 'confirmed' | 'delivered' | 'cancelled'
let analyticsRange = 'all'; // 'today' | 'month' | 'all' | 'date'
let analyticsDate = new Date().toLocaleDateString('en-CA');

const toLocalYMD = (d) => new Date(d).toLocaleDateString('en-CA');

async function loadAll() {
  const [anRes, prodRes, ordRes, custRes, coupRes] = await Promise.all([
    apiFetch('/admin/analytics'),
    apiFetch('/store/products?limit=50'),
    apiFetch('/admin/orders'),
    apiFetch('/admin/customers'),
    apiFetch('/admin/coupons'),
  ]);
  analytics = anRes.analytics;
  products = prodRes.products || [];
  orders = ordRes.orders || [];
  customers = custRes.customers || [];
  coupons = coupRes.coupons || [];
  render();
}

function render() {
  const root = document.getElementById('admin-root');
  root.innerHTML = `
    <div class="flex-between mb-6" style="flex-wrap:wrap;">
      <div>
        <h1 class="section-title">MINZO Admin Portal</h1>
        <p class="text-xs text-muted">Manage products, orders, customers, and promotions.</p>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;">
        ${[
          { id: 'analytics', label: '📊 Analytics' },
          { id: 'products', label: '📦 Products' },
          { id: 'orders', label: '🛒 Orders' },
          { id: 'customers', label: '👥 Customers' },
          { id: 'coupons', label: '🏷 Promotions' },
        ]
          .map(
            (t) => `<button type="button" data-adm-tab="${t.id}" class="btn btn-sm ${tab === t.id ? 'btn-primary' : 'btn-secondary'}">${t.label}</button>`
          )
          .join('')}
        <button type="button" id="admin-logout-btn" class="btn btn-secondary btn-sm" style="color:var(--primary);">Sign Out</button>
      </div>
    </div>

    ${
      tab === 'analytics' && analytics
        ? (() => {
            const todayYMD = new Date().toLocaleDateString('en-CA');
            const thisMonthYM = todayYMD.slice(0, 7);

            const filteredOrders = orders.filter((o) => {
              const ymd = toLocalYMD(o.createdAt);
              if (analyticsRange === 'today') return ymd === todayYMD;
              if (analyticsRange === 'month') return ymd.startsWith(thisMonthYM);
              if (analyticsRange === 'date' && analyticsDate) return ymd === analyticsDate;
              return true;
            });

            const prodById = new Map(products.map((p) => [p._id, p]));
            const prodByName = new Map(products.map((p) => [p.name, p]));
            const calcOrdersProfit = (list) =>
              list.reduce((sum, o) => {
                const itemsProfit = (o.items || []).reduce((itemSum, it) => {
                  const prod = prodById.get(it.product) || prodByName.get(it.name);
                  if (!prod) return itemSum;
                  const diff = Math.abs(Number(prod.mrp || 0) - Number(it.price ?? prod.sellingPrice ?? 0));
                  return itemSum + diff * Number(it.quantity || 1);
                }, 0);
                return sum + itemsProfit;
              }, 0);

            const validOrders = filteredOrders.filter((o) => !['Cancelled', 'Returned'].includes(o.orderStatus));
            const periodRevenue = validOrders.reduce((s, o) => s + Number(o.totalAmount || 0), 0);
            const periodProfit = Math.round(calcOrdersProfit(validOrders));
            const aov = validOrders.length ? Math.round(periodRevenue / validOrders.length) : 0;

            const todayValidOrders = orders.filter(
              (o) => toLocalYMD(o.createdAt) === todayYMD && !['Cancelled', 'Returned'].includes(o.orderStatus)
            );
            const monthValidOrders = orders.filter(
              (o) => toLocalYMD(o.createdAt).startsWith(thisMonthYM) && !['Cancelled', 'Returned'].includes(o.orderStatus)
            );
            const todayRevenue = todayValidOrders.reduce((s, o) => s + Number(o.totalAmount || 0), 0);
            const monthRevenue = monthValidOrders.reduce((s, o) => s + Number(o.totalAmount || 0), 0);
            const todayProfit = Math.round(calcOrdersProfit(todayValidOrders));
            const monthProfit = Math.round(calcOrdersProfit(monthValidOrders));

            const deliveredCount = filteredOrders.filter((o) => o.orderStatus === 'Delivered').length;
            const pendingCount = filteredOrders.filter((o) => !['Delivered', 'Cancelled', 'Returned'].includes(o.orderStatus)).length;
            const lowStock = products.filter((p) => p.stock <= 5).sort((a, b) => a.stock - b.stock);
            const repeatBuyers = customers.filter((c) => c.orderCount > 1).length;
            const statusCounts = ORDER_STATUSES.map((st) => ({
              status: st,
              count: filteredOrders.filter((o) => o.orderStatus === st).length,
            })).filter((x) => x.count > 0);
            const maxStatus = Math.max(1, ...statusCounts.map((s) => s.count));

            const periodLabel =
              analyticsRange === 'today'
                ? 'Today'
                : analyticsRange === 'month'
                ? 'This Month'
                : analyticsRange === 'date'
                ? new Date(`${analyticsDate}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
                : 'All Time';

            return `
              <div class="card" style="padding:14px 16px;margin-bottom:18px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;">
                <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
                  <span class="text-xs font-bold text-muted" style="margin-right:4px;">Filter:</span>
                  ${[
                    { id: 'today', label: 'Today' },
                    { id: 'month', label: 'This Month' },
                    { id: 'all', label: 'All Time' },
                  ]
                    .map(
                      (r) => `<button type="button" data-ana-range="${r.id}" class="btn btn-sm ${analyticsRange === r.id ? 'btn-primary' : 'btn-secondary'}" style="padding:6px 12px;font-size:12px;">${r.label}</button>`
                    )
                    .join('')}
                  <div style="display:inline-flex;align-items:center;gap:6px;">
                    <label class="text-xs text-muted" for="analytics-date-picker">📅</label>
                    <input type="date" id="analytics-date-picker" class="input" style="padding:5px 10px;font-size:12px;width:auto;${analyticsRange === 'date' ? 'border-color:var(--primary);' : ''}" value="${escapeHtml(analyticsDate)}" />
                  </div>
                </div>
                <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
                  <button type="button" id="refresh-analytics-btn" class="btn btn-secondary btn-sm" style="padding:6px 12px;font-size:12px;">↻ Refresh</button>
                </div>
              </div>

              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px;margin-bottom:24px;">
                <div class="card">
                  <div class="flex-between"><p class="text-xs text-muted">Revenue (${escapeHtml(periodLabel)})</p><span>💰</span></div>
                  <strong style="font-size:24px;display:block;margin:4px 0;">${formatINR(periodRevenue)}</strong>
                  <span class="text-xs text-muted">Today: <strong>${formatINR(todayRevenue)}</strong> • Month: <strong>${formatINR(monthRevenue)}</strong></span>
                </div>
                <div class="card">
                  <div class="flex-between"><p class="text-xs text-muted">Profit (${escapeHtml(periodLabel)})</p><span>📈</span></div>
                  <strong style="font-size:24px;display:block;margin:4px 0;color:var(--success);">${formatINR(periodProfit)}</strong>
                  <span class="text-xs text-muted">Today: <strong>${formatINR(todayProfit)}</strong> • Month: <strong>${formatINR(monthProfit)}</strong></span>
                </div>
                <div class="card">
                  <div class="flex-between"><p class="text-xs text-muted">Orders (${escapeHtml(periodLabel)})</p><span>🛒</span></div>
                  <strong style="font-size:24px;display:block;margin:4px 0;">${filteredOrders.length}</strong>
                  <span class="text-xs text-muted">AOV: <strong>${formatINR(aov)}</strong> • ${pendingCount} active • ${deliveredCount} delivered</span>
                </div>
                <div class="card">
                  <div class="flex-between"><p class="text-xs text-muted">Customers &amp; Catalog</p><span>👥</span></div>
                  <strong style="font-size:24px;display:block;margin:4px 0;">${analytics.totalCustomers} <span class="text-xs text-muted" style="font-weight:500;">buyers</span></strong>
                  <span class="text-xs" style="color:${lowStock.length ? '#D97706' : 'var(--success)'};">${repeatBuyers} repeat • ${
                    lowStock.length ? `${lowStock.length} low stock` : `${analytics.totalProducts} products stocked`
                  }</span>
                </div>
              </div>

              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:20px;margin-bottom:20px;">
                <div class="card">
                  <div class="flex-between" style="margin-bottom:12px;">
                    <h2 style="font-size:17px;margin:0;">Order Pipeline (${escapeHtml(periodLabel)})</h2>
                    <button type="button" data-jump-tab="orders" class="text-xs text-primary font-bold">Manage Orders →</button>
                  </div>
                  ${
                    !statusCounts.length
                      ? '<p class="text-xs text-muted">No orders for this period.</p>'
                      : statusCounts
                          .map(
                            (s) => `<div style="margin-bottom:10px;">
                              <div class="flex-between text-xs" style="margin-bottom:4px;">
                                <span>${escapeHtml(s.status)}</span>
                                <strong>${s.count} (${Math.round((s.count / Math.max(1, filteredOrders.length)) * 100)}%)</strong>
                              </div>
                              <div style="height:7px;background:var(--secondary);border-radius:999px;overflow:hidden;">
                                <div style="height:100%;width:${Math.round((s.count / maxStatus) * 100)}%;background:var(--primary);border-radius:999px;"></div>
                              </div>
                            </div>`
                          )
                          .join('')
                  }
                </div>

                <div class="card">
                  <div class="flex-between" style="margin-bottom:12px;">
                    <h2 style="font-size:17px;margin:0;">Low Stock Alerts</h2>
                    <button type="button" data-jump-tab="products" class="text-xs text-primary font-bold">All Products →</button>
                  </div>
                  ${
                    !lowStock.length
                      ? '<p class="text-xs text-success">✓ Every product has healthy stock (&gt; 5 units).</p>'
                      : lowStock
                          .slice(0, 6)
                          .map(
                            (p) => `<div class="flex-between" style="padding:8px 0;border-bottom:1px solid var(--accent);font-size:13px;">
                              <div><strong>${escapeHtml(p.name)}</strong><div class="text-xs text-muted">${escapeHtml(p.category)}</div></div>
                              <span class="badge" style="background:${p.stock <= 0 ? '#FEE2E2' : '#FEF3C7'};color:${p.stock <= 0 ? '#DC2626' : '#D97706'};">${p.stock <= 0 ? 'Out of Stock' : `${p.stock} left`}</span>
                            </div>`
                          )
                          .join('')
                  }
                </div>
              </div>

              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:20px;">
                <div class="card">
                  <h2 style="font-size:17px;margin-bottom:12px;">Best-Selling Products</h2>
                  ${(analytics.bestSellingProducts || [])
                    .map(
                      (p) => `<div class="flex-between" style="padding:8px 0;border-bottom:1px solid var(--accent);font-size:13px;gap:10px;">
                        <div style="display:flex;align-items:center;gap:10px;min-width:0;">
                          <img src="${escapeHtml(resolveImageUrl(p.images?.[0]?.url))}" onerror="this.src='${FALLBACK_IMAGE}'" style="width:36px;height:36px;border-radius:8px;object-fit:cover;flex-shrink:0;" alt="" />
                          <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:600;">${escapeHtml(p.name)}</span>
                        </div>
                        <span class="text-muted" style="white-space:nowrap;">${p.soldCount} sold • ${formatINR(p.sellingPrice)}</span>
                      </div>`
                    )
                    .join('')}
                </div>
                <div class="card">
                  <div class="flex-between" style="margin-bottom:12px;">
                    <h2 style="font-size:17px;margin:0;">Recent Orders</h2>
                    <button type="button" data-jump-tab="orders" class="text-xs text-primary font-bold">View All →</button>
                  </div>
                  ${
                    !analytics.recentOrders?.length
                      ? '<p class="text-xs text-muted">No orders placed yet.</p>'
                      : analytics.recentOrders
                          .map(
                            (o) => `<div class="flex-between" style="padding:8px 0;border-bottom:1px solid var(--accent);font-size:13px;">
                              <div>
                                <strong>${escapeHtml(o.orderNumber)}</strong>
                                <div class="text-xs text-muted">${escapeHtml(o.customerInfo.fullName)} • ${new Date(o.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</div>
                              </div>
                              <div style="text-align:right;">
                                <strong>${formatINR(o.totalAmount)}</strong>
                                <div><span class="badge" style="background:var(--secondary);color:var(--primary);font-size:10px;padding:2px 8px;">${escapeHtml(o.orderStatus)}</span></div>
                              </div>
                            </div>`
                          )
                          .join('')
                  }
                </div>
              </div>
            `;
          })()
        : ''
    }

    ${
      tab === 'products'
        ? (() => {
            const q = productSearch.trim().toLowerCase();
            const filteredProducts = q
              ? products.filter(
                  (p) =>
                    p.name.toLowerCase().includes(q) ||
                    p.category.toLowerCase().includes(q) ||
                    (p.sku || '').toLowerCase().includes(q)
                )
              : products;
            return `<div class="admin-split-grid">
            <form id="prod-form" class="card" style="display:flex;flex-direction:column;gap:12px;">
              <div class="flex-between">
                <h2 style="font-size:17px;margin:0;" id="pf-heading">${editingId ? 'Edit Product' : '+ Add New Product'}</h2>
                ${editingId ? `<button type="button" id="pf-cancel-edit" class="text-xs text-primary font-bold">Cancel</button>` : ''}
              </div>
              <div>
                <label class="text-xs font-bold" style="display:block;margin-bottom:4px;">Product Name *</label>
                <input id="pf-name" required class="input" placeholder="e.g. Aesthetic Mushroom Night Lamp" />
              </div>
              <div>
                <label class="text-xs font-bold" style="display:block;margin-bottom:4px;">Category *</label>
                <select id="pf-cat" class="input">${CATEGORIES.map((c) => `<option value="${c}">${c}</option>`).join('')}</select>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;">
                <div>
                  <label class="text-xs font-bold" style="display:block;margin-bottom:4px;">Price (₹) *</label>
                  <input id="pf-price" type="number" min="1" required class="input" placeholder="499" />
                </div>
                <div>
                  <label class="text-xs font-bold" style="display:block;margin-bottom:4px;">MRP (₹) *</label>
                  <input id="pf-mrp" type="number" min="1" required class="input" placeholder="999" />
                </div>
                <div>
                  <label class="text-xs font-bold" style="display:block;margin-bottom:4px;">Stock *</label>
                  <input id="pf-stock" type="number" min="0" required class="input" placeholder="20" value="20" />
                </div>
              </div>
              <div>
                <label class="text-xs font-bold" style="display:block;margin-bottom:4px;">Product Image</label>
                <div style="display:flex;gap:10px;align-items:center;margin-bottom:6px;">
                  <img id="pf-preview" src="${FALLBACK_IMAGE}" onerror="this.src='${FALLBACK_IMAGE}'" style="width:46px;height:46px;border-radius:10px;object-fit:cover;border:1px solid var(--accent);flex-shrink:0;" alt="Preview" />
                  <input id="pf-img" class="input" placeholder="Image URL (or upload below)" />
                </div>
                <label class="btn btn-secondary btn-sm" style="width:100%;border-style:dashed;border-color:var(--primary);justify-content:center;cursor:pointer;">
                  📤 Upload Product Image
                  <input type="file" id="pf-upload" accept="image/*" style="display:none;" />
                </label>
              </div>
              <div>
                <label class="text-xs font-bold" style="display:block;margin-bottom:4px;">Description *</label>
                <textarea id="pf-desc" rows="3" required class="input" placeholder="Describe features, size, and materials..."></textarea>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:12px;background:var(--secondary);padding:10px 12px;border-radius:12px;">
                <label><input type="checkbox" id="pf-trend" /> Trending</label>
                <label><input type="checkbox" id="pf-best" /> Best Seller</label>
                <label><input type="checkbox" id="pf-deal" /> Today's Deal</label>
                <label><input type="checkbox" id="pf-demo" /> Demo Item</label>
              </div>
              <button type="submit" id="pf-submit-btn" class="btn btn-primary">${editingId ? 'Update Product' : 'Create Product'}</button>
            </form>

            <div class="card table-wrap">
              <div class="flex-between" style="flex-wrap:wrap;gap:10px;margin-bottom:14px;">
                <div>
                  <h2 style="font-size:17px;margin:0;">Product Catalog (${filteredProducts.length})</h2>
                  <p class="text-xs text-muted">Manage pricing, inventory, and storefront visibility.</p>
                </div>
                <input id="prod-search" class="input" style="max-width:240px;padding:7px 12px;font-size:13px;" placeholder="Search products..." value="${escapeHtml(productSearch)}" />
              </div>
              ${
                !filteredProducts.length
                  ? '<p class="text-sm text-muted">No matching products found.</p>'
                  : `<table>
                      <thead><tr><th>Product</th><th>Price</th><th>Stock</th><th style="text-align:right;">Actions</th></tr></thead>
                      <tbody>
                        ${filteredProducts
                          .map(
                            (p) => `<tr>
                              <td>
                                <div style="display:flex;align-items:center;gap:10px;">
                                  <img src="${escapeHtml(resolveImageUrl(p.images?.[0]?.url))}" onerror="this.src='${FALLBACK_IMAGE}'" style="width:44px;height:44px;border-radius:10px;object-fit:cover;flex-shrink:0;" alt="" />
                                  <div>
                                    <strong>${escapeHtml(p.name)}</strong>
                                    <div class="text-xs text-muted">${escapeHtml(p.category)}${p.isTrending ? ' • Trending' : ''}${p.isDemo ? ' • Demo' : ''}</div>
                                  </div>
                                </div>
                              </td>
                              <td>
                                <strong>${formatINR(p.sellingPrice)}</strong>
                                <div class="text-xs text-muted">MRP ${formatINR(p.mrp)}</div>
                              </td>
                              <td>
                                ${
                                  p.stock <= 0
                                    ? '<span class="badge" style="background:#FEE2E2;color:#DC2626;">Out of Stock</span>'
                                    : p.stock <= 5
                                    ? `<span class="badge" style="background:#FEF3C7;color:#D97706;">Low (${p.stock})</span>`
                                    : `<strong>${p.stock}</strong>`
                                }
                              </td>
                              <td style="text-align:right;white-space:nowrap;">
                                <button type="button" data-edit-p="${p._id}" class="btn btn-secondary btn-sm" style="padding:5px 10px;">Edit</button>
                                <button type="button" data-del-p="${p._id}" class="btn btn-secondary btn-sm" style="padding:5px 10px;color:var(--primary);">Del</button>
                              </td>
                            </tr>`
                          )
                          .join('')}
                      </tbody>
                    </table>`
              }
            </div>
          </div>`;
          })()
        : ''
    }

    ${
      tab === 'orders'
        ? (() => {
            const groups = {
              placed: orders.filter((o) => o.orderStatus === 'Order Placed'),
              confirmed: orders.filter((o) =>
                ['Confirmed', 'Processing', 'Shipped', 'Out for Delivery'].includes(o.orderStatus)
              ),
              delivered: orders.filter((o) => o.orderStatus === 'Delivered'),
              cancelled: orders.filter((o) => ['Cancelled', 'Returned'].includes(o.orderStatus)),
            };
            const list = groups[orderTab] || [];
            return `<div class="card table-wrap">
            <div class="flex-between" style="flex-wrap:wrap;gap:12px;margin-bottom:16px;">
              <h2 style="font-size:17px;margin:0;">Order Management</h2>
              <div style="display:flex;flex-wrap:wrap;gap:8px;">
                ${[
                  { id: 'placed', label: `Orders (${groups.placed.length})` },
                  { id: 'confirmed', label: `Confirmed (${groups.confirmed.length})` },
                  { id: 'delivered', label: `Delivered (${groups.delivered.length})` },
                  { id: 'cancelled', label: `Cancelled (${groups.cancelled.length})` },
                ]
                  .map(
                    (t) => `<button type="button" data-ord-tab="${t.id}" class="btn btn-sm ${orderTab === t.id ? 'btn-primary' : 'btn-secondary'}" style="padding:6px 14px;font-size:12px;">${t.label}</button>`
                  )
                  .join('')}
              </div>
            </div>
            ${
              !list.length
                ? '<p class="text-sm text-muted">No orders in this section.</p>'
                : `<table>
                    <thead><tr><th>Order #</th><th>Customer Details</th><th>Delivery Address</th><th>Items</th><th>Amount</th><th>Payment</th><th>Status</th><th>Refund</th></tr></thead>
                    <tbody>
                      ${list
                        .map(
                          (o) => `<tr>
                            <td>
                              <strong>${escapeHtml(o.orderNumber)}</strong>
                              <div class="text-xs text-muted">${new Date(o.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</div>
                            </td>
                            <td>
                              <strong>${escapeHtml(o.customerInfo?.fullName || 'N/A')}</strong>
                              <div class="text-xs text-muted">📞 ${escapeHtml(o.customerInfo?.phone || 'N/A')}</div>
                              ${o.customerInfo?.email ? `<div class="text-xs text-muted">✉ ${escapeHtml(o.customerInfo.email)}</div>` : ''}
                            </td>
                            <td class="text-xs" style="min-width:220px;line-height:1.5;">
                              <div><span class="text-muted">House no./ Building name:</span> <strong>${escapeHtml(o.shippingAddress?.houseNumber || '—')}</strong></div>
                              <div><span class="text-muted">Road name / Area / Colony:</span> <strong>${escapeHtml(o.shippingAddress?.street || '—')}</strong></div>
                              <div><span class="text-muted">Pincode:</span> <strong>${escapeHtml(o.shippingAddress?.pinCode || '—')}</strong></div>
                              <div><span class="text-muted">City:</span> <strong>${escapeHtml(o.shippingAddress?.city || '—')}</strong> &nbsp;|&nbsp; <span class="text-muted">State:</span> <strong>${escapeHtml(o.shippingAddress?.state || '—')}</strong></div>
                              ${o.shippingAddress?.landmark ? `<div><span class="text-muted">Nearby Famous Place/Shop/School,etc.:</span> <strong>${escapeHtml(o.shippingAddress.landmark)}</strong></div>` : ''}
                            </td>
                            <td class="text-xs" style="min-width:150px;line-height:1.45;">
                              ${(o.items || []).map((it) => `<div>${escapeHtml(it.name)} × <strong>${it.quantity}</strong></div>`).join('')}
                            </td>
                            <td><strong>${formatINR(o.totalAmount)}</strong></td>
                            <td class="text-xs" style="text-transform:uppercase;">${escapeHtml(o.paymentMethod)} (${escapeHtml(o.paymentStatus)})</td>
                            <td>
                              <select data-ord-status="${o._id}" class="input" style="padding:5px 8px;font-size:12px;">
                                ${ORDER_STATUSES.map((s) => `<option value="${s}" ${o.orderStatus === s ? 'selected' : ''}>${s}</option>`).join('')}
                              </select>
                            </td>
                            <td>
                              <select data-ord-refund="${o._id}" class="input" style="padding:5px 8px;font-size:12px;">
                                ${['none', 'requested', 'processed'].map((r) => `<option value="${r}" ${o.refundStatus === r ? 'selected' : ''}>${r}</option>`).join('')}
                              </select>
                            </td>
                          </tr>`
                        )
                        .join('')}
                    </tbody>
                  </table>`
            }
          </div>`;
          })()
        : ''
    }

    ${
      tab === 'customers'
        ? `<div class="card table-wrap">
            <h2 style="font-size:17px;margin-bottom:14px;">Customers (${customers.length})</h2>
            <table>
              <thead><tr><th>Name</th><th><div style="display:inline-flex;align-items:center;gap:8px;"><span>Email</span><button type="button" id="copy-all-emails-btn" class="btn btn-secondary btn-sm" style="padding:3px 8px;font-size:11px;border-radius:8px;" title="Copy all emails">📋 Copy</button></div></th><th>Phone</th><th>Orders</th><th>Total Spent</th></tr></thead>
              <tbody>
                ${customers
                  .map(
                    (c) => `<tr><td><strong>${escapeHtml(c.name)}</strong></td><td class="text-muted">${escapeHtml(c.email)}</td><td class="text-muted">${escapeHtml(c.phone || '—')}</td><td>${c.orderCount}</td><td><strong>${formatINR(c.totalSpent)}</strong></td></tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>`
        : ''
    }

    ${
      tab === 'coupons'
        ? `<div class="admin-split-grid">
            <form id="coupon-create-form" class="card" style="display:flex;flex-direction:column;gap:10px;">
              <h2 style="font-size:17px;">Create Coupon</h2>
              <input id="cf-code" required class="input" placeholder="Code (e.g. FESTIVE20)" />
              <input id="cf-desc" class="input" placeholder="Description" />
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <select id="cf-type" class="input"><option value="percentage">Percentage (%)</option><option value="flat">Flat (₹)</option></select>
                <input id="cf-val" type="number" required class="input" placeholder="Value" value="10" />
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <input id="cf-min" type="number" class="input" placeholder="Min Order ₹" value="399" />
                <input id="cf-exp" type="date" required class="input" value="${new Date(Date.now() + 90 * 86400000).toISOString().split('T')[0]}" />
              </div>
              <button type="submit" class="btn btn-primary btn-sm">Create Coupon</button>
            </form>
            <div class="card">
              <h2 style="font-size:17px;margin-bottom:12px;">Active &amp; Past Coupons</h2>
              ${coupons
                .map(
                  (c) => `<div class="flex-between" style="padding:10px 0;border-bottom:1px solid var(--accent);">
                    <div><strong class="text-primary">${escapeHtml(c.code)}</strong><div class="text-xs text-muted">${c.discountType === 'percentage' ? `${c.discountValue}% off` : `₹${c.discountValue} off`} • Min ${formatINR(c.minOrderValue)} • Exp ${new Date(c.expiresAt).toLocaleDateString('en-IN')}</div></div>
                    <div style="display:flex;gap:8px;">
                      <button type="button" data-tog-c="${c._id}" class="badge" style="background:${c.isActive ? 'rgba(38,155,101,0.15)' : '#eee'};color:${c.isActive ? 'var(--success)' : '#666'};">${c.isActive ? 'Active' : 'Paused'}</button>
                      <button type="button" data-del-c="${c._id}" class="text-xs text-primary font-bold">Del</button>
                    </div>
                  </div>`
                )
                .join('')}
            </div>
          </div>`
        : ''
    }
  `;

  root.querySelectorAll('[data-adm-tab]').forEach((b) =>
    b.addEventListener('click', () => {
      tab = b.getAttribute('data-adm-tab');
      render();
    })
  );

  root.querySelectorAll('[data-ord-tab]').forEach((b) =>
    b.addEventListener('click', () => {
      orderTab = b.getAttribute('data-ord-tab');
      render();
    })
  );

  document.getElementById('copy-all-emails-btn')?.addEventListener('click', async () => {
    const emails = customers.map((c) => c.email).filter(Boolean).join('\n');
    if (!emails) {
      showToast('No customer emails to copy');
      return;
    }
    try {
      await navigator.clipboard.writeText(emails);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = emails;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    showToast(`Copied ${customers.length} email(s)`);
  });

  document.getElementById('admin-logout-btn')?.addEventListener('click', () => {
    localStorage.removeItem('minzo_token');
    renderAdminLogin();
    showToast('Signed out of Admin Portal');
  });

  root.querySelectorAll('[data-ana-range]').forEach((b) =>
    b.addEventListener('click', () => {
      analyticsRange = b.getAttribute('data-ana-range');
      render();
    })
  );

  document.getElementById('analytics-date-picker')?.addEventListener('change', (e) => {
    if (e.target.value) {
      analyticsDate = e.target.value;
      analyticsRange = 'date';
      render();
    }
  });

  document.getElementById('refresh-analytics-btn')?.addEventListener('click', async () => {
    await loadAll();
    showToast('Analytics refreshed');
  });

  root.querySelectorAll('[data-jump-tab]').forEach((b) =>
    b.addEventListener('click', () => {
      tab = b.getAttribute('data-jump-tab');
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    })
  );

  document.getElementById('prod-search')?.addEventListener('input', (e) => {
    productSearch = e.target.value;
    const pos = e.target.selectionStart;
    render();
    const inp = document.getElementById('prod-search');
    if (inp) {
      inp.focus();
      inp.setSelectionRange(pos, pos);
    }
  });

  document.getElementById('pf-img')?.addEventListener('input', (e) => {
    const prev = document.getElementById('pf-preview');
    if (prev) prev.src = resolveImageUrl(e.target.value.trim());
  });

  document.getElementById('pf-cancel-edit')?.addEventListener('click', () => {
    editingId = null;
    render();
  });

  // Product image upload
  document.getElementById('pf-upload')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('image', file);
    try {
      const data = await apiFetch('/admin/upload', { method: 'POST', body: fd });
      document.getElementById('pf-img').value = data.url;
      const prev = document.getElementById('pf-preview');
      if (prev) prev.src = resolveImageUrl(data.url);
      showToast(`Image uploaded (${data.provider})`);
    } catch (err) {
      showToast(err.message);
    }
  });

  // Save product
  document.getElementById('prod-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const imgUrl = document.getElementById('pf-img').value.trim();
    const payload = {
      name: document.getElementById('pf-name').value.trim(),
      category: document.getElementById('pf-cat').value,
      sellingPrice: Number(document.getElementById('pf-price').value),
      mrp: Number(document.getElementById('pf-mrp').value),
      stock: Number(document.getElementById('pf-stock').value),
      description: document.getElementById('pf-desc').value.trim(),
      images: imgUrl ? [{ url: imgUrl, alt: document.getElementById('pf-name').value }] : undefined,
      isTrending: document.getElementById('pf-trend').checked,
      isBestSeller: document.getElementById('pf-best').checked,
      isTodaysDeal: document.getElementById('pf-deal').checked,
      isDemo: document.getElementById('pf-demo').checked,
    };
    try {
      if (editingId) {
        await apiFetch(`/admin/products/${editingId}`, { method: 'PUT', body: JSON.stringify(payload) });
        showToast('Product updated!');
      } else {
        await apiFetch('/admin/products', { method: 'POST', body: JSON.stringify(payload) });
        showToast('Product added!');
      }
      editingId = null;
      await loadAll();
    } catch (err) {
      showToast(err.message);
    }
  });

  root.querySelectorAll('[data-edit-p]').forEach((b) =>
    b.addEventListener('click', () => {
      const p = products.find((x) => x._id === b.getAttribute('data-edit-p'));
      if (!p) return;
      editingId = p._id;
      render();
      document.getElementById('pf-name').value = p.name;
      document.getElementById('pf-cat').value = p.category;
      document.getElementById('pf-price').value = p.sellingPrice;
      document.getElementById('pf-mrp').value = p.mrp;
      document.getElementById('pf-stock').value = p.stock;
      const imgUrl = p.images?.[0]?.url || '';
      document.getElementById('pf-img').value = imgUrl;
      const prev = document.getElementById('pf-preview');
      if (prev) prev.src = resolveImageUrl(imgUrl);
      document.getElementById('pf-desc').value = p.description;
      document.getElementById('pf-trend').checked = Boolean(p.isTrending);
      document.getElementById('pf-best').checked = Boolean(p.isBestSeller);
      document.getElementById('pf-deal').checked = Boolean(p.isTodaysDeal);
      document.getElementById('pf-demo').checked = Boolean(p.isDemo);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    })
  );

  root.querySelectorAll('[data-del-p]').forEach((b) =>
    b.addEventListener('click', async () => {
      if (!confirm('Delete this product?')) return;
      await apiFetch(`/admin/products/${b.getAttribute('data-del-p')}`, { method: 'DELETE' });
      showToast('Product deleted');
      await loadAll();
    })
  );

  root.querySelectorAll('[data-ord-status]').forEach((sel) =>
    sel.addEventListener('change', async () => {
      await apiFetch(`/admin/orders/${sel.getAttribute('data-ord-status')}`, {
        method: 'PUT',
        body: JSON.stringify({ orderStatus: sel.value }),
      });
      showToast(`Order status updated to ${sel.value}`);
      await loadAll();
    })
  );

  root.querySelectorAll('[data-ord-refund]').forEach((sel) =>
    sel.addEventListener('change', async () => {
      await apiFetch(`/admin/orders/${sel.getAttribute('data-ord-refund')}`, {
        method: 'PUT',
        body: JSON.stringify({ refundStatus: sel.value }),
      });
      showToast(`Refund status updated to ${sel.value}`);
      await loadAll();
    })
  );

  document.getElementById('coupon-create-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await apiFetch('/admin/coupons', {
        method: 'POST',
        body: JSON.stringify({
          code: document.getElementById('cf-code').value.toUpperCase(),
          description: document.getElementById('cf-desc').value,
          discountType: document.getElementById('cf-type').value,
          discountValue: Number(document.getElementById('cf-val').value),
          minOrderValue: Number(document.getElementById('cf-min').value),
          expiresAt: document.getElementById('cf-exp').value,
        }),
      });
      showToast('Coupon created!');
      await loadAll();
    } catch (err) {
      showToast(err.message);
    }
  });

  root.querySelectorAll('[data-tog-c]').forEach((b) =>
    b.addEventListener('click', async () => {
      await apiFetch(`/admin/coupons/${b.getAttribute('data-tog-c')}/toggle`, { method: 'PATCH' });
      await loadAll();
    })
  );

  root.querySelectorAll('[data-del-c]').forEach((b) =>
    b.addEventListener('click', async () => {
      await apiFetch(`/admin/coupons/${b.getAttribute('data-del-c')}`, { method: 'DELETE' });
      await loadAll();
    })
  );
}

function renderAdminLogin() {
  const root = document.getElementById('admin-root');
  root.innerHTML = `
    <div style="max-width:420px;margin:32px auto;">
      <div class="card">
        <h1 style="font-size:24px;margin-bottom:6px;">Master Admin Portal</h1>
        <p class="text-sm text-muted" style="margin-bottom:20px;">Sign in with your administrator credentials to manage products, orders, and coupons.</p>
        <form id="admin-login-form" style="display:flex;flex-direction:column;gap:12px;">
          <div>
            <label class="text-xs font-bold" style="display:block;margin-bottom:4px;">Admin Email</label>
            <input type="email" id="admin-email" class="input" required placeholder="admin@minzo.store" />
          </div>
          <div>
            <label class="text-xs font-bold" style="display:block;margin-bottom:4px;">Password</label>
            <input type="password" id="admin-password" class="input" required placeholder="Enter admin password" />
          </div>
          <p id="admin-login-err" class="text-xs" style="color:#EF4444;display:none;"></p>
          <button type="submit" class="btn btn-primary" id="admin-login-btn">Sign In to Admin</button>
        </form>
      </div>
    </div>
  `;

  document.getElementById('admin-login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('admin-login-err');
    const btn = document.getElementById('admin-login-btn');
    errEl.style.display = 'none';
    btn.disabled = true;
    btn.textContent = 'Signing in...';

    try {
      const email = document.getElementById('admin-email').value.trim();
      const password = document.getElementById('admin-password').value;
      const data = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      if (!data.user || data.user.role !== 'admin') {
        throw new Error('This account does not have Master Admin access.');
      }
      localStorage.setItem('minzo_token', data.token);
      await initLayout();
      await loadAll();
      showToast('Signed in as Master Admin');
    } catch (err) {
      errEl.textContent = err.message || 'Invalid credentials';
      errEl.style.display = 'block';
      btn.disabled = false;
      btn.textContent = 'Sign In to Admin';
    }
  });
}

async function main() {
  const user = await initLayout();
  if (!user || user.role !== 'admin') {
    renderAdminLogin();
    return;
  }
  await loadAll();
}

main();
