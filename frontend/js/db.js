import pg from 'pg';

const { Pool } = pg;

const poolConfig = process.env.DATABASE_URL
  ? {
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : false,
    }
  : {
      ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : false,
    };

// Reads DATABASE_URL in cloud deployments or PGHOST/PGPORT/PGDATABASE/PGUSER/PGPASSWORD locally
export const pool = new Pool(poolConfig);

export const query = (text, params) => pool.query(text, params);

export const connectDB = async () => {
  await pool.query('SELECT 1');
  console.log(`PostgreSQL Connected (${process.env.PGDATABASE || 'minzo_store'})`);
  return pool;
};
