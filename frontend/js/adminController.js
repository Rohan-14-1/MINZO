import { query } from './db.js';
import cloudinary, { isCloudinaryConfigured } from './cloudinary.js';
import { slugify } from './slugify.js';
import { mapCoupon, mapOrder, mapProduct } from './mappers.js';

const ORDER_STATUSES = [
  'Order Placed',
  'Confirmed',
  'Processing',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
  'Returned',
];

const computeDiscount = (sellingPrice, mrp) => {
  if (mrp > 0 && sellingPrice <= mrp) {
    return Math.round(((mrp - sellingPrice) / mrp) * 100);
  }
  return 0;
};

export const getDashboardAnalytics = async (req, res, next) => {
  try {
    const [prodCnt, custCnt, ordCnt, revRes, bestRes, recentRes] = await Promise.all([
      query('SELECT COUNT(*)::int AS cnt FROM products'),
      query(`
        SELECT COUNT(*)::int AS cnt FROM (
          SELECT LOWER(TRIM(email)) AS email FROM users WHERE role = 'customer' AND COALESCE(TRIM(email), '') <> ''
          UNION
          SELECT LOWER(TRIM(customer_info->>'email')) AS email FROM orders WHERE COALESCE(TRIM(customer_info->>'email'), '') <> ''
        ) distinct_customers
      `),
      query('SELECT COUNT(*)::int AS cnt FROM orders'),
      query(
        "SELECT COALESCE(SUM(total_amount), 0)::numeric AS rev FROM orders WHERE order_status NOT IN ('Cancelled', 'Returned')"
      ),
      query('SELECT id, name, slug, selling_price, sold_count, stock, images FROM products ORDER BY sold_count DESC LIMIT 5'),
      query('SELECT * FROM orders ORDER BY created_at DESC LIMIT 8'),
    ]);

    res.json({
      analytics: {
        totalRevenue: Number(revRes.rows[0].rev || 0),
        totalOrders: ordCnt.rows[0].cnt,
        totalCustomers: custCnt.rows[0].cnt,
        totalProducts: prodCnt.rows[0].cnt,
        bestSellingProducts: bestRes.rows.map((p) => ({
          _id: p.id,
          name: p.name,
          slug: p.slug,
          sellingPrice: Number(p.selling_price),
          soldCount: Number(p.sold_count),
          stock: Number(p.stock),
          images: p.images || [],
        })),
        recentOrders: recentRes.rows.map((o) => mapOrder(o)),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const adminUploadImage = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No image file provided.' });
    }

    if (isCloudinaryConfigured) {
      const b64 = Buffer.from(req.file.buffer).toString('base64');
      const dataURI = `data:${req.file.mimetype};base64,${b64}`;
      const result = await cloudinary.uploader.upload(dataURI, { folder: 'minzo-products' });
      return res.json({ url: result.secure_url, provider: 'cloudinary' });
    }

    res.json({ url: `/uploads/${req.file.filename}`, provider: 'local' });
  } catch (error) {
    next(error);
  }
};

export const adminCreateProduct = async (req, res, next) => {
  try {
    const {
      name,
      shortDescription,
      description,
      category,
      sellingPrice,
      mrp,
      stock,
      images,
      isTrending,
      isBestSeller,
      isTodaysDeal,
      isDemo,
      specifications,
      tags,
    } = req.body;

    if (!name || !description || !category || sellingPrice === undefined || mrp === undefined) {
      return res.status(400).json({
        message: 'Name, description, category, sellingPrice, and mrp are required.',
      });
    }

    const baseSlug = slugify(name);
    const existing = await query('SELECT id FROM products WHERE slug = $1', [baseSlug]);
    const slug = existing.rows.length ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

    const sp = Number(sellingPrice);
    const m = Number(mrp);
    const st = Number(stock || 0);
    const disc = computeDiscount(sp, m);
    const imgs = images?.length ? images : [{ url: '/images/products/mushroom-lamp.svg', alt: name }];

    const { rows } = await query(
      `INSERT INTO products
        (name, slug, sku, short_description, description, category, category_slug, selling_price, mrp, discount_percentage, images, stock, is_available, is_demo, is_trending, is_best_seller, is_todays_deal, specifications, tags)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
       RETURNING *`,
      [
        name.trim(),
        slug,
        `MNZ-${Date.now().toString().slice(-6)}`,
        shortDescription || '',
        description,
        category,
        slugify(category),
        sp,
        m,
        disc,
        JSON.stringify(imgs),
        st,
        st > 0,
        Boolean(isDemo),
        Boolean(isTrending),
        Boolean(isBestSeller),
        Boolean(isTodaysDeal),
        JSON.stringify(specifications || []),
        tags || [],
      ]
    );

    res.status(201).json({ product: mapProduct(rows[0]) });
  } catch (error) {
    next(error);
  }
};

export const adminUpdateProduct = async (req, res, next) => {
  try {
    const existing = await query('SELECT * FROM products WHERE id = $1', [req.params.id]);
    const cur = existing.rows[0];
    if (!cur) return res.status(404).json({ message: 'Product not found.' });

    const b = req.body;
    const sp = b.sellingPrice !== undefined ? Number(b.sellingPrice) : Number(cur.selling_price);
    const m = b.mrp !== undefined ? Number(b.mrp) : Number(cur.mrp);
    const st = b.stock !== undefined ? Number(b.stock) : Number(cur.stock);
    const cat = b.category !== undefined ? b.category : cur.category;
    const disc = computeDiscount(sp, m);
    const avail = st > 0 && (b.isAvailable !== undefined ? Boolean(b.isAvailable) : true);

    const { rows } = await query(
      `UPDATE products SET
         name = $1,
         short_description = $2,
         description = $3,
         category = $4,
         category_slug = $5,
         selling_price = $6,
         mrp = $7,
         discount_percentage = $8,
         stock = $9,
         is_available = $10,
         is_trending = $11,
         is_best_seller = $12,
         is_todays_deal = $13,
         is_demo = $14,
         images = $15,
         specifications = $16,
         tags = $17,
         updated_at = NOW()
       WHERE id = $18
       RETURNING *`,
      [
        b.name !== undefined ? b.name.trim() : cur.name,
        b.shortDescription !== undefined ? b.shortDescription : cur.short_description,
        b.description !== undefined ? b.description : cur.description,
        cat,
        slugify(cat),
        sp,
        m,
        disc,
        st,
        avail,
        b.isTrending !== undefined ? Boolean(b.isTrending) : cur.is_trending,
        b.isBestSeller !== undefined ? Boolean(b.isBestSeller) : cur.is_best_seller,
        b.isTodaysDeal !== undefined ? Boolean(b.isTodaysDeal) : cur.is_todays_deal,
        b.isDemo !== undefined ? Boolean(b.isDemo) : cur.is_demo,
        JSON.stringify(b.images !== undefined ? b.images : cur.images),
        JSON.stringify(b.specifications !== undefined ? b.specifications : cur.specifications),
        b.tags !== undefined ? b.tags : cur.tags,
        req.params.id,
      ]
    );

    res.json({ product: mapProduct(rows[0]) });
  } catch (error) {
    next(error);
  }
};

export const adminDeleteProduct = async (req, res, next) => {
  try {
    const { rows } = await query('DELETE FROM products WHERE id = $1 RETURNING id', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ message: 'Product not found.' });
    res.json({ message: 'Product deleted successfully.' });
  } catch (error) {
    next(error);
  }
};

export const adminGetOrders = async (req, res, next) => {
  try {
    const { rows } = await query('SELECT * FROM orders ORDER BY created_at DESC');
    const itemsRes = await query('SELECT * FROM order_items ORDER BY id ASC');
    const itemsByOrder = new Map();
    for (const it of itemsRes.rows) {
      if (!itemsByOrder.has(it.order_id)) itemsByOrder.set(it.order_id, []);
      itemsByOrder.get(it.order_id).push(it);
    }
    res.json({ orders: rows.map((o) => mapOrder(o, itemsByOrder.get(o.id) || [])) });
  } catch (error) {
    next(error);
  }
};

export const adminUpdateOrderStatus = async (req, res, next) => {
  try {
    const { orderStatus, refundStatus, note } = req.body;
    const curRes = await query('SELECT * FROM orders WHERE id = $1', [req.params.id]);
    const cur = curRes.rows[0];
    if (!cur) return res.status(404).json({ message: 'Order not found.' });

    let nextOrderStatus = cur.order_status;
    let nextRefundStatus = cur.refund_status;
    let nextPaymentStatus = cur.payment_status;

    if (orderStatus) {
      if (!ORDER_STATUSES.includes(orderStatus)) {
        return res.status(400).json({ message: 'Invalid order status.' });
      }
      nextOrderStatus = orderStatus;
      await query(
        'INSERT INTO order_status_history (order_id, status, note) VALUES ($1, $2, $3)',
        [cur.id, orderStatus, note || `Status updated to ${orderStatus} by admin`]
      );
      if (orderStatus === 'Cancelled' && cur.payment_status === 'paid' && !refundStatus) {
        nextRefundStatus = 'requested';
      }
    }

    if (refundStatus) {
      nextRefundStatus = refundStatus;
      if (refundStatus === 'processed') {
        nextPaymentStatus = 'refunded';
      }
    }

    const { rows } = await query(
      `UPDATE orders SET order_status = $1, refund_status = $2, payment_status = $3, updated_at = NOW() WHERE id = $4 RETURNING *`,
      [nextOrderStatus, nextRefundStatus, nextPaymentStatus, cur.id]
    );

    res.json({ order: mapOrder(rows[0]) });
  } catch (error) {
    next(error);
  }
};

export const adminGetCustomers = async (req, res, next) => {
  try {
    const { rows } = await query(`
      WITH order_customers AS (
        SELECT
          LOWER(TRIM(customer_info->>'email')) AS email_key,
          (ARRAY_AGG(NULLIF(TRIM(customer_info->>'fullName'), '') ORDER BY created_at DESC))[1] AS name,
          (ARRAY_AGG(NULLIF(TRIM(customer_info->>'phone'), '') ORDER BY created_at DESC))[1] AS phone,
          COUNT(*)::int AS order_count,
          COALESCE(SUM(total_amount), 0)::numeric AS total_spent,
          MAX(created_at) AS last_activity
        FROM orders
        WHERE COALESCE(TRIM(customer_info->>'email'), '') <> ''
        GROUP BY LOWER(TRIM(customer_info->>'email'))
      ),
      registered_customers AS (
        SELECT
          LOWER(TRIM(email)) AS email_key,
          name,
          phone,
          created_at
        FROM users
        WHERE role = 'customer' AND COALESCE(TRIM(email), '') <> ''
      )
      SELECT
        COALESCE(oc.email_key, rc.email_key) AS email,
        COALESCE(oc.name, rc.name, 'Customer') AS name,
        COALESCE(oc.phone, rc.phone, '') AS phone,
        COALESCE(oc.order_count, 0)::int AS order_count,
        COALESCE(oc.total_spent, 0)::numeric AS total_spent,
        COALESCE(oc.last_activity, rc.created_at) AS created_at
      FROM order_customers oc
      FULL OUTER JOIN registered_customers rc ON rc.email_key = oc.email_key
      ORDER BY created_at DESC NULLS LAST
    `);

    res.json({
      customers: rows.map((c) => ({
        _id: c.email,
        name: c.name,
        email: c.email,
        phone: c.phone,
        createdAt: c.created_at,
        orderCount: c.order_count,
        totalSpent: Number(c.total_spent),
      })),
    });
  } catch (error) {
    next(error);
  }
};

export const adminGetCoupons = async (req, res, next) => {
  try {
    const { rows } = await query('SELECT * FROM coupons ORDER BY created_at DESC');
    res.json({ coupons: rows.map(mapCoupon) });
  } catch (error) {
    next(error);
  }
};

export const adminCreateCoupon = async (req, res, next) => {
  try {
    const { code, description, discountType, discountValue, maxDiscount, minOrderValue, expiresAt } =
      req.body;
    if (!code || !discountType || !discountValue || !expiresAt) {
      return res.status(400).json({
        message: 'Code, discountType, discountValue, and expiresAt are required.',
      });
    }

    const { rows } = await query(
      `INSERT INTO coupons (code, description, discount_type, discount_value, max_discount, min_order_value, expires_at, is_active)
       VALUES ($1,$2,$3,$4,$5,$6,$7,TRUE) RETURNING *`,
      [
        code.toUpperCase().trim(),
        description || '',
        discountType,
        Number(discountValue),
        maxDiscount ? Number(maxDiscount) : null,
        Number(minOrderValue || 0),
        new Date(expiresAt),
      ]
    );
    res.status(201).json({ coupon: mapCoupon(rows[0]) });
  } catch (error) {
    next(error);
  }
};

export const adminToggleCoupon = async (req, res, next) => {
  try {
    const { rows } = await query(
      'UPDATE coupons SET is_active = NOT is_active WHERE id = $1 RETURNING *',
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ message: 'Coupon not found.' });
    res.json({ coupon: mapCoupon(rows[0]) });
  } catch (error) {
    next(error);
  }
};

export const adminDeleteCoupon = async (req, res, next) => {
  try {
    await query('DELETE FROM coupons WHERE id = $1', [req.params.id]);
    res.json({ message: 'Coupon deleted.' });
  } catch (error) {
    next(error);
  }
};
