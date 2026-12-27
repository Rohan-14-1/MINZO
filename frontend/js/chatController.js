import { query } from './db.js';

export const handleSupportChat = async (req, res, next) => {
  try {
    const message = String(req.body?.message || '').trim();
    if (!message) {
      return res.status(400).json({ message: 'Please enter a message.' });
    }

    const lower = message.toLowerCase();

    if (lower.includes('order') || lower.includes('track') || lower.includes('where is my')) {
      if (!req.user) {
        return res.json({
          reply:
            'To check your real-time order status, please log in to your MINZO account and visit "My Orders" or use the Order Tracker with your Order Number and email address.',
          suggestions: ['Track Order', 'Shipping Policy', 'Return Policy'],
        });
      }

      const { rows: recentOrders } = await query(
        'SELECT order_number, order_status, total_amount FROM orders WHERE user_id = $1 ORDER BY created_at DESC LIMIT 3',
        [req.user.id]
      );

      if (recentOrders.length === 0) {
        return res.json({
          reply:
            "You haven't placed any orders on your account yet. Explore our Trending Finds to start shopping!",
          suggestions: ['Show Trending Products', 'Shipping Policy'],
        });
      }

      const summary = recentOrders
        .map((o) => `• ${o.order_number}: ${o.order_status} (₹${Number(o.total_amount)})`)
        .join('\n');

      return res.json({
        reply: `Here are your most recent orders:\n${summary}\n\nVisit My Account → My Orders for full tracking details.`,
        suggestions: ['Return Policy', 'Recommend Gifts'],
      });
    }

    if (lower.includes('shipping') || lower.includes('delivery') || lower.includes('pincode')) {
      return res.json({
        reply:
          'We offer FREE shipping on all orders ₹499 and above (₹49 flat fee below ₹499). Standard delivery across India takes 3–7 business days depending on your PIN code. You can check exact delivery estimates on any product page!',
        suggestions: ['Return Policy', 'Payment Options', 'Show Trending Products'],
      });
    }

    if (lower.includes('return') || lower.includes('refund') || lower.includes('exchange')) {
      return res.json({
        reply:
          'MINZO offers a 7-day easy return window for damaged, defective, or incorrect items in unused condition with original packaging. Refunds are processed within 5–7 business days after pickup verification.',
        suggestions: ['Shipping Policy', 'Contact Support'],
      });
    }

    if (lower.includes('payment') || lower.includes('upi') || lower.includes('cod') || lower.includes('cash')) {
      return res.json({
        reply:
          'We support UPI, Credit/Debit Cards, Net Banking (via Razorpay), and Cash on Delivery (COD) on eligible orders.',
        suggestions: ['Shipping Policy', 'Show Best Sellers'],
      });
    }

    const keywords = lower
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(
        (w) =>
          w.length > 2 &&
          !['find', 'show', 'want', 'need', 'best', 'under', 'for', 'the', 'recommend', 'products'].includes(w)
      );

    let products = [];
    if (keywords.length > 0) {
      const pattern = keywords.join('|');
      const { rows } = await query(
        `SELECT id, name, slug, selling_price, mrp, discount_percentage, images
         FROM products
         WHERE is_available = TRUE AND stock > 0
           AND (name ~* $1 OR category ~* $1 OR array_to_string(tags, ' ') ~* $1)
         ORDER BY rating DESC LIMIT 3`,
        [pattern]
      );
      products = rows;
    }

    if (products.length === 0) {
      const { rows } = await query(
        `SELECT id, name, slug, selling_price, mrp, discount_percentage, images
         FROM products
         WHERE is_available = TRUE AND stock > 0 AND is_trending = TRUE
         ORDER BY sold_count DESC LIMIT 3`
      );
      products = rows;
    }

    return res.json({
      reply:
        keywords.length > 0
          ? 'Here are some top MINZO picks matching your interest:'
          : "Hi! I'm MinzoBot, your shopping assistant. Here are some of our trending favourites right now, or ask me about shipping, returns, or product recommendations!",
      products: products.map((p) => ({
        _id: p.id,
        name: p.name,
        slug: p.slug,
        sellingPrice: Number(p.selling_price),
        mrp: Number(p.mrp),
        discountPercentage: Number(p.discount_percentage),
        images: p.images || [],
      })),
      suggestions: ['Shipping Policy', 'Return Policy', 'Track My Order'],
    });
  } catch (error) {
    next(error);
  }
};
