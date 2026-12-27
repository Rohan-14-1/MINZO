-- 05_views.sql
-- Useful reporting and storefront views for minzo_store.

CREATE OR REPLACE VIEW v_active_products AS
SELECT
  p.id,
  p.name,
  p.slug,
  p.sku,
  p.category,
  p.category_slug,
  p.selling_price,
  p.mrp,
  (p.mrp - p.selling_price) AS savings_amount,
  p.discount_percentage,
  p.stock,
  p.is_trending,
  p.is_best_seller,
  p.is_todays_deal,
  p.rating,
  p.num_reviews,
  p.sold_count,
  p.created_at
FROM products p
WHERE p.is_available = TRUE;

CREATE OR REPLACE VIEW v_order_summary AS
SELECT
  o.id,
  o.order_number,
  o.user_id,
  o.customer_info->>'name' AS customer_name,
  o.customer_info->>'email' AS customer_email,
  o.total_amount,
  o.payment_method,
  o.payment_status,
  o.order_status,
  o.refund_status,
  COALESCE(SUM(oi.quantity), 0) AS total_items,
  o.created_at
FROM orders o
LEFT JOIN order_items oi ON oi.order_id = o.id
GROUP BY o.id;

CREATE OR REPLACE VIEW v_category_stats AS
SELECT
  c.name AS category_name,
  c.slug AS category_slug,
  COUNT(p.id) AS product_count,
  COALESCE(SUM(p.stock), 0) AS total_stock,
  COALESCE(SUM(p.sold_count), 0) AS total_sold
FROM categories c
LEFT JOIN products p ON p.category_slug = c.slug
GROUP BY c.id, c.name, c.slug
ORDER BY c.display_order ASC;

CREATE OR REPLACE VIEW v_daily_revenue AS
SELECT
  DATE(created_at) AS order_date,
  COUNT(*) AS total_orders,
  SUM(total_amount) AS gross_revenue,
  SUM(discount_amount) AS total_discounts
FROM orders
WHERE payment_status <> 'failed'
GROUP BY DATE(created_at)
ORDER BY order_date DESC;
