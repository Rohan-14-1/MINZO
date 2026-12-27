import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query } from './db.js';
import { mapAddress, mapProduct } from './mappers.js';

const signToken = (user) =>
  jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

const buildUserPayload = async (userRow) => {
  const [addrRes, wishRes] = await Promise.all([
    query('SELECT * FROM addresses WHERE user_id = $1 ORDER BY created_at DESC', [userRow.id]),
    query('SELECT product_id FROM wishlists WHERE user_id = $1', [userRow.id]),
  ]);

  return {
    id: userRow.id,
    name: userRow.name,
    email: userRow.email,
    phone: userRow.phone,
    role: userRow.role,
    addresses: addrRes.rows.map(mapAddress),
    wishlist: wishRes.rows.map((w) => w.product_id),
    createdAt: userRow.created_at,
  };
};

export const register = async (req, res, next) => {
  try {
    const { name, email, password, phone } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }

    const cleanEmail = email.toLowerCase().trim();
    const existing = await query('SELECT id FROM users WHERE email = $1', [cleanEmail]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const { rows } = await query(
      `INSERT INTO users (name, email, phone, password_hash, role)
       VALUES ($1, $2, $3, $4, 'customer')
       RETURNING id, name, email, phone, role, created_at`,
      [name.trim(), cleanEmail, phone ? phone.trim() : '', passwordHash]
    );

    const user = rows[0];
    const token = signToken(user);
    res.status(201).json({ token, user: await buildUserPayload(user) });
  } catch (error) {
    next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const { rows } = await query(
      'SELECT * FROM users WHERE email = $1',
      [email.toLowerCase().trim()]
    );
    const user = rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const token = signToken(user);
    res.json({ token, user: await buildUserPayload(user) });
  } catch (error) {
    next(error);
  }
};

export const getMe = async (req, res, next) => {
  try {
    const { rows } = await query(
      'SELECT id, name, email, phone, role, created_at FROM users WHERE id = $1',
      [req.user.id]
    );
    res.json({ user: await buildUserPayload(rows[0]) });
  } catch (error) {
    next(error);
  }
};

export const updateProfile = async (req, res, next) => {
  try {
    const { name, phone } = req.body;
    const { rows } = await query(
      `UPDATE users SET
         name = COALESCE(NULLIF($1, ''), name),
         phone = COALESCE($2, phone),
         updated_at = NOW()
       WHERE id = $3
       RETURNING id, name, email, phone, role, created_at`,
      [name ? name.trim() : '', phone !== undefined ? phone.trim() : null, req.user.id]
    );
    res.json({ user: await buildUserPayload(rows[0]), message: 'Profile updated successfully.' });
  } catch (error) {
    next(error);
  }
};

export const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword || newPassword.length < 6) {
      return res.status(400).json({
        message: 'Current password and a new password (min 6 characters) are required.',
      });
    }

    const { rows } = await query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
    if (!(await bcrypt.compare(currentPassword, rows[0].password_hash))) {
      return res.status(401).json({ message: 'Current password is incorrect.' });
    }

    const newHash = await bcrypt.hash(newPassword, 12);
    await query('UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2', [
      newHash,
      req.user.id,
    ]);
    res.json({ message: 'Password updated successfully.' });
  } catch (error) {
    next(error);
  }
};

export const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ message: 'Email is required.' });

    const { rows } = await query('SELECT id FROM users WHERE email = $1', [
      email.toLowerCase().trim(),
    ]);
    if (!rows[0]) {
      return res.json({
        message: 'If an account exists with this email, a password reset link has been generated.',
      });
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expires = new Date(Date.now() + 30 * 60 * 1000);

    await query(
      'UPDATE users SET reset_password_token = $1, reset_password_expires = $2 WHERE id = $3',
      [hashedToken, expires, rows[0].id]
    );

    res.json({
      message:
        'Password reset link generated. Configure SMTP credentials in production to send emails automatically.',
      ...(process.env.NODE_ENV === 'development' && { devResetToken: rawToken }),
    });
  } catch (error) {
    next(error);
  }
};

