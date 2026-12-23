
import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';

import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

import {
  randomUUID as uid,
  createHmac,
  timingSafeEqual
} from 'crypto';

const app = express();


app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        ...helmet.contentSecurityPolicy.getDefaultDirectives(),

        "script-src": [
          "'self'",
          "https://checkout.razorpay.com"
        ],

        "frame-src": [
          "'self'",
          "https://checkout.razorpay.com",
          "https://api.razorpay.com"
        ],

        "connect-src": [
          "'self'",
          "https://api.razorpay.com",
          "https://checkout.razorpay.com",
          "https://lumberjack.razorpay.com"
        ]
      }
    }
  }),
  cors()
);

const safeEq = (a, b) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

// Project directories
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUB = path.join(ROOT, 'client', 'public');
const DIST = path.join(ROOT, 'client', 'dist');

// Serve public images and assets
app.use(express.static(PUB));

// Razorpay webhook must receive raw body before express.json()
app.post(
  '/api/v1/webhooks/razorpay',
  express.raw({ type: 'application/json' }),
  (q, r) => {
    const WH = process.env.RAZORPAY_WEBHOOK_SECRET;

    if (!WH) {
      return r.status(503).json({
        success: false,
        error: 'Webhook not configured'
      });
    }

    if (
      !safeEq(
        createHmac('sha256', WH).update(q.body).digest('hex'),
        q.headers['x-razorpay-signature'] || ''
      )
    ) {
      return r.status(400).json({
        success: false,
        error: 'Bad signature'
      });
    }

    const ev = JSON.parse(q.body);
    const pay = ev.payload?.payment?.entity;

    if (
      ev.event === 'payment.captured' &&
      intents[pay?.order_id] &&
      pay.amount === intents[pay.order_id].total
    ) {
      try {
        finalize(intents[pay.order_id], pay.id);
      } catch (e) {
        console.error('finalize failed', e.message);
      }
    }

    r.json({ received: true });
  }
);

app.use(express.json());

const SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';

// Image discovery
const EXT = /\.(jpe?g|png|webp|avif|gif)$/i;
const SKIP = /logo|favicon|icon|sprite/;
const HERO = /hero|banner|winter bag edit|gold tone jewellery/i;

const KEYS = {
  'Tote bags': /tote/,
  'Sling bags': /sling|crossbody/,
  'Clutches': /clutch/,
  'Wallets': /wallet|purse/,
  'Earrings': /ear|jhumk|stud/,
  'Necklaces': /neck|pendant|chain/,
  'Bracelets': /bracelet|bangle|kada/,
  'Rings': /(^|[^a-z])rings?([^a-z]|$)/,
  'Watches': /watch/,
  'Sunglasses': /sun|glass|shade/,
  'Belts': /belt/,
  'Scarves': /scarf|scarve|stole|dupatta/
};

const CATKEYS = {
  Handbags: /bag|handbag/,
  Jewellery: /jewel/,
  Accessories: /accessor/
};

const walk = (d, base = '') => {
  let o = [];

  try {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const rel = base + '/' + e.name;

      if (e.isDirectory()) {
        o = o.concat(walk(path.join(d, e.name), rel));
      } else if (EXT.test(e.name)) {
        o.push(rel);
      }
    }
  } catch {
    // Directory may not exist.
  }

  return o.sort();
};

let imgCache = [];
let imgTs = 0;

const images = () => {
  if (Date.now() - imgTs > 3000) {
    imgTs = Date.now();

    imgCache = walk(PUB).map(rel => ({
      url: rel
        .split('/')
        .map((x, i) => i ? encodeURIComponent(x) : x)
        .join('/'),
      key: rel.toLowerCase()
    }));
  }

  return imgCache;
};

const catalogImgs = () =>
  images().filter(i => !SKIP.test(i.key) && !HERO.test(i.key));

const heroImgs = () =>
  images()
    .filter(i => HERO.test(i.key) && !SKIP.test(i.key))
    .map(i => i.url);

function imgFor(cat, sub, k = 0) {
  const all = catalogImgs();

  let pool = all.filter(i => KEYS[sub]?.test(i.key));

  if (!pool.length) {
    pool = all.filter(i => CATKEYS[cat]?.test(i.key));
  }

  if (!pool.length) {
    pool = all;
  }

  return pool.length ? pool[k % pool.length].url : null;
}

const withImg = p =>
  p && {
    ...p,
    image: imgFor(p.category, p.sub, p.imgIdx || 0)
  };

// In-memory database.
// Replace with persistent database before production commerce.
const db = {
  users: [],
  products: [],
  carts: {},
  orders: []
};

