import { apiFetch, escapeHtml, formatINR } from './api.js';
import { initLayout } from './layout.js';

let orders = [];
let errorMsg = '';

async function fetchOrders(contact) {
  const value = contact.trim();
  if (!value) return;
  errorMsg = '';
  try {
    const data = await apiFetch(`/orders/track?contact=${encodeURIComponent(value)}`);
    orders = data.orders || [];
  } catch (err) {
    orders = [];
    errorMsg = err.message;
  }
  render(value);
}

function renderOrderCard(order) {
  return `
    <div class="card" style="display:flex;flex-direction:column;gap:16px;margin-bottom:18px;">
      <div class="flex-between" style="border-bottom:1px solid var(--accent);padding-bottom:14px;">
        <div>
          <p class="text-xs text-muted">Order Number</p>
          <strong style="font-size:18px;">${escapeHtml(order.orderNumber)}</strong>
          <p class="text-xs text-muted" style="margin-top:2px;">Placed on ${new Date(order.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
        </div>
        <span class="badge" style="background:var(--accent);color:var(--primary);">${escapeHtml(order.orderStatus)}</span>
      </div>

      ${
        order.items?.length
          ? `<div style="display:flex;flex-direction:column;gap:6px;">
              <h3 style="font-size:14px;margin-bottom:4px;">Items</h3>
              ${order.items
                .map(
                  (it) => `<div class="flex-between" style="font-size:13px;">
                    <span>${escapeHtml(it.name)} × <strong>${it.quantity}</strong></span>
                    <span>${formatINR(it.price * it.quantity)}</span>
                  </div>`
                )
                .join('')}
            </div>`
          : ''
      }

      <div>
        <h3 style="font-size:15px;margin-bottom:10px;">Status Timeline</h3>
        ${(order.statusHistory || [])
          .map(
            (h) => `<div style="margin-bottom:10px;font-size:13px;">
              <strong class="text-success">✓ ${escapeHtml(h.status)}</strong>
              <p class="text-xs text-muted">${escapeHtml(h.note)} • ${new Date(h.updatedAt).toLocaleString('en-IN')}</p>
            </div>`
          )
          .join('')}
      </div>

      <div class="flex-between" style="border-top:1px solid var(--accent);padding-top:12px;font-weight:700;">
        <span>Total Payable (${escapeHtml(order.paymentMethod?.toUpperCase() || 'COD')})</span>
        <span>${formatINR(order.totalAmount)}</span>
      </div>
    </div>
  `;
}

function render(contactVal = '') {
  const root = document.getElementById('track-root');
  root.innerHTML = `
    <div style="text-align:center;margin-bottom:24px;">
      <h1 class="section-title">Track Your Order</h1>
      <p class="text-sm text-muted mt-1">Enter your Email ID or Contact Number to view your order status.</p>
    </div>

    <form id="track-form" class="card mb-6" style="display:flex;flex-direction:column;gap:12px;">
      <div>
        <label class="text-xs font-bold" style="display:block;margin-bottom:6px;">Email ID or Contact Number</label>
        <input id="t-contact" required class="input" placeholder="e.g. you@example.com or 9876543210" value="${escapeHtml(contactVal)}" />
      </div>
      <button type="submit" class="btn btn-primary" style="width:100%;">Track Order</button>
    </form>

    ${errorMsg ? `<div class="alert alert-err">${escapeHtml(errorMsg)}</div>` : ''}

    ${orders.map(renderOrderCard).join('')}
  `;

  document.getElementById('track-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    fetchOrders(document.getElementById('t-contact').value);
  });
}

async function main() {
  await initLayout();
  let savedContact = '';
  try {
    const saved = JSON.parse(localStorage.getItem('minzo_delivery_info') || 'null');
    savedContact = saved?.customerInfo?.phone || saved?.customerInfo?.email || '';
  } catch {}
  render(savedContact);
  if (savedContact) {
    await fetchOrders(savedContact);
  }
}

main();
