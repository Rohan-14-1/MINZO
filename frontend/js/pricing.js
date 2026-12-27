import { query } from './db.js';

export const FREE_SHIPPING_THRESHOLD = 499;
export const STANDARD_SHIPPING_CHARGE = 49;

export const calculateShipping = (subtotal) => {
  if (subtotal <= 0) return 0;
  return subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_CHARGE;
};

export const validateAndComputeCoupon = async (code, subtotal) => {
  if (!code) return { discountAmount: 0, coupon: null, error: null };

  const normalized = String(code).trim().toUpperCase();
  const { rows } = await query(
    'SELECT * FROM coupons WHERE code = $1 AND is_active = TRUE',
    [normalized]
  );
  const coupon = rows[0];

  if (!coupon) {
    return { discountAmount: 0, coupon: null, error: 'Invalid or inactive coupon code.' };
  }

  if (new Date(coupon.expires_at) < new Date()) {
    return { discountAmount: 0, coupon: null, error: 'This coupon code has expired.' };
  }

  if (coupon.usage_limit !== null && coupon.usage_count >= coupon.usage_limit) {
    return { discountAmount: 0, coupon: null, error: 'This coupon has reached its usage limit.' };
  }

  const minVal = Number(coupon.min_order_value || 0);
  if (subtotal < minVal) {
    return {
      discountAmount: 0,
      coupon: null,
      error: `Minimum order of ₹${minVal} required for ${coupon.code}.`,
    };
  }

  let discountAmount = 0;
  const val = Number(coupon.discount_value);
  if (coupon.discount_type === 'percentage') {
    discountAmount = Math.round((subtotal * val) / 100);
    if (coupon.max_discount && discountAmount > Number(coupon.max_discount)) {
      discountAmount = Number(coupon.max_discount);
    }
  } else {
    discountAmount = val;
  }

  discountAmount = Math.min(discountAmount, subtotal);
  return { discountAmount, coupon, error: null };
};