const CATS = {
  Handbags: ['Tote bags', 'Sling bags', 'Clutches', 'Wallets'],
  Jewellery: ['Earrings', 'Necklaces', 'Bracelets', 'Rings'],
  Accessories: ['Watches', 'Sunglasses', 'Belts', 'Scarves']
};

// Demo accounts
const mk = (name, email, role, pw) => {
  const u = {
    id: uid(),
    name,
    email,
    role,
    hash: bcrypt.hashSync(pw, 10)
  };

  db.users.push(u);
  return u;
};

mk('Admin', 'admin@herstyle.in', 'admin', 'admin123');
const s = mk('Aarya Atelier', 'seller@herstyle.in', 'seller', 'seller123');
mk('Meera', 'meera@herstyle.in', 'customer', 'meera123');

// Seed products
const colors = ['#B76E79', '#C6A15B', '#E8CFCB', '#8D8582'];
let n = 0;

for (let k = 0; k < 2; k++) {
  for (const [c, subs] of Object.entries(CATS)) {
    for (const sub of subs) {
      const mrp = (1500 + (n * 317) % 4000) * 100;

      db.products.push({
        id: uid(),
        name: `${sub.replace(/s$/, '')} · Maison ${n + 1}`,
        category: c,
        sub,
        sellerId: s.id,
        seller: s.name,
        mrp,
        price: Math.round(mrp * (0.7 + (n % 4) * 0.05) / 100) * 100,
        stock: 5 + n % 7,
        rating: 3.8 + (n % 12) / 10,
        color: colors[n % 4],
        imgIdx: k,
        material: ['Vegan leather', 'Brass', 'Gold plated', 'Silk'][n % 4],
        status: 'approved',
        createdAt: Date.now() - n * 1e6
      });

      n++;
    }
  }
}

const ok = (res, data, meta) =>
  res.json({ success: true, data, meta });

const err = (res, code, error) =>
  res.status(code).json({ success: false, error });

const auth = roles => (req, res, next) => {
  try {
    const u = jwt.verify(
      (req.headers.authorization || '').slice(7),
      SECRET
    );

    if (roles && !roles.includes(u.role)) {
      return err(res, 403, 'Forbidden');
    }

    req.user = u;
    next();
  } catch {
    err(res, 401, 'Sign in required');
  }
};

const pub = u => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role
});

const sign = u => ({
  token: jwt.sign(
    { id: u.id, role: u.role },
    SECRET,
    { expiresIn: '15m' }
  ),
  user: pub(u)
});

const V = '/api/v1';

// Health
app.get(V + '/health', (q, r) =>
  ok(r, { status: 'up' })
);

// Authentication
app.post(V + '/auth/register', (q, r) => {
  const { name, email, password, role = 'customer' } = q.body;

  if (
    !name ||
    !/\S+@\S+/.test(email || '') ||
    (password || '').length < 8
  ) {
    return err(r, 400, 'Name, valid email and 8+ character password required');
  }

  if (db.users.some(u => u.email === email)) {
    return err(r, 409, 'Email already registered');
  }

  ok(
    r,
    sign(mk(name, email, role === 'seller' ? 'seller' : 'customer', password))
  );
});

app.post(V + '/auth/login', (q, r) => {
  const u = db.users.find(u => u.email === q.body.email);

  if (!u || !bcrypt.compareSync(q.body.password || '', u.hash)) {
    return err(r, 401, 'Wrong email or password');
  }

  ok(r, sign(u));
});

// Media
app.get(V + '/media', (q, r) => {
  const tiles = {};

  for (const [c, subs] of Object.entries(CATS)) {
    for (const x of subs) {
      tiles[x] = imgFor(c, x, 0);
    }
  }

  ok(r, {
    banners: heroImgs(),
    tiles,
    gallery: catalogImgs().slice(0, 6).map(i => i.url)
  });
});

// Categories
app.get(V + '/categories', (q, r) =>
  ok(r, CATS)
);

