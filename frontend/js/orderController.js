import crypto from 'crypto';
import Razorpay from 'razorpay';
import { pool, query } from './db.js';
import { calculateShipping, validateAndComputeCoupon } from './pricing.js';
import { mapOrder } from './mappers.js';

const getRazorpayClient = () => {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) return null;
  return new Razorpay({ key_id: keyId, key_secret: keySecret });
};

const generateOrderNumber = () => {
  const random = Math.floor(10000 + Math.random() * 90000);
  return `MNZ-${new Date().getFullYear()}-${random}`;
};

const hydrateOrder = async (orderRow) => {
  const [itemsRes, histRes] = await Promise.all([
    query('SELECT * FROM order_items WHERE order_id = $1', [orderRow.id]),
    query('SELECT * FROM order_status_history WHERE order_id = $1 ORDER BY updated_at ASC', [
      orderRow.id,
    ]),
  ]);
  return mapOrder(orderRow, itemsRes.rows, histRes.rows);
};

export const getPaymentConfig = (req, res) => {
  res.json({
    razorpayConfigured: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
    razorpayKeyId: process.env.RAZORPAY_KEY_ID || null,
    codEnabled: process.env.ENABLE_COD !== 'false',
  });
};

export const validateCoupon = async (req, res, next) => {
  try {
    const { code, subtotal } = req.body;
    const result = await validateAndComputeCoupon(code, Number(subtotal || 0));
    if (result.error) {
      return res.status(400).json({ message: result.error });
    }
    res.json({
      code: result.coupon.code,
      discountAmount: result.discountAmount,
      description: result.coupon.description,
    });
  } catch (error) {
    next(error);
  }
};

