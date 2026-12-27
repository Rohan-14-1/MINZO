import { query } from './db.js';
import { mapCategory, mapProduct } from './mappers.js';

export const getCategories = async (req, res, next) => {
  try {
    const { rows } = await query(
      'SELECT * FROM categories WHERE is_active = TRUE ORDER BY display_order ASC, name ASC'
    );
    res.json({ categories: rows.map(mapCategory) });
  } catch (error) {
    next(error);
  }
};

export const getProducts = async (req, res, next) => {
  try {
    const {
      search,
      category,
      minPrice,
      maxPrice,
      minRating,
      minDiscount,
      trending,
      bestSeller,
      todaysDeal,
      inStock,
      sort = 'popularity',
      page = 1,
      limit = 12,
    } = req.query;

    const conditions = [];
    const params = [];
    const addParam = (val) => {
      params.push(val);
      return `$${params.length}`;
    };

    if (search && search.trim()) {
      const p = addParam(`%${search.trim()}%`);
      conditions.push(
        `(name ILIKE ${p} OR category ILIKE ${p} OR short_description ILIKE ${p} OR array_to_string(tags, ' ') ILIKE ${p})`
      );
    }

    if (category && category !== 'all') {
      conditions.push(`category_slug = ${addParam(category.toLowerCase())}`);
    }

    if (minPrice) conditions.push(`selling_price >= ${addParam(Number(minPrice))}`);
    if (maxPrice) conditions.push(`selling_price <= ${addParam(Number(maxPrice))}`);
    if (minRating) conditions.push(`rating >= ${addParam(Number(minRating))}`);
    if (minDiscount) conditions.push(`discount_percentage >= ${addParam(Number(minDiscount))}`);
    if (trending === 'true') conditions.push('is_trending = TRUE');
    if (bestSeller === 'true') conditions.push('is_best_seller = TRUE');
    if (todaysDeal === 'true') conditions.push('is_todays_deal = TRUE');
    if (inStock === 'true') conditions.push('stock > 0 AND is_available = TRUE');

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const sortMap = {
      popularity: 'sold_count DESC, rating DESC',
      price_asc: 'selling_price ASC',
      price_desc: 'selling_price DESC',
      newest: 'created_at DESC',
      discount: 'discount_percentage DESC',
    };
    const orderBy = sortMap[sort] || sortMap.popularity;

    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(50, Math.max(1, Number(limit)));
    const offset = (pageNum - 1) * limitNum;

    const countRes = await query(`SELECT COUNT(*)::int AS total FROM products ${whereClause}`, params);
    const total = countRes.rows[0].total;

    const listParams = [...params, limitNum, offset];
    const { rows } = await query(
      `SELECT * FROM products ${whereClause} ORDER BY ${orderBy} LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
      listParams
    );

    res.json({
      products: rows.map((r) => mapProduct(r)),
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getSearchSuggestions = async (req, res, next) => {
  try {
    const q = (req.query.q || '').trim();
    if (!q) return res.json({ suggestions: [] });

    const { rows } = await query(
      `SELECT id, name, slug, category, selling_price, images
       FROM products
       WHERE name ILIKE $1 OR category ILIKE $1 OR array_to_string(tags, ' ') ILIKE $1
       LIMIT 6`,
      [`%${q}%`]
    );

    res.json({
      suggestions: rows.map((r) => ({
        _id: r.id,
        name: r.name,
        slug: r.slug,
        category: r.category,
        sellingPrice: Number(r.selling_price),
        images: r.images || [],
      })),
    });
  } catch (error) {
    next(error);
  }
};

export const getProductBySlug = async (req, res, next) => {
  try {
    const { rows } = await query('SELECT * FROM products WHERE slug = $1', [req.params.slug]);
    const prod = rows[0];
    if (!prod) {
      return res.status(404).json({ message: 'Product not found.' });
    }

    const [revRes, simRes, fbtRes] = await Promise.all([
      query('SELECT * FROM product_reviews WHERE product_id = $1 ORDER BY created_at DESC', [prod.id]),
      query(
        'SELECT * FROM products WHERE category_slug = $1 AND id <> $2 ORDER BY rating DESC LIMIT 4',
        [prod.category_slug, prod.id]
      ),
      query(
        'SELECT * FROM products WHERE id <> $1 AND is_available = TRUE AND stock > 0 ORDER BY sold_count DESC LIMIT 3',
        [prod.id]
      ),
    ]);

    res.json({
      product: mapProduct(prod, revRes.rows),
      similarProducts: simRes.rows.map((r) => mapProduct(r)),
      frequentlyBoughtTogether: fbtRes.rows.map((r) => mapProduct(r)),
    });
  } catch (error) {
    next(error);
  }
};

export const addProductReview = async (req, res, next) => {
  try {
    const { rating, comment } = req.body;
    if (!rating || rating < 1 || rating > 5 || !comment?.trim()) {
      return res.status(400).json({ message: 'Rating (1-5) and review comment are required.' });
    }

    const prodCheck = await query('SELECT id FROM products WHERE id = $1', [req.params.id]);
    if (!prodCheck.rows[0]) {
      return res.status(404).json({ message: 'Product not found.' });
    }

    await query(
      `INSERT INTO product_reviews (product_id, user_id, user_name, rating, comment)
       VALUES ($1, $2, $3, $4, $5)`,
      [req.params.id, req.user.id, req.user.name, Number(rating), comment.trim()]
    );

    const stats = await query(
      'SELECT COUNT(*)::int AS cnt, ROUND(AVG(rating), 1) AS avg_rating FROM product_reviews WHERE product_id = $1',
      [req.params.id]
    );

    const { rows: updatedRows } = await query(
      'UPDATE products SET num_reviews = $1, rating = $2 WHERE id = $3 RETURNING *',
      [stats.rows[0].cnt, stats.rows[0].avg_rating || 4.5, req.params.id]
    );

    const revRes = await query(
      'SELECT * FROM product_reviews WHERE product_id = $1 ORDER BY created_at DESC',
      [req.params.id]
    );

    res.status(201).json({
      product: mapProduct(updatedRows[0], revRes.rows),
      message: 'Thank you for your review!',
    });
  } catch (error) {
    next(error);
  }
};

export const checkDeliveryPincode = async (req, res) => {
  const pin = String(req.params.pincode || '').trim();
  if (!/^[1-8][0-9]{5}$/.test(pin)) {
    return res.status(400).json({
      serviceable: false,
      message: 'Please enter a valid 6-digit Indian PIN code.',
    });
  }

  const firstDigit = Number(pin[0]);
  const estimatedDays = firstDigit <= 4 ? '3-5 business days' : '4-7 business days';

  res.json({
    serviceable: true,
    pincode: pin,
    estimatedDelivery: estimatedDays,
    codAvailable: process.env.ENABLE_COD !== 'false',
    message: `Delivery available to ${pin} in ${estimatedDays}.`,
  });
};
