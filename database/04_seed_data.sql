-- 04_seed_data.sql
-- Idempotent seed data for categories, promo coupons, and default users.
-- Note: Full demo product catalog is also seeded via `npm run seed` (frontend/js/seedData.js).

INSERT INTO categories (name, slug, description, image, display_order, is_active)
VALUES
  ('Home & Decor', 'home-decor', 'Warm lamps, ceramic accents, and cosy room aesthetics.', 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=600&q=80', 1, TRUE),
  ('Cute Accessories', 'cute-accessories', 'Charming keychains, organizers, and everyday cute finds.', 'https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=600&q=80', 2, TRUE),
  ('Soft Toys & Teddy', 'soft-toys-teddy', 'Huggable plushies and adorable companions for every age.', 'https://images.unsplash.com/photo-1558877385-81a1c7e67d72?auto=format&fit=crop&w=600&q=80', 3, TRUE),
  ('Fashion & Lifestyle', 'fashion-lifestyle', 'Minimalist totes, lifestyle essentials, and daily style.', 'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=600&q=80', 4, TRUE),
  ('Beauty & Personal Care', 'beauty-personal-care', 'Self-care tools, vanity organizers, and skincare essentials.', 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=600&q=80', 5, TRUE),
  ('Gadgets & Accessories', 'gadgets-accessories', 'Pastel tech cases, desk lighting, and smart accessories.', 'https://images.unsplash.com/photo-1586953208448-b95a79798f07?auto=format&fit=crop&w=600&q=80', 6, TRUE),
  ('Gift Items', 'gift-items', 'Curated hampers and thoughtful gifts for someone special.', 'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?auto=format&fit=crop&w=600&q=80', 7, TRUE),
  ('Daily Essentials', 'daily-essentials', 'Practical tumblers, stationery, and everyday utility picks.', 'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=600&q=80', 8, TRUE)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO coupons (code, description, discount_type, discount_value, max_discount, min_order_value, expires_at, is_active)
VALUES
  ('MINZO10', '10% off up to ₹200 on orders ₹399+', 'percentage', 10, 200, 399, NOW() + INTERVAL '1 year', TRUE),
  ('WELCOME100', 'Flat ₹100 off on orders ₹699+', 'flat', 100, NULL, 699, NOW() + INTERVAL '1 year', TRUE)
ON CONFLICT (code) DO NOTHING;

INSERT INTO users (name, email, phone, password_hash, role)
VALUES
  ('MINZO Admin', 'admin@minzo.store', '9999999999', crypt('MinzoAdmin@2026', gen_salt('bf', 12)), 'admin'),
  ('Aarav Sharma', 'customer@minzo.store', '9876543210', crypt('Customer@123', gen_salt('bf', 12)), 'customer')
ON CONFLICT (email) DO NOTHING;