export const createOrder = async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { items, customerInfo, shippingAddress, paymentMethod, couponCode } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Your cart is empty.' });
    }
    if (!customerInfo?.fullName || !customerInfo?.email || !customerInfo?.phone) {
      return res.status(400).json({ message: 'Customer name, email, and phone are required.' });
    }
    if (
      !shippingAddress?.houseNumber ||
      !shippingAddress?.street ||
      !shippingAddress?.city ||
      !shippingAddress?.state ||
      !/^[1-8][0-9]{5}$/.test(String(shippingAddress?.pinCode || '').trim())
    ) {
      return res.status(400).json({
        message: 'Complete delivery address with valid 6-digit PIN code is required.',
      });
    }
    if (!['upi', 'card', 'netbanking', 'cod'].includes(paymentMethod)) {
      return res.status(400).json({ message: 'Invalid payment method.' });
    }
    if (paymentMethod === 'cod' && process.env.ENABLE_COD === 'false') {
      return res.status(400).json({ message: 'Cash on Delivery is currently disabled.' });
    }

    const orderItems = [];
    let subtotal = 0;
    let containsDemoItem = false;

    for (const item of items) {
      const { rows } = await client.query('SELECT * FROM products WHERE id = $1', [item.productId]);
      const product = rows[0];
      if (!product) {
        return res.status(404).json({ message: 'Product not found.' });
      }
      const qty = Math.max(1, Number(item.quantity));
      if (!product.is_available || product.stock < qty) {
        return res.status(400).json({
          message: `"${product.name}" is unavailable or has insufficient stock (Available: ${product.stock}).`,
        });
      }
      if (product.is_demo) containsDemoItem = true;

      const price = Number(product.selling_price);
      subtotal += price * qty;
      orderItems.push({
        productId: product.id,
        name: product.name,
        slug: product.slug,
        image: product.images?.[0]?.url || '',
        price,
        quantity: qty,
        isDemo: product.is_demo,
      });
    }

    const shippingCharge = calculateShipping(subtotal);
    const { discountAmount, coupon, error: couponError } = await validateAndComputeCoupon(
      couponCode,
      subtotal
    );

    if (couponCode && couponError) {
      return res.status(400).json({ message: couponError });
    }

    const totalAmount = Math.max(0, subtotal + shippingCharge - discountAmount);
    const orderNumber = generateOrderNumber();

    if (paymentMethod !== 'cod') {
      const razorpay = getRazorpayClient();
      if (!razorpay) {
        return res.status(503).json({
          code: 'PAYMENT_GATEWAY_UNCONFIGURED',
          message:
            'Online payment via Razorpay requires RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend environment variables. Please configure Razorpay credentials or choose Cash on Delivery.',
        });
      }
      if (containsDemoItem && process.env.NODE_ENV === 'production') {
        return res.status(400).json({
          message: 'Real online payments cannot be accepted for demo inventory.',
        });
      }

      const rpOrder = await razorpay.orders.create({
        amount: Math.round(totalAmount * 100),
        currency: 'INR',
        receipt: orderNumber,
      });

      await client.query('BEGIN');
      const { rows: ordRows } = await client.query(
        `INSERT INTO orders (order_number, user_id, customer_info, shipping_address, subtotal, shipping_charge, discount_amount, coupon_code, total_amount, payment_method, payment_status, razorpay_order_id, order_status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'pending',$11,'Order Placed') RETURNING *`,
        [
          orderNumber,
          req.user?.id || null,
          JSON.stringify(customerInfo),
          JSON.stringify(shippingAddress),
          subtotal,
          shippingCharge,
          discountAmount,
          coupon ? coupon.code : null,
          totalAmount,
          paymentMethod,
          rpOrder.id,
        ]
      );
      const orderRow = ordRows[0];

      for (const it of orderItems) {
        await client.query(
          `INSERT INTO order_items (order_id, product_id, name, slug, image, price, quantity, is_demo)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [orderRow.id, it.productId, it.name, it.slug, it.image, it.price, it.quantity, it.isDemo]
        );
      }
      await client.query(
        `INSERT INTO order_status_history (order_id, status, note) VALUES ($1, 'Order Placed', 'Awaiting Razorpay payment verification')`,
        [orderRow.id]
      );
      await client.query('COMMIT');

      return res.status(201).json({
        order: await hydrateOrder(orderRow),
        razorpayOrder: rpOrder,
        razorpayKeyId: process.env.RAZORPAY_KEY_ID,
      });
    }

    // Cash on Delivery transaction
    await client.query('BEGIN');
    const { rows: ordRows } = await client.query(
      `INSERT INTO orders (order_number, user_id, customer_info, shipping_address, subtotal, shipping_charge, discount_amount, coupon_code, total_amount, payment_method, payment_status, order_status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'cod','pending','Order Placed') RETURNING *`,
      [
        orderNumber,
        req.user?.id || null,
        JSON.stringify(customerInfo),
        JSON.stringify(shippingAddress),
        subtotal,
        shippingCharge,
        discountAmount,
        coupon ? coupon.code : null,
        totalAmount,
      ]
    );
    const orderRow = ordRows[0];

    for (const it of orderItems) {
      await client.query(
        `INSERT INTO order_items (order_id, product_id, name, slug, image, price, quantity, is_demo)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [orderRow.id, it.productId, it.name, it.slug, it.image, it.price, it.quantity, it.isDemo]
      );
      await client.query(
        `UPDATE products SET stock = GREATEST(0, stock - $1), sold_count = sold_count + $1, is_available = (stock - $1 > 0) WHERE id = $2`,
        [it.quantity, it.productId]
      );
    }

    await client.query(
      `INSERT INTO order_status_history (order_id, status, note) VALUES ($1, 'Order Placed', 'Order placed with Cash on Delivery')`,
      [orderRow.id]
    );

    if (coupon) {
      await client.query('UPDATE coupons SET usage_count = usage_count + 1 WHERE id = $1', [
        coupon.id,
      ]);
    }
    await client.query('COMMIT');

    res.status(201).json({ order: await hydrateOrder(orderRow) });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    next(error);
  } finally {
    client.release();
  }
};

