import { apiFetch } from './api.js';
import { initLayout } from './layout.js';
import { bindProductGridEvents, renderProductCardHTML } from './state.js';

async function main() {
  await initLayout();

  try {
    const [trendRes, bestRes, dealRes] = await Promise.all([
      apiFetch('/store/products?trending=true&limit=8'),
      apiFetch('/store/products?bestSeller=true&limit=4'),
      apiFetch('/store/products?todaysDeal=true&limit=4'),
    ]);

    const renderSection = (id, list) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.innerHTML = list.map(renderProductCardHTML).join('');
      bindProductGridEvents(el, list);
    };

    renderSection('home-trending', trendRes.products || []);
    renderSection('home-bestsellers', bestRes.products || []);
    renderSection('home-deals', dealRes.products || []);
  } catch (err) {
    console.error('Failed to load homepage:', err);
  }

  const newsForm = document.getElementById('newsletter-form');
  newsForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const emailEl = document.getElementById('newsletter-email');
    const msgEl = document.getElementById('newsletter-msg');
    const btn = document.getElementById('newsletter-btn');
    btn.disabled = true;
    try {
      const data = await apiFetch('/support/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email: emailEl.value }),
      });
      msgEl.style.color = '#269B65';
      msgEl.textContent = data.message;
      emailEl.value = '';
    } catch (err) {
      msgEl.style.color = '#FF6B5A';
      msgEl.textContent = err.message;
    } finally {
      btn.disabled = false;
    }
  });
}

main();
