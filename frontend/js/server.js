import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

import { connectDB, pool } from './db.js';
import { notFound, errorHandler } from './errorHandler.js';
import authRoutes from './authRoutes.js';
import productRoutes from './productRoutes.js';
import orderRoutes from './orderRoutes.js';
import adminRoutes from './adminRoutes.js';
import supportRoutes from './supportRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);

const uploadsDir = process.env.VERCEL
  ? '/tmp/uploads'
  : path.resolve(__dirname, '../../uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: false,
  })
);
app.use(
  cors({
    origin: true,
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api', apiLimiter);

// Block direct HTTP access to server-side JS files inside frontend/js
const SERVER_ONLY_JS = new Set([
  '/js/server.js',
  '/js/db.js',
  '/js/cloudinary.js',
  '/js/seedData.js',
  '/js/authMiddleware.js',
  '/js/errorHandler.js',
  '/js/upload.js',
  '/js/slugify.js',
  '/js/mappers.js',
  '/js/pricing.js',
  '/js/adminController.js',
  '/js/authController.js',
  '/js/chatController.js',
  '/js/orderController.js',
  '/js/productController.js',
  '/js/adminRoutes.js',
  '/js/authRoutes.js',
  '/js/orderRoutes.js',
  '/js/productRoutes.js',
  '/js/supportRoutes.js',
]);
app.use((req, res, next) => {
  if (SERVER_ONLY_JS.has(req.path)) {
    return res.status(404).json({ message: 'Not found' });
  }
  next();
});

// Serve local uploaded images and static HTML/CSS/JS frontend
app.use('/uploads', express.static(uploadsDir));
app.use(express.static(path.resolve(__dirname, '..')));

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', brand: 'MINZO', domain: 'minzo.store', db: 'connected' });
  } catch {
    res.status(503).json({ status: 'error', brand: 'MINZO', db: 'disconnected' });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/store', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/support', supportRoutes);

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5001;

if (!process.env.VERCEL) {
  connectDB()
    .then(() => {
      const server = app.listen(PORT, () => {
        console.log(`MINZO API server running on http://localhost:${PORT}`);
      });
      const shutdown = async () => {
        server.close(async () => {
          await pool.end().catch(() => {});
          process.exit(0);
        });
      };
      process.on('SIGTERM', shutdown);
      process.on('SIGINT', shutdown);
    })
    .catch((err) => {
      console.error('Failed to start server:', err);
      process.exit(1);
    });
}

export default app;