export const verifyRazorpayPayment = async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keySecret) {
      return res.status(503).json({ message: 'Razorpay secret is not configured.' });
    }

    const { rows } = await client.query('SELECT * FROM orders WHERE id = $1', [orderId]);
    const orderRow = rows[0];
    if (!orderRow) return res.status(404).json({ message: 'Order not found.' });

    const expectedSignature = crypto
      .createHmac('sha256', keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    if (expectedSignature !== razorpay_signature) {
      await client.query(`UPDATE orders SET payment_status = 'failed' WHERE id = $1`, [orderId]);
      await client.query(
        `INSERT INTO order_status_history (order_id, status, note) VALUES ($1, $2, 'Razorpay signature verification failed')`,
        [orderId, orderRow.order_status]
      );
      return res.status(400).json({ message: 'Payment verification failed.' });
    }

    await client.query('BEGIN');
    const { rows: updatedRows } = await client.query(
      `UPDATE orders SET payment_status = 'paid', razorpay_payment_id = $1, razorpay_signature = $2, order_status = 'Confirmed', updated_at = NOW() WHERE id = $3 RETURNING *`,
      [razorpay_payment_id, razorpay_signature, orderId]
    );
    await client.query(
      `INSERT INTO order_status_history (order_id, status, note) VALUES ($1, 'Confirmed', 'Payment verified via Razorpay')`,
      [orderId]
    );

    const { rows: items } = await client.query('SELECT * FROM order_items WHERE order_id = $1', [
      orderId,
    ]);
    for (const it of items) {
      if (it.product_id) {
        await client.query(
          `UPDATE products SET stock = GREATEST(0, stock - $1), sold_count = sold_count + $1, is_available = (stock - $1 > 0) WHERE id = $2`,
          [it.quantity, it.product_id]
        );
      }
    }
    if (orderRow.coupon_code) {
      await client.query('UPDATE coupons SET usage_count = usage_count + 1 WHERE code = $1', [
        orderRow.coupon_code,
      ]);
    }
    await client.query('COMMIT');

    res.json({
      order: await hydrateOrder(updatedRows[0]),
      message: 'Payment verified and order confirmed!',
    });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    next(error);
  } finally {
    client.release();
  }
};

export const getMyOrders = async (req, res, next) => {
  try {
    const { rows } = await query(
      'SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC',
      [req.user.id]
    );
    const orders = await Promise.all(rows.map(hydrateOrder));
    res.json({ orders });
  } catch (error) {
    next(error);
  }
};

export const trackOrdersByContact = async (req, res, next) => {
  try {
    const raw = String(req.query.contact || req.query.email || req.query.phone || '').trim();
    if (!raw) {
      return res.status(400).json({ message: 'Please enter your Email ID or Contact Number.' });
    }

    let rows = [];
    if (raw.includes('@')) {
      const result = await query(
        `SELECT * FROM orders
         WHERE LOWER(customer_info->>'email') = LOWER($1)
         ORDER BY created_at DESC`,
        [raw]
      );
      rows = result.rows;
    } else {
      const digits = raw.replace(/\D/g, '').slice(-10);
      if (digits.length < 10) {
        return res.status(400).json({ message: 'Please enter a valid 10-digit Contact Number or Email ID.' });
      }
      const result = await query(
        `SELECT * FROM orders
         WHERE RIGHT(REGEXP_REPLACE(COALESCE(customer_info->>'phone', ''), '\\D', '', 'g'), 10) = $1
         ORDER BY created_at DESC`,
        [digits]
      );
      rows = result.rows;
    }

    if (!rows.length) {
      return res.status(404).json({ message: 'No orders found for that Email ID or Contact Number.' });
    }

    const orders = await Promise.all(rows.map(hydrateOrder));
    res.json({ orders });
  } catch (error) {
    next(error);
  }
};

export const trackOrder = async (req, res, next) => {
  try {
    const { orderNumber } = req.params;
    const { email, phone } = req.query;

    const { rows } = await query('SELECT * FROM orders WHERE order_number = $1', [
      orderNumber.toUpperCase(),
    ]);
    const orderRow = rows[0];
    if (!orderRow) return res.status(404).json({ message: 'Order not found.' });

    const isOwner = req.user && orderRow.user_id && orderRow.user_id === req.user.id;
    const isAdmin = req.user && req.user.role === 'admin';
    const emailMatches =
      email &&
      orderRow.customer_info?.email?.toLowerCase() === String(email).toLowerCase().trim();
    const phoneDigits = phone ? String(phone).replace(/\D/g, '').slice(-10) : '';
    const orderPhoneDigits = String(orderRow.customer_info?.phone || '').replace(/\D/g, '').slice(-10);
    const phoneMatches = phoneDigits.length === 10 && phoneDigits === orderPhoneDigits;

    if (!isOwner && !isAdmin && !emailMatches && !phoneMatches) {
      return res.status(403).json({
        message: 'Please provide the order email or contact number to track this order.',
      });
    }

    res.json({ order: await hydrateOrder(orderRow) });
  } catch (error) {
    next(error);
  }
};
