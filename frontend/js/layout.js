import { apiFetch, escapeHtml, FALLBACK_IMAGE, formatINR, resolveImageUrl } from './api.js';
import { addRecentSearch, getCurrentUser, getRecentSearches, updateHeaderBadges } from './state.js';

const ANNOUNCEMENTS = [
  'Discover Trending Products at Amazing Prices!',
  'Special Deals on Your Favourite Finds.',
  'Shop More, Save More! Free Shipping on Orders ₹499+',
];

const NAV_CATEGORIES = [
  'Home & Decor',
  'Cute Accessories',
  'Soft Toys & Teddy',
  'Fashion & Lifestyle',
  'Beauty & Personal Care',
  'Gadgets & Accessories',
  'Stationery',
  'Gifts & Collectibles',
];

const slugify = (s) =>
  s.toLowerCase().trim().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-');

export async function initLayout() {
  const headerMount = document.getElementById('site-header-mount');
  const footerMount = document.getElementById('site-footer-mount');

  if (headerMount) {
    headerMount.innerHTML = `
      <div class="announcement-bar" id="announcement-bar">
        <span>✦</span> <strong id="announcement-text">${ANNOUNCEMENTS[0]}</strong>
      </div>
      <header class="site-header">
        <div class="container">
          <div class="header-inner">
            <div style="display:flex;align-items:center;gap:10px;">
              <button type="button" class="mobile-menu-btn" id="mobile-menu-btn" aria-label="Menu">☰</button>
              <a href="index.html" class="brand-logo">
                <span class="brand-mark">M</span>
                <div class="brand-text-wrap">
                  <span class="brand-name">MINZO</span>
                  <span class="brand-tagline">Everything You Love, For Less.</span>
                </div>
              </a>
            </div>

            <nav class="desktop-nav">
              <a href="index.html">Home</a>
              <a href="shop.html">Shop</a>
              <div class="nav-dropdown">
                <button type="button" class="nav-dropdown-btn">Categories ▾</button>
                <div class="nav-dropdown-menu">
                  ${NAV_CATEGORIES.map((c) => `<a href="shop.html?category=${slugify(c)}">${c}</a>`).join('')}
                </div>
              </div>
              <a href="shop.html?trending=true">Trending</a>
              <a href="shop.html?bestSeller=true">Best Sellers</a>
            </nav>

            <div class="search-wrap" id="desktop-search-wrap">
              <form id="desktop-search-form">
                <span class="search-icon">🔍</span>
                <input type="text" id="desktop-search-input" class="search-input" placeholder="Search for products, brands and more…" autocomplete="off" />
              </form>
              <div class="search-suggestions" id="search-suggestions"></div>
            </div>

            <div class="header-actions">
              <a href="track-order.html" class="admin-pill show" id="nav-track-pill">📦 Track Order</a>
              <a href="wishlist.html" class="icon-btn" aria-label="Wishlist" title="Wishlist">
                ♡ <span class="badge-count" id="nav-wish-badge" style="display:none">0</span>
              </a>
              <a href="cart.html" class="icon-btn" aria-label="Cart" title="Shopping Cart">
                🛍 <span class="badge-count" id="nav-cart-badge" style="display:none">0</span>
              </a>
            </div>
          </div>

          <div class="mobile-search-wrap">
            <form id="mobile-search-form">
              <span class="search-icon">🔍</span>
              <input type="text" id="mobile-search-input" class="search-input" placeholder="Search for products, brands and more…" />
            </form>
          </div>
        </div>

        <div class="mobile-drawer" id="mobile-drawer">
          <a href="index.html">Home</a>
          <a href="shop.html">Shop All Products</a>
          <a href="shop.html?trending=true">Trending</a>
          <a href="shop.html?bestSeller=true">Best Sellers</a>
          <a href="track-order.html">Track Order</a>
        </div>
      </header>
    `;
  }

  if (footerMount) {
    footerMount.innerHTML = `
      <footer class="site-footer">
        <div class="container">
          <div class="footer-grid">
            <div class="footer-brand-col">
              <a href="index.html" class="brand-logo" style="margin-bottom:14px;">
                <span class="brand-mark">M</span>
                <span class="brand-name" style="color:#fff;">MINZO</span>
              </a>
              <p style="font-size:13px;color:#D1D5DB;line-height:1.6;max-width:320px;">
                Everything You Love, For Less. Your modern Indian destination for trending, aesthetic, cute, and everyday lifestyle finds.
              </p>
              <div style="display:flex;gap:10px;margin-top:14px;">
                <a href="https://instagram.com" target="_blank" rel="noreferrer" class="footer-social-btn" aria-label="Instagram">IG</a>
                <a href="https://facebook.com" target="_blank" rel="noreferrer" class="footer-social-btn" aria-label="Facebook">FB</a>
              </div>
            </div>
            <div>
              <h4 class="footer-heading">Company</h4>
              <ul class="footer-links">
                <li><a href="info.html?page=about-us">About Us</a></li>
                <li><a href="info.html?page=contact-us">Contact Us</a></li>
                <li><a href="info.html?page=faqs">FAQs</a></li>
                <li><a href="track-order.html">Track Order</a></li>
              </ul>
            </div>
            <div>
              <h4 class="footer-heading">Policies</h4>
              <ul class="footer-links">
                <li><a href="info.html?page=shipping-policy">Shipping Policy</a></li>
                <li><a href="info.html?page=return-refund-policy">Return &amp; Refund Policy</a></li>
                <li><a href="info.html?page=privacy-policy">Privacy Policy</a></li>
                <li><a href="info.html?page=terms-conditions">Terms &amp; Conditions</a></li>
              </ul>
            </div>
            <div>
              <h4 class="footer-heading">Customer Care</h4>
              <ul class="footer-links">
                <li><a href="mailto:support@minzo.store">✉ support@minzo.store</a></li>
                <li>📍 Bengaluru, Karnataka, India</li>
                <li style="font-size:12px;color:#9CA3AF;">🕒 Mon – Sat: 10:00 AM – 7:00 PM IST</li>
              </ul>
            </div>
          </div>
          <div class="footer-bottom">
            <p>© ${new Date().getFullYear()} MINZO (minzo.store). All rights reserved.</p>
            <p>Made with care for modern Indian shoppers.</p>
          </div>
        </div>
      </footer>
      <div class="toast" id="minzo-toast"></div>
      <div class="chatbot-root" id="chatbot-root"></div>
    `;
  }

  // Rotate announcements
  let annIdx = 0;
  setInterval(() => {
    annIdx = (annIdx + 1) % ANNOUNCEMENTS.length;
    const el = document.getElementById('announcement-text');
    if (el) el.textContent = ANNOUNCEMENTS[annIdx];
  }, 3500);

  // Mobile drawer toggle
  document.getElementById('mobile-menu-btn')?.addEventListener('click', () => {
    document.getElementById('mobile-drawer')?.classList.toggle('open');
  });

  // Search form handlers
  const handleSearch = (inputEl) => {
    const q = inputEl.value.trim();
    if (!q) return;
    addRecentSearch(q);
    window.location.href = `shop.html?search=${encodeURIComponent(q)}`;
  };

  document.getElementById('desktop-search-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    handleSearch(document.getElementById('desktop-search-input'));
  });
  document.getElementById('mobile-search-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    handleSearch(document.getElementById('mobile-search-input'));
  });

  // Live search suggestions
  const searchInput = document.getElementById('desktop-search-input');
  const suggBox = document.getElementById('search-suggestions');
  const searchWrap = document.getElementById('desktop-search-wrap');
  let debounceTimer;

  if (searchInput && suggBox) {
    const renderRecent = () => {
      const recent = getRecentSearches();
      if (!recent.length) {
        suggBox.classList.remove('open');
        return;
      }
      suggBox.innerHTML = `
        <p class="text-xs text-muted" style="padding:4px 8px;font-weight:600;">RECENTLY SEARCHED</p>
        <div style="display:flex;flex-wrap:wrap;gap:6px;padding:4px 8px;">
          ${recent.map((r) => `<a href="shop.html?search=${encodeURIComponent(r)}" class="chat-chip">${escapeHtml(r)}</a>`).join('')}
        </div>
      `;
      suggBox.classList.add('open');
    };

    searchInput.addEventListener('focus', () => {
      if (!searchInput.value.trim()) renderRecent();
    });

    searchInput.addEventListener('input', () => {
      clearTimeout(debounceTimer);
      const q = searchInput.value.trim();
      if (!q) {
        renderRecent();
        return;
      }
      debounceTimer = setTimeout(async () => {
        try {
          const data = await apiFetch(`/store/products/suggestions?q=${encodeURIComponent(q)}`);
          if (!data.suggestions?.length) {
            suggBox.classList.remove('open');
            return;
          }
          suggBox.innerHTML = data.suggestions
            .map(
              (item) => `
              <a href="product.html?slug=${encodeURIComponent(item.slug)}" class="suggestion-item">
                <img src="${escapeHtml(resolveImageUrl(item.images?.[0]?.url))}" onerror="this.src='${FALLBACK_IMAGE}'" alt="" />
                <div style="flex:1;min-width:0;">
                  <div style="font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(item.name)}</div>
                  <div style="font-size:11px;color:#777">${escapeHtml(item.category)}</div>
                </div>
                <span style="font-size:13px;font-weight:700;color:#FF6B5A">${formatINR(item.sellingPrice)}</span>
              </a>`
            )
            .join('');
          suggBox.classList.add('open');
        } catch {
          suggBox.classList.remove('open');
        }
      }, 220);
    });

    document.addEventListener('click', (e) => {
      if (searchWrap && !searchWrap.contains(e.target)) {
        suggBox.classList.remove('open');
      }
    });
  }

  updateHeaderBadges();
  initChatbot();

  // Check logged-in user
  const user = await getCurrentUser();
  return user;
}

