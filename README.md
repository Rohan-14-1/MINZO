# MINZO Store

Modern Indian E-commerce Marketplace (`minzo.store`) built with HTML, CSS, JavaScript, Node.js/Express, and PostgreSQL.

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure `.env` from `.env.example` with your PostgreSQL credentials (`PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`).
3. Create and seed the database:
   ```bash
   psql -h 127.0.0.1 -U postgres -f database/01_create_database.sql
   psql -h 127.0.0.1 -U postgres -d minzo_store -f database/02_create_tables.sql
   psql -h 127.0.0.1 -U postgres -d minzo_store -f database/03_create_indexes.sql
   psql -h 127.0.0.1 -U postgres -d minzo_store -f database/04_seed_data.sql
   psql -h 127.0.0.1 -U postgres -d minzo_store -f database/05_views.sql
   npm run seed
   ```
4. Start the server:
   ```bash
   npm start
   ```

## Production Deployment

1. **Build / Start Commands:**
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Node Version: `>= 18.0.0`
2. **Environment Variables:**
   - `NODE_ENV=production`
   - `PORT` (provided automatically by your host, defaults to `5001`)
   - `DATABASE_URL` (managed PostgreSQL connection string) and `DATABASE_SSL=true`
   - `JWT_SECRET` (long random secret string)
   - `ADMIN_EMAIL` and `ADMIN_PASSWORD`
   - `ENABLE_COD=true`
   - Optional `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` for persistent cloud image uploads
3. **Database Initialization:**
   Run `database/02_create_tables.sql`, `database/03_create_indexes.sql`, `database/04_seed_data.sql`, `database/05_views.sql`, and `npm run seed` against your production PostgreSQL database.
4. **Health Check:**
   `GET /api/health` returns `200` with `{"status":"ok","brand":"MINZO","domain":"minzo.store","db":"connected"}`.
