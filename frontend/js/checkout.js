import { apiFetch, escapeHtml, formatINR } from './api.js';
import { initLayout } from './layout.js';
import { getCart, getCartTotals, saveCart, showToast } from './state.js';

const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
  'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram',
  'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
  'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry',
];

let step = 1;
let user = null;
let paymentConfig = { razorpayConfigured: false, razorpayKeyId: null, codEnabled: true };
let paymentMethod = 'cod';
let customerInfo = { fullName: '', email: '', phone: '' };
let shippingAddress = { houseNumber: '', street: '', city: '', state: '', pinCode: '', landmark: '' };
let completedOrder = null;
let errorMsg = '';

const couponObj = (() => {
  try {
    return JSON.parse(sessionStorage.getItem('minzo_checkout_coupon') || 'null');
  } catch {
    return null;
  }
})();

const DELIVERY_STORAGE_KEY = 'minzo_delivery_info';

function saveDeliveryToStorage(cInfo, sAddr) {
  try {
    localStorage.setItem(
      DELIVERY_STORAGE_KEY,
      JSON.stringify({ customerInfo: cInfo, shippingAddress: sAddr })
    );
  } catch {}
}

function loadDeliveryFromStorage() {
  try {
    return JSON.parse(localStorage.getItem(DELIVERY_STORAGE_KEY) || 'null');
  } catch {
    return null;
  }
}