function initChatbot() {
  const root = document.getElementById('chatbot-root');
  if (!root) return;

  root.innerHTML = `
    <div class="chatbot-panel" id="chatbot-panel">
      <div class="chatbot-header">
        <div>
          <div style="font-weight:600;font-size:14px;">✦ MinzoBot Assistant</div>
          <div style="font-size:11px;color:#D1D5DB;">Instant Shopping &amp; Support Help</div>
        </div>
        <button type="button" id="chatbot-close" style="color:#fff;font-size:18px;">✕</button>
      </div>
      <div class="chatbot-messages" id="chatbot-messages">
        <div class="chat-bubble bot">Hi! I'm MinzoBot. Ask me for product recommendations, shipping info, return policies, or your orders!</div>
        <div class="chat-chips">
          <button type="button" class="chat-chip" data-chat-q="Show Trending Products">Show Trending Products</button>
          <button type="button" class="chat-chip" data-chat-q="Shipping Policy">Shipping Policy</button>
          <button type="button" class="chat-chip" data-chat-q="Return Policy">Return Policy</button>
          <button type="button" class="chat-chip" data-chat-q="Track My Order">Track My Order</button>
        </div>
      </div>
      <form class="chatbot-form" id="chatbot-form">
        <input type="text" id="chatbot-input" class="input input-pill" placeholder="Ask about lamps, gifts, shipping..." style="padding:8px 14px;font-size:13px;" />
        <button type="submit" class="btn btn-primary btn-sm" style="padding:8px 14px;">Send</button>
      </form>
    </div>
    <button type="button" class="chatbot-fab" id="chatbot-fab" aria-label="Open Support Chat">💬</button>
  `;

  const panel = document.getElementById('chatbot-panel');
  const fab = document.getElementById('chatbot-fab');
  const closeBtn = document.getElementById('chatbot-close');
  const msgBox = document.getElementById('chatbot-messages');
  const form = document.getElementById('chatbot-form');
  const input = document.getElementById('chatbot-input');

  fab.addEventListener('click', () => {
    panel.classList.add('open');
    fab.style.display = 'none';
  });
  closeBtn.addEventListener('click', () => {
    panel.classList.remove('open');
    fab.style.display = 'flex';
  });

  const sendMsg = async (text) => {
    const clean = text.trim();
    if (!clean) return;
    msgBox.insertAdjacentHTML('beforeend', `<div class="chat-bubble user">${escapeHtml(clean)}</div>`);
    input.value = '';
    msgBox.scrollTop = msgBox.scrollHeight;

    try {
      const data = await apiFetch('/support/chat', {
        method: 'POST',
        body: JSON.stringify({ message: clean }),
      });
      msgBox.insertAdjacentHTML('beforeend', `<div class="chat-bubble bot">${escapeHtml(data.reply)}</div>`);
      if (data.products?.length) {
        const cards = data.products
          .map(
            (p) => `
            <a href="product.html?slug=${encodeURIComponent(p.slug)}" class="suggestion-item" style="background:#fff;border:1px solid #FFE5D9;">
              <img src="${escapeHtml(resolveImageUrl(p.images?.[0]?.url))}" onerror="this.src='${FALLBACK_IMAGE}'" alt="" />
              <div style="flex:1;min-width:0;">
                <div style="font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(p.name)}</div>
                <div style="font-size:12px;font-weight:700;color:#FF6B5A">${formatINR(p.sellingPrice)}</div>
              </div>
            </a>`
          )
          .join('');
        msgBox.insertAdjacentHTML('beforeend', `<div style="display:flex;flex-direction:column;gap:6px;">${cards}</div>`);
      }
      if (data.suggestions?.length) {
        const chips = data.suggestions
          .map((s) => `<button type="button" class="chat-chip" data-chat-q="${escapeHtml(s)}">${escapeHtml(s)}</button>`)
          .join('');
        msgBox.insertAdjacentHTML('beforeend', `<div class="chat-chips">${chips}</div>`);
      }
    } catch {
      msgBox.insertAdjacentHTML('beforeend', `<div class="chat-bubble bot">Sorry, I had trouble connecting. Please try again!</div>`);
    }
    msgBox.scrollTop = msgBox.scrollHeight;
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    sendMsg(input.value);
  });

  msgBox.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-chat-q]');
    if (chip) sendMsg(chip.getAttribute('data-chat-q'));
  });
}
