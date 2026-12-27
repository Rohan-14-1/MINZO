import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { connectDB, pool, query } from './db.js';
import { slugify } from './slugify.js';

const categoriesData = [
  {
    name: 'Home & Decor',
    description: 'Warm lamps, ceramic accents, and cosy room aesthetics.',
    image: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=600&q=80',
    displayOrder: 1,
  },
  {
    name: 'Cute Accessories',
    description: 'Charming keychains, organizers, and everyday cute finds.',
    image: 'https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=600&q=80',
    displayOrder: 2,
  },
  {
    name: 'Soft Toys & Teddy',
    description: 'Huggable plushies and adorable companions for every age.',
    image: 'https://images.unsplash.com/photo-1558877385-81a1c7e67d72?auto=format&fit=crop&w=600&q=80',
    displayOrder: 3,
  },
  {
    name: 'Fashion & Lifestyle',
    description: 'Minimalist totes, lifestyle essentials, and daily style.',
    image: 'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=600&q=80',
    displayOrder: 4,
  },
  {
    name: 'Beauty & Personal Care',
    description: 'Self-care tools, vanity organizers, and skincare essentials.',
    image: 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=600&q=80',
    displayOrder: 5,
  },
  {
    name: 'Gadgets & Accessories',
    description: 'Pastel tech cases, desk lighting, and smart accessories.',
    image: 'https://images.unsplash.com/photo-1586953208448-b95a79798f07?auto=format&fit=crop&w=600&q=80',
    displayOrder: 6,
  },
  {
    name: 'Stationery',
    description: 'Pastel pens, aesthetic notebooks, and desk organizers.',
    image: 'https://images.unsplash.com/photo-1513542789411-b6a5d4f31634?auto=format&fit=crop&w=600&q=80',
    displayOrder: 7,
  },
  {
    name: 'Gifts & Collectibles',
    description: 'Thoughtful keepsakes, frames, and curated gift ideas.',
    image: 'https://images.unsplash.com/photo-1513885535751-8b9238bd345a?auto=format&fit=crop&w=600&q=80',
    displayOrder: 8,
  },
];