function render() {
  const root = document.getElementById('checkout-root');
  const cart = getCart();
  const { subtotal, shippingCharge } = getCartTotals();
  const discount = couponObj ? Math.min(couponObj.discountAmount, subtotal) : 0;
  const totalAmount = Math.max(0, subtotal + shippingCharge - discount);

  if (completedOrder) {
    root.innerHTML = `
      <div class="card" style="max-width:620px;margin:24px auto;text-align:center;">
        <div style="font-size:44px;color:var(--success);margin-bottom:10px;">✓</div>
        <h1 style="font-size:28px;margin-bottom:8px;">Thank You for Shopping with MINZO!</h1>
        <p class="text-sm text-muted mb-6">Your order <strong>${escapeHtml(completedOrder.orderNumber)}</strong> has been placed (${escapeHtml(completedOrder.orderStatus)}).</p>
        <div style="background:var(--secondary);border-radius:16px;padding:18px;text-align:left;font-size:14px;display:flex;flex-direction:column;gap:8px;margin-bottom:24px;">
          <div class="flex-between"><span class="text-muted">Order Number</span><strong>${escapeHtml(completedOrder.orderNumber)}</strong></div>
          <div class="flex-between"><span class="text-muted">Total Amount</span><strong>${formatINR(completedOrder.totalAmount)}</strong></div>
          <div class="flex-between"><span class="text-muted">Payment Method</span><strong style="text-transform:uppercase;">${escapeHtml(completedOrder.paymentMethod)}</strong></div>
          <div class="flex-between"><span class="text-muted">Payment Status</span><strong style="text-transform:capitalize;">${escapeHtml(completedOrder.paymentStatus)}</strong></div>
        </div>
        <div style="display:flex;justify-content:center;gap:12px;flex-wrap:wrap;">
          <a href="track-order.html?order=${encodeURIComponent(completedOrder.orderNumber)}" class="btn btn-primary">Track Order</a>
          <a href="shop.html" class="btn btn-secondary">Continue Shopping</a>
        </div>
      </div>`;
    return;
  }

  if (!cart.length) {
    root.innerHTML = `<div class="card" style="max-width:520px;margin:40px auto;text-align:center;"><h2>Your cart is empty</h2><a href="shop.html" class="btn btn-primary mt-4">Explore Products</a></div>`;
    return;
  }

  root.innerHTML = `
    <h1 class="section-title mb-6">Secure Checkout</h1>
    <div class="checkout-steps">
      ${['1. Delivery Address', '2. Order Summary', '3. Payment']
        .map(
          (lbl, i) => `
        <button type="button" data-go-step="${i + 1}" class="btn btn-sm" style="border-radius:12px;${
            step === i + 1
              ? 'background:var(--primary);color:#fff;'
              : step > i + 1
              ? 'background:var(--accent);color:var(--primary);'
              : 'background:#fff;border:1px solid var(--accent);color:var(--muted);'
          }">${lbl}</button>`
        )
        .join('')}
    </div>

    ${errorMsg ? `<div class="alert alert-err">${escapeHtml(errorMsg)}</div>` : ''}

    <div class="layout-two-col">
      <div class="card">
        ${
          step === 1
            ? `<div style="display:flex;align-items:center;gap:10px;margin-bottom:18px;">
                 <a href="javascript:history.back()" style="font-size:20px;line-height:1;color:var(--ink);" aria-label="Back">‹</a>
                 <h2 style="font-size:17px;letter-spacing:0.4px;text-transform:uppercase;margin:0;">Add Delivery Address</h2>
               </div>

               <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
                 <h3 style="font-size:16px;margin:0;">📞 Contact Details</h3>
                 <div style="display:flex;gap:8px;align-items:center;">
                   ${customerInfo.fullName || shippingAddress.houseNumber ? `<button type="button" id="clear-saved-btn" class="text-xs text-muted" style="text-decoration:underline;">Clear</button>` : ''}
                   <button type="button" id="use-location-btn" class="btn btn-secondary btn-sm" style="border-radius:10px;border:1px solid var(--primary);color:var(--primary);background:#fff;font-size:12px;">
                     ⌖ Use My Location
                   </button>
                 </div>
               </div>

               <div style="display:flex;flex-direction:column;gap:12px;margin-bottom:22px;">
                 <div>
                   <label class="text-xs font-bold" style="display:block;margin-bottom:4px;">Full Name *</label>
                   <input id="c-name" class="input" placeholder="Enter your full name" autocomplete="name" value="${escapeHtml(customerInfo.fullName)}" />
                 </div>
                 <div>
                   <label class="text-xs font-bold" style="display:block;margin-bottom:4px;">Contact Number *</label>
                   <input id="c-phone" type="tel" maxlength="10" class="input" placeholder="10-digit mobile number" autocomplete="tel" value="${escapeHtml(customerInfo.phone)}" />
                 </div>
                 <div>
                   <label class="text-xs font-bold" style="display:block;margin-bottom:4px;">Email Address <span class="text-muted">(optional, for order updates)</span></label>
                   <input id="c-email" type="email" class="input" placeholder="you@example.com" autocomplete="email" value="${escapeHtml(customerInfo.email)}" />
                 </div>
               </div>

               <h3 style="font-size:16px;margin-bottom:12px;">📍 Address</h3>
               ${
                 user?.addresses?.length
                   ? `<div class="mb-4"><p class="text-xs text-muted font-bold mb-2">Saved Addresses</p><div style="display:flex;flex-wrap:wrap;gap:8px;">
                       ${user.addresses
                         .map(
                           (a, idx) => `<button type="button" data-addr-idx="${idx}" class="btn btn-secondary btn-sm" style="border-radius:12px;font-size:12px;">${escapeHtml(a.label)}: ${escapeHtml(a.houseNumber)}, ${escapeHtml(a.city)}</button>`
                         )
                         .join('')}
                     </div></div>`
                   : ''
               }
               <div style="display:flex;flex-direction:column;gap:12px;margin-bottom:20px;">
                 <div>
                   <label class="text-xs font-bold" style="display:block;margin-bottom:4px;">House no. / Building name *</label>
                   <input id="a-house" class="input" placeholder="Flat, House no., Building, Apartment" autocomplete="address-line1" value="${escapeHtml(shippingAddress.houseNumber)}" />
                 </div>
                 <div>
                   <label class="text-xs font-bold" style="display:block;margin-bottom:4px;">Road name / Area / Colony *</label>
                   <input id="a-street" class="input" placeholder="Street, Sector, Village, Locality" autocomplete="address-line2" value="${escapeHtml(shippingAddress.street)}" />
                 </div>
                 <div>
                   <label class="text-xs font-bold" style="display:block;margin-bottom:4px;">Pincode *</label>
                   <input id="a-pin" maxlength="6" inputmode="numeric" class="input" placeholder="6-digit Pincode" autocomplete="postal-code" value="${escapeHtml(shippingAddress.pinCode)}" />
                 </div>
                 <div class="grid-2-sm">
                   <div>
                     <label class="text-xs font-bold" style="display:block;margin-bottom:4px;">City *</label>
                     <input id="a-city" class="input" placeholder="City / District" autocomplete="address-level2" value="${escapeHtml(shippingAddress.city)}" />
                   </div>
                   <div>
                     <label class="text-xs font-bold" style="display:block;margin-bottom:4px;">State *</label>
                     <select id="a-state" class="input" autocomplete="address-level1">
                       <option value="">Select State</option>
                       ${INDIAN_STATES.map(
                         (st) => `<option value="${escapeHtml(st)}" ${shippingAddress.state === st ? 'selected' : ''}>${escapeHtml(st)}</option>`
                       ).join('')}
                     </select>
                   </div>
                 </div>
                 <div>
                   <label class="text-xs font-bold" style="display:block;margin-bottom:4px;">Nearby Landmark <span class="text-muted">(optional)</span></label>
                   <input id="a-landmark" class="input" placeholder="Nearby Famous Place/Shop/School,etc.(optional)" value="${escapeHtml(shippingAddress.landmark || '')}" />
                 </div>
               </div>

               <button type="button" id="save-addr-btn" class="btn btn-primary" style="width:100%;">Save Address and Continue</button>`
            : ''
        }

        ${
          step === 2
            ? `<h2 style="font-size:20px;margin-bottom:14px;">Order Summary</h2>
               <div style="margin-bottom:16px;">
                 ${cart
                   .map(
                     (c) => `<div class="flex-between" style="padding:10px 0;border-bottom:1px solid var(--accent);font-size:14px;">
                       <span>${escapeHtml(c.product.name)} × <strong>${c.quantity}</strong></span>
                       <strong>${formatINR(c.product.sellingPrice * c.quantity)}</strong>
                     </div>`
                   )
                   .join('')}
               </div>
               <div style="background:var(--secondary);padding:14px;border-radius:14px;font-size:13px;margin-bottom:18px;">
                 <strong>Delivering To:</strong> ${escapeHtml(customerInfo.fullName)} (${escapeHtml(customerInfo.phone)})<br/>
                 ${escapeHtml(shippingAddress.houseNumber)}, ${escapeHtml(shippingAddress.street)}, ${escapeHtml(shippingAddress.city)}, ${escapeHtml(shippingAddress.state)} - ${escapeHtml(shippingAddress.pinCode)}
                 ${shippingAddress.landmark ? `<br/><span class="text-muted">Landmark: ${escapeHtml(shippingAddress.landmark)}</span>` : ''}
               </div>
               <div style="display:flex;gap:10px;">
                 <button type="button" data-back="1" class="btn btn-secondary">Edit Address</button>
                 <button type="button" id="next-2" class="btn btn-primary">Proceed to Payment</button>
               </div>`
            : ''
        }

        ${
          step === 3
            ? `<h2 style="font-size:20px;margin-bottom:14px;">Payment Method</h2>
               <div style="margin-bottom:18px;">
                 <div class="card" style="padding:16px;text-align:left;border-radius:16px;border-color:var(--primary);background:var(--secondary);">
                   <div style="font-weight:600;font-size:15px;">💵 Cash on Delivery (COD)</div>
                   <div class="text-xs text-muted" style="margin-top:4px;">Pay in cash or UPI when your order is delivered to your doorstep.</div>
                 </div>
               </div>
               <div style="display:flex;gap:10px;">
                 <button type="button" data-back="2" class="btn btn-secondary">Back</button>
                 <button type="button" id="place-order-btn" class="btn btn-primary" style="flex:1;">🛡 Place Order • ${formatINR(totalAmount)}</button>
               </div>`
            : ''
        }
      </div>

      <div class="card" style="font-size:14px;display:flex;flex-direction:column;gap:10px;">
        <h3 style="font-size:16px;">Price Details</h3>
        <div class="flex-between"><span class="text-muted">Items Subtotal</span><span>${formatINR(subtotal)}</span></div>
        <div class="flex-between"><span class="text-muted">Shipping</span><span class="text-success">${shippingCharge === 0 ? 'FREE' : formatINR(shippingCharge)}</span></div>
        ${discount > 0 ? `<div class="flex-between text-success"><span>Coupon (${escapeHtml(couponObj.code)})</span><span>-${formatINR(discount)}</span></div>` : ''}
        <div class="flex-between" style="border-top:1px solid var(--accent);padding-top:10px;font-weight:700;font-size:16px;"><span>Total Payable</span><span>${formatINR(totalAmount)}</span></div>
      </div>
    </div>
  `;

  root.querySelectorAll('[data-go-step]').forEach((b) =>
    b.addEventListener('click', () => {
      const target = Number(b.getAttribute('data-go-step'));
      if (target < step) {
        step = target;
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    })
  );
  root.querySelectorAll('[data-back]').forEach((b) =>
    b.addEventListener('click', () => {
      step = Number(b.getAttribute('data-back'));
      errorMsg = '';
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    })
  );

  const syncFormToStorage = () => {
    const emailInput = document.getElementById('c-email')?.value.trim() || '';
    const phoneInput = (document.getElementById('c-phone')?.value || '').replace(/\D/g, '').slice(-10);
    const cDraft = {
      fullName: document.getElementById('c-name')?.value.trim() || '',
      phone: phoneInput,
      email: emailInput,
    };
    const sDraft = {
      houseNumber: document.getElementById('a-house')?.value.trim() || '',
      street: document.getElementById('a-street')?.value.trim() || '',
      pinCode: (document.getElementById('a-pin')?.value || '').replace(/\D/g, '').slice(0, 6),
      city: document.getElementById('a-city')?.value.trim() || '',
      state: document.getElementById('a-state')?.value.trim() || '',
      landmark: document.getElementById('a-landmark')?.value.trim() || '',
    };
    saveDeliveryToStorage(cDraft, sDraft);
  };

  ['c-name', 'c-phone', 'c-email', 'a-house', 'a-street', 'a-pin', 'a-city', 'a-state', 'a-landmark'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', syncFormToStorage);
      el.addEventListener('change', syncFormToStorage);
    }
  });

  document.getElementById('clear-saved-btn')?.addEventListener('click', () => {
    try {
      localStorage.removeItem(DELIVERY_STORAGE_KEY);
    } catch {}
    customerInfo = { fullName: '', email: '', phone: '' };
    shippingAddress = { houseNumber: '', street: '', city: '', state: '', pinCode: '', landmark: '' };
    render();
    showToast('Saved address cleared');
  });

  document.getElementById('use-location-btn')?.addEventListener('click', () => {
    const locBtn = document.getElementById('use-location-btn');
    if (!navigator.geolocation) {
      showToast('Location is not supported by your browser.');
      return;
    }
    locBtn.disabled = true;
    locBtn.textContent = 'Locating...';
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
          );
          const geo = await res.json();
          const addr = geo.address || {};
          const streetParts = [addr.road, addr.suburb, addr.neighbourhood].filter(Boolean);
          if (streetParts.length) document.getElementById('a-street').value = streetParts.join(', ');
          if (addr.postcode) document.getElementById('a-pin').value = addr.postcode.replace(/\D/g, '').slice(0, 6);
          const cityVal = addr.city || addr.town || addr.village || addr.county || '';
          if (cityVal) document.getElementById('a-city').value = cityVal;
          if (addr.state) {
            const matched = INDIAN_STATES.find((s) => s.toLowerCase() === addr.state.toLowerCase());
            if (matched) document.getElementById('a-state').value = matched;
          }
          syncFormToStorage();
          showToast('Location filled! Please verify and add house number.');
        } catch {
          showToast('Could not fetch address from location.');
        } finally {
          locBtn.disabled = false;
          locBtn.textContent = '⌖ Use My Location';
        }
      },
      () => {
        showToast('Location permission denied.');
        locBtn.disabled = false;
        locBtn.textContent = '⌖ Use My Location';
      }
    );
  });

  root.querySelectorAll('[data-addr-idx]').forEach((b) =>
    b.addEventListener('click', () => {
      const a = user.addresses[Number(b.getAttribute('data-addr-idx'))];
      if (a) {
        shippingAddress = {
          houseNumber: a.houseNumber,
          street: a.street,
          city: a.city,
          state: a.state,
          pinCode: a.pinCode,
          landmark: a.landmark || '',
        };
        render();
      }
    })
  );

  document.getElementById('save-addr-btn')?.addEventListener('click', () => {
    const emailVal = document.getElementById('c-email').value.trim();
    const rawPhone = document.getElementById('c-phone').value.replace(/\D/g, '').slice(-10);
    customerInfo = {
      fullName: document.getElementById('c-name').value.trim(),
      phone: rawPhone,
      email: emailVal || 'customer@minzo.store',
    };
    shippingAddress = {
      houseNumber: document.getElementById('a-house').value.trim(),
      street: document.getElementById('a-street').value.trim(),
      pinCode: document.getElementById('a-pin').value.replace(/\D/g, '').slice(0, 6),
      city: document.getElementById('a-city').value.trim(),
      state: document.getElementById('a-state').value.trim(),
      landmark: document.getElementById('a-landmark').value.trim(),
    };
    if (customerInfo.fullName.length < 2) {
      errorMsg = 'Please enter your full name.';
      render();
      return;
    }
    if (!/^[6-9]\d{9}$/.test(customerInfo.phone)) {
      errorMsg = 'Please enter a valid 10-digit Indian mobile number.';
      render();
      return;
    }
    if (emailVal && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) {
      errorMsg = 'Please enter a valid email address.';
      render();
      return;
    }
    if (
      !shippingAddress.houseNumber ||
      !shippingAddress.street ||
      !shippingAddress.city ||
      !shippingAddress.state ||
      !/^[1-8][0-9]{5}$/.test(shippingAddress.pinCode)
    ) {
      errorMsg = 'Please enter a complete address with a valid 6-digit Pincode.';
      render();
      return;
    }
    saveDeliveryToStorage({ ...customerInfo, email: emailVal }, shippingAddress);
    errorMsg = '';
    step = 2;
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  document.getElementById('next-2')?.addEventListener('click', () => {
    errorMsg = '';
    step = 3;
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  root.querySelectorAll('[data-pay]').forEach((b) =>
    b.addEventListener('click', () => {
      paymentMethod = b.getAttribute('data-pay');
      render();
    })
  );

  document.getElementById('place-order-btn')?.addEventListener('click', async () => {
    const btn = document.getElementById('place-order-btn');
    btn.disabled = true;
    errorMsg = '';
    try {
      const data = await apiFetch('/orders', {
        method: 'POST',
        body: JSON.stringify({
          items: cart.map((c) => ({ productId: c.product._id, quantity: c.quantity })),
          customerInfo,
          shippingAddress,
          paymentMethod,
          couponCode: couponObj?.code || undefined,
        }),
      });

      if (paymentMethod === 'cod') {
        completedOrder = data.order;
        saveDeliveryToStorage(customerInfo, shippingAddress);
        saveCart([]);
        sessionStorage.removeItem('minzo_checkout_coupon');
        showToast('Order placed successfully!');
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      if (!window.Razorpay) {
        errorMsg = 'Razorpay SDK failed to load. Please refresh or choose Cash on Delivery.';
        render();
        return;
      }

      const rzp = new window.Razorpay({
        key: data.razorpayKeyId,
        amount: data.razorpayOrder.amount,
        currency: data.razorpayOrder.currency,
        name: 'MINZO',
        description: `Order ${data.order.orderNumber}`,
        order_id: data.razorpayOrder.id,
        prefill: { name: customerInfo.fullName, email: customerInfo.email, contact: customerInfo.phone },
        theme: { color: '#FF6B5A' },
        handler: async (response) => {
          try {
            const verifyRes = await apiFetch('/orders/verify-razorpay', {
              method: 'POST',
              body: JSON.stringify({
                orderId: data.order._id,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });
            completedOrder = verifyRes.order;
            saveCart([]);
            sessionStorage.removeItem('minzo_checkout_coupon');
            showToast('Payment verified & order confirmed!');
            render();
          } catch (err) {
            errorMsg = err.message;
            render();
          }
        },
      });
      rzp.open();
    } catch (err) {
      errorMsg = err.message;
      render();
    }
  });
}

async function main() {
  user = await initLayout();
  if (user && user.role !== 'admin') {
    customerInfo = { fullName: user.name || '', email: user.email || '', phone: user.phone || '' };
    if (user.addresses?.[0]) {
      const a = user.addresses[0];
      shippingAddress = { houseNumber: a.houseNumber, street: a.street, city: a.city, state: a.state, pinCode: a.pinCode, landmark: a.landmark || '' };
    }
  } else {
    const saved = loadDeliveryFromStorage();
    if (saved?.customerInfo) customerInfo = { ...customerInfo, ...saved.customerInfo };
    if (saved?.shippingAddress) shippingAddress = { ...shippingAddress, ...saved.shippingAddress };
  }
  paymentMethod = 'cod';
  render();
}

main();
