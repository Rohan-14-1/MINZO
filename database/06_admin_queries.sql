-- 06_admin_queries.sql
-- Common administrative queries for store operations and analytics.

-- 1. Overall store metrics
SELECT
  (SELECT COUNT(*) FROM users WHERE role = 'customer') AS total_customers,
  (SELECT COUNT(*) FROM products WHERE is_available = TRUE) AS active_products,
  (SELECT COUNT(*) FROM orders) AS total_orders,
  (SELECT COALESCE(SUM(total_amount), 0) FROM orders WHERE payment_status = 'paid') AS paid_revenue;

-- 2. Top 10 best-selling products
SELECT name, category, selling_price, stock, sold_count
FROM products
ORDER BY sold_count DESC, rating DESC
LIMIT 10;

-- 3. Low-stock products (stock <= 5)
SELECT name, sku, category, stock, is_available
FROM products
WHERE stock <= 5
ORDER BY stock ASC;

-- 4. Recent orders with item count
SELECT *
FROM v_order_summary
ORDER BY created_at DESC
LIMIT 20;

-- 5. Orders grouped by status
SELECT order_status, COUNT(*) AS order_count, SUM(total_amount) AS total_value
FROM orders
GROUP BY order_status
ORDER BY order_count DESC;

-- 6. Active promo coupons and usage
SELECT code, discount_type, discount_value, usage_count, usage_limit, expires_at
FROM coupons
WHERE is_active = TRUE
ORDER BY created_at DESC;

-- 7. Newsletter subscribers
SELECT email, created_at
FROM newsletter_subscribers
ORDER BY created_at DESC;
