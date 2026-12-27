# MINZO Store Database Scripts

PostgreSQL schema, indexes, seed data, views, and admin analytics queries for `minzo_store`.

## Files

1. `01_create_database.sql` — Creates the `minzo_store` database if it does not exist.
2. `02_create_tables.sql` — Enables `pgcrypto` and creates all 11 application tables.
3. `03_create_indexes.sql` — Creates indexes for catalog, order, and review queries.
4. `04_seed_data.sql` — Inserts default categories, promo coupons, and initial admin/customer accounts.
5. `05_views.sql` — Creates reporting views (`v_active_products`, `v_order_summary`, `v_category_stats`, `v_daily_revenue`).
6. `06_admin_queries.sql` — Ready-to-run queries for store metrics, top products, low stock, and order analytics.

## Usage with `psql`

```bash
psql -h 127.0.0.1 -U postgres -f database/01_create_database.sql
psql -h 127.0.0.1 -U postgres -d minzo_store -f database/02_create_tables.sql
psql -h 127.0.0.1 -U postgres -d minzo_store -f database/03_create_indexes.sql
psql -h 127.0.0.1 -U postgres -d minzo_store -f database/04_seed_data.sql
psql -h 127.0.0.1 -U postgres -d minzo_store -f database/05_views.sql
```

To also seed the full 14-item demo product catalog, run:

```bash
npm run seed
```
