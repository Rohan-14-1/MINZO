import { apiFetch, escapeHtml, FALLBACK_IMAGE, formatINR, FREE_SHIPPING_THRESHOLD, resolveImageUrl } from './api.js';
import { initLayout } from './layout.js';
import { getCart, getCartTotals, saveCart } from './state.js';

let appliedCoupon = null;

function renderCart() {
  const root = document.getElementById('cart-root');
  const cart = getCart();
  const { subtotal, shippingCharge } = getCartTotals();

  if (!cart.length) {
    root.innerHTML = `
      <div class="card" style="max-width:540px;margin:40px auto;text-align:center;padding:48px 24px;">
        <div style="font-size:40px;margin-bottom:12px;">🛍</div>
        <h1 style="font-size:24px;margin-bottom:8px;">Your Cart is Empty</h1>
        <p class="text-sm text-muted mb-6">Looks like you haven't added anything yet. Explore our trending finds!</p>
        <a href="shop.html" class="btn btn-primary">Continue Shopping →</a>
      </div>`;
    return;
  }

  const discount = appliedCoupon ? Math.min(appliedCoupon.discountAmount, subtotal) : 0;
  const totalPayable = Math.max(0, subtotal + shippingCharge - discount);
  const totalQty = cart.reduce((s, i) => s + i.quantity, 0);

  root.innerHTML = `
    <h1 class="section-title mb-6">Shopping Cart (${totalQty} items)</h1>
    <div class="layout-two-col">
      <div style="display:flex;flex-direction:column;gap:14px;">
        ${cart
          .map(
            ({ product, quantity }) => `
          <div class="card" style="padding:16px;display:flex;align-items:center;gap:16px;">
            <a href="product.html?slug=${encodeURIComponent(product.slug)}" style="width:84px;height:84px;border-radius:14px;overflow:hidden;background:var(--secondary);flex-shrink:0;">
              <img src="${escapeHtml(resolveImageUrl(product.images?.[0]?.url))}" onerror="this.src='${FALLBACK_IMAGE}'" style="width:100%;height:100%;object-fit:cover;" alt="" />
            </a>
            <div style="flex:1;min-width:0;">
              <a href="product.html?slug=${encodeURIComponent(product.slug)}" style="font-weight:600;font-size:15px;">${escapeHtml(product.name)}</a>
              <p class="text-xs text-muted">${escapeHtml(product.category)}</p>
              <p class="font-bold mt-1">${formatINR(product.sellingPrice)}</p>
            </div>
            <div style="display:flex;align-items:center;gap:10px;">
              <div style="display:inline-flex;align-items:center;border:1px solid var(--accent);border-radius:10px;background:var(--bg);">
                <button type="button" data-dec="${product._id}" style="padding:6px 10px;">−</button>
                <span style="padding:0 8px;font-size:13px;font-weight:600;">${quantity}</span>
                <button type="button" data-inc="${product._id}" style="padding:6px 10px;">+</button>
              </div>
              <button type="button" data-rem="${product._id}" style="color:var(--muted);padding:6px;">🗑</button>
            </div>
          </div>`
          )
          .join('')}
      </div>

      <div class="card" style="display:flex;flex-direction:column;gap:14px;">
        <h2 style="font-size:18px;">Order Summary</h2>
        ${
          subtotal < FREE_SHIPPING_THRESHOLD
            ? `<div class="alert" style="background:var(--secondary);border:1px solid var(--accent);margin:0;">Add <strong>${formatINR(FREE_SHIPPING_THRESHOLD - subtotal)}</strong> more for <strong class="text-success">FREE Shipping</strong>!</div>`
            : ''
        }
        <form id="coupon-form" style="display:flex;gap:8px;">
          <input type="text" id="coupon-input" class="input" placeholder="Coupon (e.g. MINZO10)" value="${escapeHtml(appliedCoupon?.code || '')}" />
          <button type="submit" class="btn btn-dark btn-sm">Apply</button>
        </form>
        <p id="coupon-msg" class="text-xs"></p>

        <div style="border-top:1px solid var(--accent);padding-top:14px;display:flex;flex-direction:column;gap:8px;font-size:14px;">
          <div class="flex-between"><span class="text-muted">Subtotal</span><span>${formatINR(subtotal)}</span></div>
          <div class="flex-between"><span class="text-muted">Shipping</span><span class="text-success">${shippingCharge === 0 ? 'FREE' : formatINR(shippingCharge)}</span></div>
          ${discount > 0 ? `<div class="flex-between text-success"><span>Coupon (${escapeHtml(appliedCoupon.code)})</span><span>-${formatINR(discount)}</span></div>` : ''}
          <div class="flex-between" style="border-top:1px solid var(--accent);padding-top:10px;font-weight:700;font-size:16px;"><span>Total Payable</span><span>${formatINR(totalPayable)}</span></div>
        </div>

        <button type="button" id="proceed-checkout" class="btn btn-primary" style="width:100%;">Proceed to Checkout →</button>
        <a href="shop.html" class="text-xs text-muted" style="text-align:center;font-weight:600;">Continue Shopping</a>
      </div>
    </div>
  `;

  root.querySelectorAll('[data-dec]').forEach((b) =>
    b.addEventListener('click', () => {
      const id = b.getAttribute('data-dec');
      const next = getCart()
        .map((i) => (i.product._id === id ? { ...i, quantity: i.quantity - 1 } : i))
        .filter((i) => i.quantity > 0);
      saveCart(next);
      renderCart();
    })
  );

  root.querySelectorAll('[data-inc]').forEach((b) =>
    b.addEventListener('click', () => {
      const id = b.getAttribute('data-inc');
      const next = getCart().map((i) =>
        i.product._id === id ? { ...i, quantity: Math.min(i.quantity + 1, i.product.stock) } : i
      );
      saveCart(next);
      renderCart();
    })
  );

  root.querySelectorAll('[data-rem]').forEach((b) =>
    b.addEventListener('click', () => {
      const id = b.getAttribute('data-rem');
      saveCart(getCart().filter((i) => i.product._id !== id));
      renderCart();
    })
  );

  document.getElementById('coupon-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = document.getElementById('coupon-input').value.trim().toUpperCase();
    const msg = document.getElementById('coupon-msg');
    if (!code) return;
    try {
      const data = await apiFetch('/orders/validate-coupon', {
        method: 'POST',
        body: JSON.stringify({ code, subtotal }),
      });
      appliedCoupon = { code: data.code, discountAmount: data.discountAmount };
      sessionStorage.setItem('minzo_checkout_coupon', JSON.stringify(appliedCoupon));
      renderCart();
      document.getElementById('coupon-msg').style.color = '#269B65';
      document.getElementById('coupon-msg').textContent = `Coupon ${data.code} applied! Saved ${formatINR(data.discountAmount)}.`;
    } catch (err) {
      appliedCoupon = null;
      sessionStorage.removeItem('minzo_checkout_coupon');
      msg.style.color = '#FF6B5A';
      msg.textContent = err.message;
    }
  });

  document.getElementById('proceed-checkout')?.addEventListener('click', () => {
    window.location.href = 'checkout.html';
  });
}

async function main() {
  await initLayout();
  renderCart();
}

main();