// Products
app.get(V + '/products', (q, r) => {
  const {
    q: search = '',
    category,
    sub,
    min = 0,
    max = 1e9,
    sort = 'new',
    page = 1,
    limit = 12
  } = q.query;

  let l = db.products.filter(p =>
    p.status === 'approved' &&
    p.stock >= 0 &&
    (!category || p.category === category) &&
    (!sub || p.sub === sub) &&
    p.price >= +min * 100 &&
    p.price <= +max * 100 &&
    (p.name + p.sub + p.material)
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const by = {
    low: (a, b) => a.price - b.price,
    high: (a, b) => b.price - a.price,
    rating: (a, b) => b.rating - a.rating,
    new: (a, b) => b.createdAt - a.createdAt
  };

  l.sort(by[sort] || by.new);

  ok(
    r,
    l.slice((page - 1) * limit, page * limit).map(withImg),
    { page: +page, limit: +limit, total: l.length }
  );
});

app.get(V + '/products/:id', (q, r) => {
  const p = db.products.find(
    p => p.id === q.params.id && p.status === 'approved'
  );

  p ? ok(r, withImg(p)) : err(r, 404, 'Product not found');
});

// Cart
const cart = u =>
  db.carts[u] || (db.carts[u] = []);

const view = u =>
  cart(u).map(i => ({
    ...i,
    product: withImg(db.products.find(p => p.id === i.productId))
  }));

app.get(V + '/cart', auth(), (q, r) =>
  ok(r, view(q.user.id))
);

app.post(V + '/cart/items', auth(), (q, r) => {
  const p = db.products.find(p => p.id === q.body.productId);

  if (!p) {
    return err(r, 404, 'Product not found');
  }

  const c = cart(q.user.id);
  const i = c.find(i => i.productId === p.id);
  const qty = (i?.qty || 0) + (+q.body.qty || 1);

  if (qty > p.stock) {
    return err(r, 409, `Only ${p.stock} left`);
  }

  i ? i.qty = qty : c.push({ productId: p.id, qty });

  ok(r, view(q.user.id));
});

app.delete(V + '/cart/items/:pid', auth(), (q, r) => {
  db.carts[q.user.id] = cart(q.user.id)
    .filter(i => i.productId !== q.params.pid);

  ok(r, view(q.user.id));
});

// Payments
const KEY = process.env.RAZORPAY_KEY_ID;
const KSEC = process.env.RAZORPAY_KEY_SECRET;
const LIVE = !!(KEY && KSEC);

const intents = {};

function quote(uid_, coupon) {
  const items = view(uid_);
  const sub = items.reduce(
    (t, i) => t + i.product.price * i.qty,
    0
  );

  const disc =
    (coupon || '').toUpperCase() === 'HERSTYLE10'
      ? Math.round(sub * 0.1)
      : 0;

  const ship = sub - disc >= 99900 || !sub ? 0 : 9900;

  return {
    items,
    sub,
    disc,
    ship,
    total: sub - disc + ship
  };
}

// Finalize orders
function finalize(it, paymentId) {
  if (it.orderId) {
    return db.orders.find(o => o.id === it.orderId);
  }

  const t = quote(it.userId, it.coupon);

  if (!t.items.length) {
    throw new Error('Cart is empty');
  }

  if (t.total !== it.total) {
    throw new Error('Cart changed after payment started. Contact support for a refund.');
  }

  for (const i of t.items) {
    if (i.qty > i.product.stock) {
      throw new Error(`${i.product.name}: only ${i.product.stock} left`);
    }
  }

  const by = {};

  t.items.forEach(i => {
    i.product.stock -= i.qty;

    (by[i.product.sellerId] || []).push({
      productId: i.productId,
      name: i.product.name,
      unitPrice: i.product.price,
      qty: i.qty
    });
  });

  const sellerOrders = Object.entries(by).map(([sellerId, its]) => {
    const gross = its.reduce(
      (x, i) => x + i.unitPrice * i.qty,
      0
    );

    return {
      id: uid(),
      sellerId,
      items: its,
      gross,
      commission: Math.round(gross * 0.1),
      status: 'pending'
    };
  });

  const o = {
    id: uid(),
    userId: it.userId,
    subtotal: t.sub,
    discount: t.disc,
    shipping: t.ship,
    total: t.total,
    address: it.address,
    payment: {
      provider: LIVE ? 'razorpay' : 'demo',
      id: paymentId,
      status: 'paid'
    },
    sellerOrders,
    createdAt: Date.now()
  };

  db.orders.push(o);
  db.carts[it.userId] = [];
  it.orderId = o.id;

  return o;
}

app.get(V + '/cart/summary', auth(), (q, r) => {
  const { items, ...t } = quote(q.user.id, q.query.coupon);
  ok(r, t);
});

app.post(V + '/payments/create', auth(['customer']), async (q, r) => {
  try {
    const a = q.body.address || {};

    if (
      !a.name ||
      !/^\d{10}$/.test(a.phone || '') ||
      !a.line ||
      !a.city ||
      !/^\d{6}$/.test(a.pin || '')
    ) {
      return err(r, 400, 'Valid delivery address required');
    }

    const t = quote(q.user.id, q.body.coupon);

    if (!t.items.length) {
      return err(r, 400, 'Cart is empty');
    }

    const bad = t.items.find(i => i.qty > i.product.stock);

    if (bad) {
      return err(r, 409, `${bad.product.name}: only ${bad.product.stock} left`);
    }

    let orderId = 'demo_' + uid();

    if (LIVE) {
      const x = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Basic ' +
            Buffer.from(KEY + ':' + KSEC).toString('base64')
        },
        body: JSON.stringify({
          amount: t.total,
          currency: 'INR',
          receipt: uid().slice(0, 30)
        })
      });

      const j = await x.json();

      if (!x.ok) {
        return err(r, 502, j.error?.description || 'Payment provider error');
      }

      orderId = j.id;
    }

    intents[orderId] = {
      userId: q.user.id,
      coupon: q.body.coupon,
      total: t.total,
      address: {
        name: a.name,
        phone: a.phone,
        line: a.line,
        city: a.city,
        pin: a.pin
      }
    };

    ok(r, {
      orderId,
      amount: t.total,
      keyId: KEY || null,
      demo: !LIVE
    });

  } catch (e) {
    console.error('Payment creation failed:', e.message);
    err(r, 500, 'Could not start payment');
  }
});

