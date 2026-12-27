import express from 'express';
import { query } from './db.js';
import { handleSupportChat } from './chatController.js';
import { optionalAuth } from './authMiddleware.js';

const router = express.Router();

router.post('/newsletter', async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }
    const existing = await query('SELECT id FROM newsletter_subscribers WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      return res.json({ message: 'You are already subscribed to MINZO updates!' });
    }
    await query('INSERT INTO newsletter_subscribers (email) VALUES ($1)', [email]);
    res.status(201).json({ message: 'Welcome to the MINZO loop! Check your inbox for deals.' });
  } catch (error) {
    next(error);
  }
});

router.post('/chat', optionalAuth, handleSupportChat);

export default router;