export const resetPassword = async (req, res, next) => {
  try {
    const { token, newPassword } = req.body;
    if (!token || !newPassword || newPassword.length < 6) {
      return res.status(400).json({ message: 'Valid reset token and password (min 6 chars) required.' });
    }

    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
    const { rows } = await query(
      'SELECT id FROM users WHERE reset_password_token = $1 AND reset_password_expires > NOW()',
      [hashedToken]
    );

    if (!rows[0]) {
      return res.status(400).json({ message: 'Reset token is invalid or has expired.' });
    }

    const newHash = await bcrypt.hash(newPassword, 12);
    await query(
      'UPDATE users SET password_hash = $1, reset_password_token = NULL, reset_password_expires = NULL WHERE id = $2',
      [newHash, rows[0].id]
    );

    res.json({ message: 'Password has been reset. You can now log in.' });
  } catch (error) {
    next(error);
  }
};

export const addAddress = async (req, res, next) => {
  try {
    const { label, fullName, phone, houseNumber, street, city, state, pinCode, isDefault } = req.body;
    if (!fullName || !phone || !houseNumber || !street || !city || !state || !pinCode) {
      return res.status(400).json({ message: 'All address fields are required.' });
    }

    if (isDefault) {
      await query('UPDATE addresses SET is_default = FALSE WHERE user_id = $1', [req.user.id]);
    }

    await query(
      `INSERT INTO addresses (user_id, label, full_name, phone, house_number, street, city, state, pin_code, is_default)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        req.user.id,
        label || 'Home',
        fullName,
        phone,
        houseNumber,
        street,
        city,
        state,
        pinCode,
        Boolean(isDefault),
      ]
    );

    const { rows } = await query(
      'SELECT * FROM addresses WHERE user_id = $1 ORDER BY created_at DESC',
      [req.user.id]
    );
    res.status(201).json({ addresses: rows.map(mapAddress) });
  } catch (error) {
    next(error);
  }
};

export const deleteAddress = async (req, res, next) => {
  try {
    await query('DELETE FROM addresses WHERE id = $1 AND user_id = $2', [
      req.params.addressId,
      req.user.id,
    ]);
    const { rows } = await query(
      'SELECT * FROM addresses WHERE user_id = $1 ORDER BY created_at DESC',
      [req.user.id]
    );
    res.json({ addresses: rows.map(mapAddress) });
  } catch (error) {
    next(error);
  }
};

export const getWishlist = async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT p.* FROM products p
       INNER JOIN wishlists w ON w.product_id = p.id
       WHERE w.user_id = $1
       ORDER BY w.created_at DESC`,
      [req.user.id]
    );
    res.json({ wishlist: rows.map((r) => mapProduct(r)) });
  } catch (error) {
    next(error);
  }
};

export const toggleWishlist = async (req, res, next) => {
  try {
    const { productId } = req.params;
    const prodCheck = await query('SELECT id FROM products WHERE id = $1', [productId]);
    if (!prodCheck.rows[0]) {
      return res.status(404).json({ message: 'Product not found.' });
    }

    const existsRes = await query(
      'SELECT 1 FROM wishlists WHERE user_id = $1 AND product_id = $2',
      [req.user.id, productId]
    );

    let added = false;
    if (existsRes.rows.length > 0) {
      await query('DELETE FROM wishlists WHERE user_id = $1 AND product_id = $2', [
        req.user.id,
        productId,
      ]);
    } else {
      await query('INSERT INTO wishlists (user_id, product_id) VALUES ($1, $2)', [
        req.user.id,
        productId,
      ]);
      added = true;
    }

    const { rows } = await query(
      `SELECT p.* FROM products p
       INNER JOIN wishlists w ON w.product_id = p.id
       WHERE w.user_id = $1
       ORDER BY w.created_at DESC`,
      [req.user.id]
    );

    res.json({
      wishlist: rows.map((r) => mapProduct(r)),
      added,
    });
  } catch (error) {
    next(error);
  }
};