const productsData = [
  {
    name: 'Aesthetic Mushroom Night Lamp',
    shortDescription: 'Warm touch-dimmable mushroom table lamp for cosy bedside vibes.',
    description:
      'Bring a soft, warm glow to your bedroom or study desk with the MINZO Aesthetic Mushroom Night Lamp. Crafted with a smooth matte finish, 3-level touch dimming, and USB-C rechargeable battery for up to 12 hours of ambient lighting.',
    category: 'Home & Decor',
    sellingPrice: 699,
    mrp: 1299,
    stock: 42,
    isDemo: true,
    isTrending: true,
    isBestSeller: true,
    isTodaysDeal: false,
    rating: 4.8,
    soldCount: 340,
    images: [
      { url: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=800&q=80', alt: 'Aesthetic Mushroom Night Lamp' },
      { url: 'https://images.unsplash.com/photo-1513506003901-1e6a229e2d15?auto=format&fit=crop&w=800&q=80', alt: 'Mushroom Lamp Warm Glow' },
    ],
    specifications: [
      { key: 'Material', value: 'Matte ABS + Polycarbonate' },
      { key: 'Power', value: 'USB-C Rechargeable (1800mAh)' },
      { key: 'Lighting Modes', value: '3 Warm Brightness Levels' },
      { key: 'Dimensions', value: '21 cm x 14 cm' },
    ],
    tags: ['lamp', 'mushroom', 'night light', 'decor', 'aesthetic'],
    reviews: [
      { userName: 'Ananya S.', rating: 5, comment: 'Looks so aesthetic on my nightstand! The warm glow is super calming.' },
      { userName: 'Rohan M.', rating: 5, comment: 'Great build quality for the price. Battery lasts really well.' },
    ],
  },
  {
    name: 'Cute Teddy Bear Plush',
    shortDescription: 'Ultra-soft 35cm huggable cream teddy bear with satin ribbon.',
    description:
      'Made with cloud-soft plush fabric and hypoallergenic PP cotton filling, our Cute Teddy Bear Plush is the perfect cuddle buddy and thoughtful gift for birthdays, anniversaries, or room decor.',
    category: 'Soft Toys & Teddy',
    sellingPrice: 449,
    mrp: 799,
    stock: 55,
    isDemo: true,
    isTrending: true,
    isBestSeller: true,
    isTodaysDeal: false,
    rating: 4.9,
    soldCount: 410,
    images: [
      { url: 'https://images.unsplash.com/photo-1558877385-81a1c7e67d72?auto=format&fit=crop&w=800&q=80', alt: 'Cute Teddy Bear Plush' },
      { url: 'https://images.unsplash.com/photo-1562040506-a9b32cb51b94?auto=format&fit=crop&w=800&q=80', alt: 'Teddy Bear Close Up' },
    ],
    specifications: [
      { key: 'Height', value: '35 cm' },
      { key: 'Material', value: 'Ultra-Soft Velboa Plush' },
      { key: 'Filling', value: 'Hypoallergenic PP Cotton' },
      { key: 'Care', value: 'Hand wash / Gentle cycle' },
    ],
    tags: ['teddy', 'plush', 'soft toy', 'gift', 'cute'],
    reviews: [
      { userName: 'Priya K.', rating: 5, comment: 'Super soft and adorable! Gifted it to my sister and she loved it.' },
      { userName: 'Meera V.', rating: 5, comment: 'Exactly as pictured, very fluffy.' },
    ],
  },
  {
    name: 'Mini Jewellery Organizer',
    shortDescription: 'Travel-friendly faux leather jewellery box with mirror & ring slots.',
    description:
      'Keep your rings, earrings, necklaces, and bracelets tangle-free wherever you go. Features soft velvet lining, removable dividers, and a sturdy zipper closure in a compact handbag-friendly size.',
    category: 'Cute Accessories',
    sellingPrice: 349,
    mrp: 699,
    stock: 60,
    isDemo: true,
    isTrending: false,
    isBestSeller: true,
    isTodaysDeal: true,
    rating: 4.7,
    soldCount: 290,
    images: [
      { url: 'https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=800&q=80', alt: 'Mini Jewellery Organizer' },
    ],
    specifications: [
      { key: 'Material', value: 'PU Leather + Velvet Interior' },
      { key: 'Size', value: '10 cm x 10 cm x 5 cm' },
    ],
    tags: ['jewellery', 'organizer', 'travel', 'accessories'],
    reviews: [{ userName: 'Kavya R.', rating: 5, comment: 'Fits all my daily earrings and rings easily in my tote.' }],
  },
  {
    name: 'Sunset Projection Lamp',
    shortDescription: '180-degree rotatable golden hour ambient projector lamp.',
    description:
      'Transform any plain wall into a warm golden-hour sunset backdrop. Ideal for aesthetic photography, reels, cosy evenings, and ambient bedroom lighting.',
    category: 'Home & Decor',
    sellingPrice: 499,
    mrp: 999,
    stock: 38,
    isDemo: true,
    isTrending: true,
    isBestSeller: false,
    isTodaysDeal: true,
    rating: 4.6,
    soldCount: 275,
    images: [{ url: 'https://images.unsplash.com/photo-1540932239986-30128078f3c5?auto=format&fit=crop&w=800&q=80', alt: 'Sunset Projection Lamp' }],
    specifications: [
      { key: 'Rotation', value: '180° Adjustable Head' },
      { key: 'Power', value: 'USB Powered (1.5m Cable)' },
    ],
    tags: ['sunset lamp', 'projection', 'lighting', 'decor'],
    reviews: [{ userName: 'Aarav T.', rating: 5, comment: 'Instant golden hour vibes in my room!' }],
  },
  {
    name: 'Cute Desk Accessories Set',
    shortDescription: '4-piece pastel desk caddy, pen holder, sticky note tray & clips.',
    description:
      'Upgrade your study or work-from-home desk with this coordinated pastel desk organizer set. Keeps pens, clips, and notes neatly arranged with a clean minimal aesthetic.',
    category: 'Stationery',
    sellingPrice: 399,
    mrp: 699,
    stock: 48,
    isDemo: true,
    isTrending: true,
    isBestSeller: false,
    isTodaysDeal: false,
    rating: 4.7,
    soldCount: 195,
    images: [{ url: 'https://images.unsplash.com/photo-1513542789411-b6a5d4f31634?auto=format&fit=crop&w=800&q=80', alt: 'Cute Desk Accessories Set' }],
    specifications: [
      { key: 'Pieces', value: '4 Coordinated Pieces' },
      { key: 'Material', value: 'Eco-friendly Matte PP' },
    ],
    tags: ['desk', 'stationery', 'organizer', 'study'],
    reviews: [{ userName: 'Neha P.', rating: 5, comment: 'My study table looks so tidy and cute now.' }],
  },
  {
    name: 'Pastel Silicone Phone Cover',
    shortDescription: 'Velvet-lined shockproof pastel phone case with camera lip protection.',
    description:
      'Silky-smooth liquid silicone exterior with a soft microfiber lining inside to protect your phone from scratches and everyday drops.',
    category: 'Gadgets & Accessories',
    sellingPrice: 249,
    mrp: 599,
    stock: 90,
    isDemo: true,
    isTrending: false,
    isBestSeller: false,
    isTodaysDeal: true,
    rating: 4.5,
    soldCount: 320,
    images: [{ url: 'https://images.unsplash.com/photo-1586953208448-b95a79798f07?auto=format&fit=crop&w=800&q=80', alt: 'Pastel Phone Cover' }],
    specifications: [{ key: 'Material', value: 'Liquid Silicone + Microfiber' }],
    tags: ['phone cover', 'pastel', 'case', 'gadgets'],
    reviews: [{ userName: 'Ishita D.', rating: 4, comment: 'Great grip and lovely pastel shade.' }],
  },
  {
    name: 'Plush Bunny Keychain',
    shortDescription: 'Fluffy mini bunny bag charm with gold-tone clasp.',
    description:
      'Add a playful touch to your backpack, tote bag, or keys with our ultra-fluffy Plush Bunny Keychain featuring a durable gold-tone keyring.',
    category: 'Cute Accessories',
    sellingPrice: 179,
    mrp: 349,
    stock: 80,
    isDemo: true,
    isTrending: true,
    isBestSeller: false,
    isTodaysDeal: false,
    rating: 4.8,
    soldCount: 260,
    images: [{ url: 'https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?auto=format&fit=crop&w=800&q=80', alt: 'Plush Bunny Keychain' }],
    specifications: [{ key: 'Size', value: '12 cm' }],
    tags: ['keychain', 'plush', 'bag charm', 'cute'],
    reviews: [{ userName: 'Sanya G.', rating: 5, comment: 'So cute on my college backpack!' }],
  },
  {
    name: 'Decorative Fairy LED Lights',
    shortDescription: '10-meter warm white copper wire fairy string lights with 8 modes.',
    description:
      'Create a magical backdrop over beds, mirrors, bookshelves, or balconies. Flexible copper wire with 100 warm white micro-LEDs.',
    category: 'Home & Decor',
    sellingPrice: 229,
    mrp: 499,
    stock: 110,
    isDemo: true,
    isTrending: false,
    isBestSeller: true,
    isTodaysDeal: false,
    rating: 4.7,
    soldCount: 520,
    images: [{ url: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=800&q=80', alt: 'Decorative Fairy LED Lights' }],
    specifications: [{ key: 'Length', value: '10 Meters (100 LEDs)' }],
    tags: ['led', 'fairy lights', 'decor', 'bedroom'],
    reviews: [{ userName: 'Diya N.', rating: 5, comment: 'Bright warm glow and super easy to drape.' }],
  },
  {
    name: 'Cute Pastel Stationery Set',
    shortDescription: '6 gel pens, pastel highlighters, washi tape & grid notebook.',
    description:
      'Everything you need for journaling, note-taking, and creative planning. Smooth 0.5mm black gel ink pens paired with soft-tone highlighters.',
    category: 'Stationery',
    sellingPrice: 329,
    mrp: 599,
    stock: 70,
    isDemo: true,
    isTrending: false,
    isBestSeller: true,
    isTodaysDeal: true,
    rating: 4.9,
    soldCount: 380,
    images: [{ url: 'https://images.unsplash.com/photo-1456735190827-d1262f71b8a3?auto=format&fit=crop&w=800&q=80', alt: 'Cute Pastel Stationery Set' }],
    specifications: [{ key: 'Paper GSM', value: '100 GSM Cream Paper' }],
    tags: ['stationery', 'pens', 'notebook', 'journaling'],
    reviews: [{ userName: 'Tanvi B.', rating: 5, comment: 'No ink bleed on the notebook pages! Love it.' }],
  },
  {
    name: 'Mini Storage Organizer',
    shortDescription: 'Stackable foldable desktop storage crate for cosmetics & stationery.',
    description:
      'Declutter your vanity, desk, or wardrobe shelves with these stackable mini storage crates. Collapses flat when not in use.',
    category: 'Home & Decor',
    sellingPrice: 279,
    mrp: 499,
    stock: 65,
    isDemo: true,
    isTrending: true,
    isBestSeller: false,
    isTodaysDeal: false,
    rating: 4.6,
    soldCount: 215,
    images: [{ url: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=800&q=80', alt: 'Mini Storage Organizer' }],
    specifications: [{ key: 'Dimensions', value: '24 cm x 16 cm x 10 cm' }],
    tags: ['storage', 'organizer', 'crate', 'minimal'],
    reviews: [{ userName: 'Ritika A.', rating: 5, comment: 'Bought 3 of these for my skincare shelf.' }],
  },
  {
    name: 'Rose Quartz Gua Sha & Roller Set',
    shortDescription: 'Natural cooling facial massage tools in a cushioned gift box.',
    description:
      'Elevate your daily skincare ritual with our smooth Rose Quartz Gua Sha and dual-ended facial roller.',
    category: 'Beauty & Personal Care',
    sellingPrice: 449,
    mrp: 899,
    stock: 40,
    isDemo: true,
    isTrending: false,
    isBestSeller: false,
    isTodaysDeal: true,
    rating: 4.7,
    soldCount: 185,
    images: [{ url: 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=800&q=80', alt: 'Rose Quartz Gua Sha Set' }],
    specifications: [{ key: 'Material', value: 'Natural Rose Quartz' }],
    tags: ['beauty', 'skincare', 'gua sha', 'roller'],
    reviews: [{ userName: 'Shreya L.', rating: 5, comment: 'Feels so cooling straight out of the fridge!' }],
  },
  {
    name: 'Oversized Aesthetic Canvas Tote Bag',
    shortDescription: 'Heavyweight 12oz cotton canvas tote with inner zip pocket.',
    description:
      'Carry your laptop, books, and daily essentials effortlessly in durable 12oz natural cotton canvas.',
    category: 'Fashion & Lifestyle',
    sellingPrice: 399,
    mrp: 749,
    stock: 50,
    isDemo: true,
    isTrending: false,
    isBestSeller: true,
    isTodaysDeal: false,
    rating: 4.8,
    soldCount: 310,
    images: [{ url: 'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=800&q=80', alt: 'Aesthetic Canvas Tote Bag' }],
    specifications: [{ key: 'Capacity', value: 'Fits up to 15-inch Laptop' }],
    tags: ['tote bag', 'fashion', 'canvas', 'college'],
    reviews: [{ userName: 'Aditi C.', rating: 5, comment: 'Sturdy straps and fits my MacBook + charger easily.' }],
  },
  {
    name: 'Ceramic Cloud Mug & Saucer',
    shortDescription: 'Hand-glazed pastel ceramic coffee mug with puffy cloud saucer.',
    description:
      'Make every chai or iced latte moment Instagram-worthy with our Ceramic Cloud Mug & Saucer set.',
    category: 'Gifts & Collectibles',
    sellingPrice: 479,
    mrp: 849,
    stock: 30,
    isDemo: true,
    isTrending: true,
    isBestSeller: false,
    isTodaysDeal: false,
    rating: 4.9,
    soldCount: 230,
    images: [{ url: 'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=800&q=80', alt: 'Ceramic Cloud Mug' }],
    specifications: [{ key: 'Capacity', value: '300 ml' }],
    tags: ['mug', 'ceramic', 'gift', 'coffee'],
    reviews: [{ userName: 'Zoya H.', rating: 5, comment: 'Obsessed with the cloud saucer! Came well packed.' }],
  },
  {
    name: 'Magnetic Acrylic Polaroid Frame',
    shortDescription: 'Crystal-clear double-sided magnetic tabletop photo frame.',
    description:
      'Display your favourite Polaroids, Instax prints, or dried flowers in a sleek freestanding crystal-clear acrylic block.',
    category: 'Gifts & Collectibles',
    sellingPrice: 249,
    mrp: 449,
    stock: 75,
    isDemo: true,
    isTrending: false,
    isBestSeller: false,
    isTodaysDeal: true,
    rating: 4.6,
    soldCount: 165,
    images: [{ url: 'https://images.unsplash.com/photo-1513885535751-8b9238bd345a?auto=format&fit=crop&w=800&q=80', alt: 'Magnetic Acrylic Polaroid Frame' }],
    specifications: [{ key: 'Size', value: '4 x 6 inches (20mm thick)' }],
    tags: ['frame', 'gift', 'polaroid', 'collectibles'],
    reviews: [{ userName: 'Kabir S.', rating: 5, comment: 'Super clear and heavy feel, great gift.' }],
  },
];

const seed = async () => {
  try {
    await connectDB();

    for (const cat of categoriesData) {
      await query(
        `INSERT INTO categories (name, slug, description, image, display_order, is_active)
         VALUES ($1, $2, $3, $4, $5, TRUE)
         ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description, image = EXCLUDED.image, display_order = EXCLUDED.display_order`,
        [cat.name, slugify(cat.name), cat.description, cat.image, cat.displayOrder]
      );
    }
    console.log(`Seeded ${categoriesData.length} categories.`);

    // Products are added via the Admin Portal
    let createdCount = 0;
    for (const prod of []) {
      const slug = slugify(prod.name);
      const exists = await query('SELECT id FROM products WHERE slug = $1', [slug]);
      if (exists.rows.length === 0) {
        const disc = Math.round(((prod.mrp - prod.sellingPrice) / prod.mrp) * 100);
        const { rows } = await query(
          `INSERT INTO products
            (name, slug, sku, short_description, description, category, category_slug, selling_price, mrp, discount_percentage, images, stock, is_available, is_demo, is_trending, is_best_seller, is_todays_deal, rating, num_reviews, specifications, tags, sold_count)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,TRUE,$13,$14,$15,$16,$17,$18,$19,$20,$21)
           RETURNING id`,
          [
            prod.name,
            slug,
            `MNZ-${Math.floor(100000 + Math.random() * 900000)}`,
            prod.shortDescription,
            prod.description,
            prod.category,
            slugify(prod.category),
            prod.sellingPrice,
            prod.mrp,
            disc,
            JSON.stringify(prod.images),
            prod.stock,
            prod.isDemo,
            prod.isTrending,
            prod.isBestSeller,
            prod.isTodaysDeal,
            prod.rating,
            prod.reviews.length,
            JSON.stringify(prod.specifications),
            prod.tags,
            prod.soldCount,
          ]
        );
        const prodId = rows[0].id;
        for (const rev of prod.reviews) {
          await query(
            'INSERT INTO product_reviews (product_id, user_name, rating, comment) VALUES ($1,$2,$3,$4)',
            [prodId, rev.userName, rev.rating, rev.comment]
          );
        }
        createdCount++;
      }
    }
    console.log(`Seeded ${createdCount} new demo products (${productsData.length} total checked).`);

    const nextYear = new Date();
    nextYear.setFullYear(nextYear.getFullYear() + 1);
    const coupons = [
      {
        code: 'MINZO10',
        description: '10% off up to ₹200 on orders ₹399+',
        discountType: 'percentage',
        discountValue: 10,
        maxDiscount: 200,
        minOrderValue: 399,
      },
      {
        code: 'WELCOME100',
        description: 'Flat ₹100 off on orders ₹699+',
        discountType: 'flat',
        discountValue: 100,
        maxDiscount: null,
        minOrderValue: 699,
      },
    ];

    for (const c of coupons) {
      await query(
        `INSERT INTO coupons (code, description, discount_type, discount_value, max_discount, min_order_value, expires_at, is_active)
         VALUES ($1,$2,$3,$4,$5,$6,$7,TRUE)
         ON CONFLICT (code) DO NOTHING`,
        [c.code, c.description, c.discountType, c.discountValue, c.maxDiscount, c.minOrderValue, nextYear]
      );
    }
    console.log('Seeded promo coupons (MINZO10, WELCOME100).');

    const adminEmail = (process.env.ADMIN_EMAIL || 'admin@minzo.store').toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD || 'MinzoAdmin@2026';
    const existingAdmin = await query('SELECT id FROM users WHERE email = $1', [adminEmail]);
    if (existingAdmin.rows.length === 0) {
      const hash = await bcrypt.hash(adminPassword, 12);
      await query(
        `INSERT INTO users (name, email, phone, password_hash, role) VALUES ($1,$2,$3,$4,'admin')`,
        ['MINZO Admin', adminEmail, '9999999999', hash]
      );
      console.log(`Created Admin user: ${adminEmail}`);
    }

    const custEmail = 'customer@minzo.store';
    const existingCust = await query('SELECT id FROM users WHERE email = $1', [custEmail]);
    if (existingCust.rows.length === 0) {
      const hash = await bcrypt.hash('Customer@123', 12);
      const { rows } = await query(
        `INSERT INTO users (name, email, phone, password_hash, role) VALUES ($1,$2,$3,$4,'customer') RETURNING id`,
        ['Aarav Sharma', custEmail, '9876543210', hash]
      );
      await query(
        `INSERT INTO addresses (user_id, label, full_name, phone, house_number, street, city, state, pin_code, is_default)
         VALUES ($1,'Home','Aarav Sharma','9876543210','Flat 402, Coral Heights','Indiranagar 100 Feet Road','Bengaluru','Karnataka','560038',TRUE)`,
        [rows[0].id]
      );
      console.log(`Created Sample Customer: ${custEmail}`);
    }

    await pool.end();
    console.log('PostgreSQL seed completed successfully.');
    process.exit(0);
  } catch (error) {
    console.error('Seed error:', error);
    process.exit(1);
  }
};

seed();