// Verify Razorpay payment
app.post(V + '/payments/verify', auth(['customer']), (q, r) => {
  const {
    razorpay_order_id: oid,
    razorpay_payment_id: pid,
    razorpay_signature: sig,
    demo
  } = q.body;

  const it = intents[oid];

  if (!it || it.userId !== q.user.id) {
    return err(r, 404, 'Unknown payment');
  }

  if (LIVE) {
    if (
      !safeEq(
        createHmac('sha256', KSEC)
          .update(oid + '|' + pid)
          .digest('hex'),
        sig || ''
      )
    ) {
      return err(r, 400, 'Payment signature invalid');
    }
  } else if (!demo) {
    return err(r, 400, 'Demo payments only');
  }

  try {
    ok(r, finalize(it, pid || 'demo'));
  } catch (e) {
    err(r, 409, e.message);
  }
});

// Orders
app.get(V + '/orders', auth(), (q, r) =>
  ok(r, db.orders.filter(o => o.userId === q.user.id))
);

// Seller
app.get(V + '/seller/products', auth(['seller']), (q, r) =>
  ok(
    r,
    db.products
      .filter(p => p.sellerId === q.user.id)
      .map(withImg)
  )
);

app.post(V + '/seller/products', auth(['seller']), (q, r) => {
  const {
    name,
    category,
    sub,
    mrp,
    price,
    stock,
    material,
    color
  } = q.body;

  if (
    !name ||
    !CATS[category] ||
    !(+price > 0) ||
    !(+mrp >= +price)
  ) {
    return err(r, 400, 'Name, category, price and MRP (≥ price) required');
  }

  const u = db.users.find(u => u.id === q.user.id);

  const p = {
    id: uid(),
    name,
    category,
    sub: sub || CATS[category][0],
    sellerId: u.id,
    seller: u.name,
    mrp: Math.round(mrp * 100),
    price: Math.round(price * 100),
    stock: +stock || 0,
    rating: 0,
    imgIdx: db.products.length,
    color: color || '#E8CFCB',
    material: material || 'Mixed',
    status: 'pending',
    createdAt: Date.now()
  };

  db.products.push(p);
  ok(r, p);
});

// Admin
app.get(V + '/admin/products', auth(['admin']), (q, r) =>
  ok(
    r,
    db.products
      .filter(p => !q.query.status || p.status === q.query.status)
      .map(withImg)
  )
);

app.patch(V + '/admin/products/:id', auth(['admin']), (q, r) => {
  const p = db.products.find(p => p.id === q.params.id);

  if (!p || !['approved', 'rejected'].includes(q.body.status)) {
    return err(r, 400, 'Invalid request');
  }

  p.status = q.body.status;
  ok(r, p);
});

// Unknown API routes
app.use('/api', (req, res) => {
  res.status(404).json({
    success: false,
    error: 'API endpoint not found'
  });
});

// Check production frontend build
const INDEX_FILE = path.join(DIST, 'index.html');

if (!fs.existsSync(INDEX_FILE)) {
  console.error('Frontend build not found:', INDEX_FILE);
  console.error('Run npm run build before starting the server.');
  process.exit(1);
}

// Serve React/Vite production build
app.use(express.static(DIST));

// React Router fallback
app.get('*', (req, res) => {
  res.sendFile(INDEX_FILE);
});

// Hostinger provides PORT automatically
const PORT = process.env.PORT || 4000;

app.listen(PORT, '0.0.0.0', () => {
  console.log(`HerStyle running on port ${PORT}`);
});
