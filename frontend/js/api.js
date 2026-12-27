export const BACKEND_ORIGIN = ['5173', '5500', '3000'].includes(window.location.port)
  ? 'http://localhost:5001'
  : '';
export const API_URL = `${BACKEND_ORIGIN}/api`;

export const FREE_SHIPPING_THRESHOLD = 499;
export const STANDARD_SHIPPING_CHARGE = 49;

export const FALLBACK_IMAGE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='400' viewBox='0 0 400 400'%3E%3Crect width='400' height='400' fill='%23FFF9F3'/%3E%3Ccircle cx='200' cy='180' r='56' fill='%23FFE5D9'/%3E%3Ctext x='200' y='275' text-anchor='middle' font-family='Poppins,sans-serif' font-size='22' font-weight='600' fill='%23FF6B5A'%3EMINZO%3C/text%3E%3C/svg%3E";

export function resolveImageUrl(url) {
  if (!url) return FALLBACK_IMAGE;
  if (url.startsWith('/uploads/')) return `${BACKEND_ORIGIN}${url}`;
  return url;
}

export function formatINR(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

export async function apiFetch(path, options = {}) {
  const token = localStorage.getItem('minzo_token');
  const headers = { ...(options.headers || {}) };

  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_URL}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || 'Request failed');
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
