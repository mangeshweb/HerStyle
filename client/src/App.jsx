
import {
  useState,
  useEffect,
  createContext,
  useContext,
  useCallback
} from 'react';

import {
  Routes,
  Route,
  Link,
  useParams,
  useNavigate,
  useSearchParams
} from 'react-router-dom';

const Ctx = createContext();
const useA = () => useContext(Ctx);

const rs = p => '₹' + (p / 100).toLocaleString('en-IN');

const rd = (k, d) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? d;
  } catch {
    return d;
  }
};

const Err = ({ e }) =>
  e ? <p className="err" role="alert">{e}</p> : null;

const CATS = {
  Handbags: ['Tote bags', 'Sling bags', 'Clutches', 'Wallets'],
  Jewellery: ['Earrings', 'Necklaces', 'Bracelets', 'Rings'],
  Accessories: ['Watches', 'Sunglasses', 'Belts', 'Scarves']
};

// IMAGE PATH
const imagePath = filename =>
  encodeURI(`${import.meta.env.BASE_URL}images/${filename}`);

// IMAGE MAPPING
function Art({ p }) {
  const category = p.category || '';
  const sub = (
    p.sub ||
    p.subcategory ||
    p.name ||
    ''
  ).toLowerCase();

  let filename = '';

  if (category === 'Handbags') {
    if (sub.includes('sling')) {
      filename = 'sling bag.jpg';
    } else if (sub.includes('clutch')) {
      filename = 'clutches bag.jpg';
    } else if (sub.includes('tote') || sub.includes('work')) {
      filename = 'tote bag.jpg';
    } else if (sub.includes('wallet')) {
      filename = 'The Winter Bag edit.jpg';
    } else {
      filename = 'The Winter Bag edit.jpg';
    }
  } else if (category === 'Jewellery') {
    if (sub.includes('earring')) {
      filename = 'Gold Diamond Teardrop Earrings.png';
    } else if (sub.includes('necklace')) {
      filename = 'Diamond Teardrop Necklace on Velvet.png';
    } else if (sub.includes('bracelet')) {
      filename = 'Diamond Flower Gold Bracelet on Satin.png';
    } else if (sub.includes('ring')) {
      filename = 'Elegant Rings on Satin and Marble.png';
    } else {
      filename = 'Elegant Gold Floral Jewelry Set.png';
    }
  } else if (category === 'Accessories') {
    if (sub.includes('watch')) {
      filename = 'Rose Gold Floral Crystal Watch.png';
    } else if (sub.includes('sunglass')) {
      filename = 'Glamorous Burgundy Sunglasses on Marble.png';
    } else if (sub.includes('belt')) {
      filename = 'Blush Pink Belt with Floral Gold Buckle.png';
    } else if (sub.includes('scarf')) {
      filename = 'Luxurious Floral Silk Scarf Spiral.png';
    } else {
      filename = 'Blush Pink Fashion Still Life.png';
    }
  }

  if (!filename) {
    filename = 'Blush Pink Fashion Still Life.png';
  }

  return (
    <img
      src={imagePath(filename)}
      className="art"
      alt={p.name || p.sub || category || 'HerStyle fashion product'}
      loading="lazy"
      onError={e => {
        e.currentTarget.onerror = null;
        e.currentTarget.src = imagePath('Blush Pink Fashion Still Life.png');
      }}
    />
  );
}

// MAIN APP
export default function App() {
  const [auth, setAuth] = useState(rd('hs', null));
  const [wish, setWish] = useState(rd('hsw', []));
  const [cartN, setCartN] = useState(0);

  const api = useCallback(async (path, o = {}) => {
    const r = await fetch('/api/v1' + path, {
      method: o.method,
      headers: {
        'Content-Type': 'application/json',
        ...(auth && { Authorization: 'Bearer ' + auth.token })
      },
      body: o.body && JSON.stringify(o.body)
    });

    const j = await r.json();

    if (!r.ok) {
      if (r.status === 401) setAuth(null);
      throw new Error(j.error || 'Something went wrong');
    }

    return j;
  }, [auth]);

  const refreshCart = useCallback(() =>
    auth?.user.role === 'customer'
      ? api('/cart')
          .then(r => setCartN(r.data.reduce((t, i) => t + i.qty, 0)))
          .catch(() => {})
      : setCartN(0),
    [api, auth]
  );

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  useEffect(() => {
    auth
      ? localStorage.setItem('hs', JSON.stringify(auth))
      : localStorage.removeItem('hs');
  }, [auth]);

  useEffect(() => {
    localStorage.setItem('hsw', JSON.stringify(wish));
  }, [wish]);

  const toggleWish = id =>
    setWish(w =>
      w.includes(id)
        ? w.filter(x => x !== id)
        : [...w, id]
    );

  return (
    <Ctx.Provider value={{ api, auth, setAuth, wish, toggleWish, refreshCart }}>
      <div className="bar">
        Winter edit: up to 60% off · Free delivery over ₹999 · Code HERSTYLE10 for 10% off
      </div>

      <Header cartN={cartN} />

      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/shop" element={<Shop />} />
          <Route path="/product/:id" element={<Product />} />
          <Route path="/login" element={<Login />} />
          <Route path="/cart" element={<Cart onDone={refreshCart} />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/seller" element={<Seller />} />
          <Route path="/admin" element={<Admin />} />
        </Routes>
      </main>

      <Footer />
    </Ctx.Provider>
  );
}

// HEADER
function Header({ cartN }) {
  const { auth, setAuth, wish } = useA();
  const nav = useNavigate();
  const u = auth?.user;

  return (
    <header>
      <div className="top">
        <form
          className="search"
          role="search"
          onSubmit={e => {
            e.preventDefault();
            nav('/shop?q=' + encodeURIComponent(e.target.q.value));
          }}
        >
          <input
            name="q"
            placeholder="Search bags, earrings, sunglasses…"
            aria-label="Search"
          />
        </form>

        <Link to="/" className="logo">HerStyle</Link>

        <div className="icons">
          {u?.role === 'seller' && <Link to="/seller">Seller</Link>}
          {u?.role === 'admin' && <Link to="/admin">Admin</Link>}
          {u?.role === 'customer' && <Link to="/orders">Orders</Link>}

          {u
            ? <button onClick={() => setAuth(null)}>Sign out</button>
            : <Link to="/login">Sign in</Link>}

          <Link to="/shop?wish=1">
            Wishlist<span className="cnt">{wish.length}</span>
          </Link>

          <Link to="/cart">
            Bag<span className="cnt">{cartN}</span>
          </Link>
        </div>
      </div>

      <nav className="menu" aria-label="Main">
        <Link to="/shop?sort=new">New in</Link>
        <Link to="/shop?category=Handbags">Handbags</Link>
        <Link to="/shop?category=Jewellery">Jewellery</Link>
        <Link to="/shop?category=Accessories">Accessories</Link>
        <Link to="/shop?sort=rating">Best sellers</Link>
        <Link to="/shop?max=2000">Under ₹2,000</Link>
      </nav>
    </header>
  );
}

// PRODUCT CARD
function Card({ p }) {
  const { wish, toggleWish } = useA();
  const d = Math.round(100 - p.price * 100 / p.mrp);

  return (
    <Link to={'/product/' + p.id} className="card">
      <div className="im">
        <Art p={p} />

        <span className={'badge' + (d >= 30 ? ' sale' : '')}>
          {d >= 30 ? 'Sale' : 'New'}
        </span>

        <button
          className="heart"
          aria-label="Wishlist"
          aria-pressed={wish.includes(p.id)}
          onClick={e => {
            e.preventDefault();
            toggleWish(p.id);
          }}
        >
          {wish.includes(p.id) ? '♥' : '♡'}
        </button>
      </div>

      <h3>{p.name}</h3>

      <div className="price">
        <b>{rs(p.price)}</b>
        {' '}
        <s>{rs(p.mrp)}</s>
        <span className="off">{d}% off</span>
      </div>

      <div className="muted">
        {p.seller} · ★ {p.rating.toFixed(1)}
      </div>
    </Link>
  );
}

// HOMEPAGE PRODUCT ROW
function Row({ title, qs }) {
  const { api } = useA();
  const [l, setL] = useState([]);

  useEffect(() => {
    api('/products?limit=8&' + qs)
      .then(r => setL(r.data))
      .catch(() => {});
  }, [qs, api]);

  return (
    <section className="sec">
      <h2>{title}</h2>
      <div className="grid">
        {l.map(p => <Card key={p.id} p={p} />)}
      </div>
    </section>
  );
}

// HOMEPAGE
function Home() {
  const sample = (cat, sub) => ({
    id: sub,
    sub,
    category: cat
  });

  const tiles = Object.entries(CATS).flatMap(
    ([c, s]) => s.map(x => [c, x])
  );

  return (
    <>
      <div className="hero">
        <div
          className="ban a"
          style={{
            backgroundImage: `linear-gradient(0deg, #292322bb, #29232222), url("${imagePath('The Winter Bag edit.jpg')}")`
          }}
        >
          <h1>The winter bag edit</h1>
          <p>Totes, slings and clutches from independent Indian makers.</p>
          <Link className="btn light" to="/shop?category=Handbags">
            Shop handbags
          </Link>
        </div>

        <div
          className="ban b"
          style={{
            backgroundImage: `linear-gradient(0deg, #292322bb, #29232222), url("${imagePath('Blush Pink Fashion Still Life.png')}")`
          }}
        >
          <h2>Gold-tone jewellery under ₹2,000</h2>
          <Link className="btn light" to="/shop?category=Jewellery&max=2000">
            Shop jewellery
          </Link>
        </div>
      </div>

      <div className="wrap">
        <section className="sec">
          <h2>Shop by category</h2>

          <div className="tiles">
            {tiles.map(([c, s]) => (
              <Link
                key={s}
                className="tile"
                to={`/shop?category=${c}&sub=${encodeURIComponent(s)}`}
              >
                <div className="circ">
                  <Art p={sample(c, s)} />
                </div>
                {s}
              </Link>
            ))}
          </div>
        </section>

        <Row title="New in" qs="sort=new" />

        <section className="sec">
          <h2>Gifts she will love</h2>

          <div className="gifts">
            {[
              ['Birthday gifts', '#B76E79', '/shop?max=2000'],
              ['Work-day totes', '#292322', '/shop?category=Handbags'],
              ['Everyday gold', '#C6A15B', '/shop?category=Jewellery'],
              ['Sun and style', '#8D8582', '/shop?sub=Sunglasses']
            ].map(([t, c, h]) => (
              <Link
                key={t}
                to={h}
                className="gift"
                style={{ background: c }}
              >
                {t}
              </Link>
            ))}
          </div>
        </section>

        <Row title="Best sellers" qs="sort=rating" />
      </div>

      <div className="trust">
        {[
          ['15-day returns', 'Easy refunds on every order'],
          ['Verified sellers', 'Every seller is KYC checked'],
          ['Secure payments', 'UPI, cards and net banking via Razorpay'],
          ['Insured delivery', 'Tracked shipping across India']
        ].map(([a, b]) => (
          <div key={a}>
            <b>{a}</b>
            <span>{b}</span>
          </div>
        ))}
      </div>

      <div className="wrap">
        <section className="sec">
          <h2>#HerStyle on Instagram</h2>

          <div className="insta">
            {tiles.slice(0, 6).map(([c, s]) => (
              <Art key={s} p={sample(c, s)} />
            ))}
          </div>
        </section>
      </div>

      <div className="news">
        <h2>Join the HerStyle crew</h2>
        <p>First access to launches and 10% off your first order.</p>

        <form onSubmit={e => {
          e.preventDefault();
          e.target.reset();
        }}>
          <input
            type="email"
            required
            placeholder="Your email"
            aria-label="Email"
          />
          <button className="btn">Subscribe</button>
        </form>
      </div>
    </>
  );
}

// SHOP PAGE
function Shop() {
  const { api, wish } = useA();
  const [sp, setSp] = useSearchParams();
  const [res, setRes] = useState({ data: [], meta: { total: 0 } });
  const [e, setE] = useState('');
  const [busy, setBusy] = useState(true);

  const q = Object.fromEntries(sp);

  const set = (k, v) => {
    const n = { ...q, [k]: v };
    if (!v) delete n[k];
    if (k === 'category') delete n.sub;
    setSp(n);
  };

  useEffect(() => {
    setBusy(true);

    const { wish: _w, ...rest } = q;

    api('/products?limit=48&' + new URLSearchParams(rest))
      .then(r => {
        setRes(r);
        setE('');
      })
      .catch(x => setE(x.message))
      .finally(() => setBusy(false));
  }, [sp, api]);

  const list = q.wish
    ? res.data.filter(p => wish.includes(p.id))
    : res.data;

  return (
    <div className="wrap shop">
      <aside className="side">
        <div>
          <h3>Category</h3>

          <a
            href="#"
            className={!q.category ? 'on' : ''}
            onClick={e => {
              e.preventDefault();
              set('category', '');
            }}
          >
            All
          </a>

          {Object.keys(CATS).map(c => (
            <div key={c}>
              <a
                href="#"
                className={q.category === c && !q.sub ? 'on' : ''}
                onClick={e => {
                  e.preventDefault();
                  set('category', c);
                }}
              >
                {c}
              </a>

              {q.category === c && CATS[c].map(s => (
                <a
                  key={s}
                  href="#"
                  style={{ paddingLeft: '1rem' }}
                  className={q.sub === s ? 'on' : ''}
                  onClick={e => {
                    e.preventDefault();
                    set('sub', s);
                  }}
                >
                  {s}
                </a>
              ))}
            </div>
          ))}
        </div>

        <div>
          <h3>Price</h3>

          <select
            aria-label="Max price"
            value={q.max || ''}
            onChange={e => set('max', e.target.value)}
          >
            <option value="">Any price</option>
            <option value="1000">Under ₹1,000</option>
            <option value="2000">Under ₹2,000</option>
            <option value="3500">Under ₹3,500</option>
          </select>
        </div>

        <div>
          <h3>Sort by</h3>

          <select
            aria-label="Sort"
            value={q.sort || 'new'}
            onChange={e => set('sort', e.target.value)}
          >
            <option value="new">Newest</option>
            <option value="low">Price: low to high</option>
            <option value="high">Price: high to low</option>
            <option value="rating">Top rated</option>
          </select>
        </div>
      </aside>

      <section>
        <h2>
          {q.q
            ? `Results for “${q.q}”`
            : q.wish
              ? 'Your wishlist'
              : q.sub || q.category || 'All products'}
        </h2>

        <p className="muted">
          {busy ? 'Loading…' : `${list.length} products`}
        </p>

        <Err e={e} />

        {!busy && !list.length && !e && (
          <p>No products match. Try removing a filter.</p>
        )}

        <div className="grid" style={{ marginTop: '1rem' }}>
          {list.map(p => <Card key={p.id} p={p} />)}
        </div>
      </section>
    </div>
  );
}

// PRODUCT DETAILS
function Product() {
  const { id } = useParams();
  const { api, auth, refreshCart, wish, toggleWish } = useA();
  const nav = useNavigate();
  const [p, setP] = useState();
  const [m, setM] = useState('');

  useEffect(() => {
    api('/products/' + id)
      .then(r => setP(r.data))
      .catch(x => setM(x.message));
  }, [id, api]);

  const add = async go => {
    if (!auth) return nav('/login');

    try {
      await api('/cart/items', {
        method: 'POST',
        body: { productId: id }
      });

      refreshCart();
      go ? nav('/cart') : setM('Added to your bag');
    } catch (x) {
      setM(x.message);
    }
  };

  if (!p) {
    return (
      <div className="wrap">
        <p className={m ? 'err' : ''}>{m || 'Loading…'}</p>
      </div>
    );
  }

  const d = Math.round(100 - p.price * 100 / p.mrp);

  return (
    <div className="wrap pdp">
      <div className="im product-image">
        <Art p={p} />
      </div>

      <div className="product-info">
        <h1>{p.name}</h1>

        <div className="price">
          <b>{rs(p.price)}</b>
          {' '}
          <s>{rs(p.mrp)}</s>
          <span className="off">{d}% off</span>
        </div>

        <p className="muted">
          Inclusive of all taxes. Material: {p.material}.
          Sold by {p.seller}.
          {' '}
          {p.stock > 0 ? `${p.stock} in stock` : 'Out of stock'}.
        </p>

        <div className="product-actions">
          <button
            className="btn"
            disabled={p.stock < 1}
            onClick={() => add(false)}
          >
            Add to bag
          </button>

          <button
            className="btn alt"
            disabled={p.stock < 1}
            onClick={() => add(true)}
          >
            Buy now
          </button>

          <button
            className="btn alt"
            onClick={() => toggleWish(p.id)}
          >
            {wish.includes(p.id) ? '♥ Saved' : '♡ Save'}
          </button>
        </div>

        <p
          role="status"
          className={m.startsWith('Added') ? 'ok' : 'err'}
        >
          {m}
        </p>
      </div>
    </div>
  );
}

// LOGIN
function Login() {
  const { api, setAuth } = useA();
  const nav = useNavigate();

  const [f, setF] = useState({
    name: '',
    email: '',
    password: '',
    role: 'customer'
  });

  const [reg, setReg] = useState(false);
  const [e, setE] = useState('');

  const s = k => ev =>
    setF({ ...f, [k]: ev.target.value });

  const go = async () => {
    try {
      const r = await api(
        reg ? '/auth/register' : '/auth/login',
        { method: 'POST', body: f }
      );

      setAuth(r.data);
      nav('/');
    } catch (x) {
      setE(x.message);
    }
  };

  return (
    <div className="wrap">
      <div className="panel" style={{ maxWidth: 440, margin: 'auto' }}>
        <h2>{reg ? 'Create your account' : 'Sign in'}</h2>

        {reg && (
          <input
            placeholder="Name"
            value={f.name}
            onChange={s('name')}
          />
        )}

        <input
          placeholder="Email"
          type="email"
          value={f.email}
          onChange={s('email')}
        />

        <input
          placeholder="Password (8+ characters)"
          type="password"
          value={f.password}
          onChange={s('password')}
        />

        {reg && (
          <select value={f.role} onChange={s('role')}>
            <option value="customer">I want to shop</option>
            <option value="seller">I want to sell</option>
          </select>
        )}

        <Err e={e} />

        <button className="btn" onClick={go}>
          {reg ? 'Create account' : 'Sign in'}
        </button>

        <button className="btn alt" onClick={() => setReg(!reg)}>
          {reg ? 'I have an account' : 'Create an account'}
        </button>

        <p className="muted">
          Demo: meera@herstyle.in / meera123 ·
          seller@herstyle.in / seller123 ·
          admin@herstyle.in / admin123
        </p>
      </div>
    </div>
  );
}

// RAZORPAY
const loadRzp = () => new Promise((ok, no) => {
  if (window.Razorpay) return ok();

  const s = document.createElement('script');
  s.src = 'https://checkout.razorpay.com/v1/checkout.js';
  s.onload = ok;
  s.onerror = () =>
    no(new Error('Could not load Razorpay. Check your connection.'));

  document.body.appendChild(s);
});

// CART
function Cart({ onDone }) {
  const { api, auth } = useA();
  const nav = useNavigate();

  const [items, setItems] = useState([]);
  const [coupon, setCoupon] = useState('');
  const [t, setT] = useState({
    sub: 0,
    disc: 0,
    ship: 0,
    total: 0
  });

  const [e, setE] = useState('');
  const [busy, setBusy] = useState(false);

  const [ad, setAd] = useState({
    name: auth?.user.name || '',
    phone: '',
    line: '',
    city: '',
    pin: ''
  });

  const s = k => ev =>
    setAd({ ...ad, [k]: ev.target.value });

  const load = useCallback(() => {
    api('/cart')
      .then(r => setItems(r.data))
      .catch(x => setE(x.message));

    api('/cart/summary?coupon=' + encodeURIComponent(coupon))
      .then(r => setT(r.data))
      .catch(() => {});
  }, [api, coupon]);

  useEffect(() => {
    if (auth) load();
  }, [load, auth]);

  if (!auth) {
    return (
      <div className="wrap">
        <p>
          Please <Link to="/login" style={{ color: 'var(--rose)' }}>sign in</Link>
          {' '}to see your bag.
        </p>
      </div>
    );
  }

  const rm = async id => {
    await api('/cart/items/' + id, { method: 'DELETE' });
    load();
    onDone();
  };

  const valid =
    ad.name &&
    /^\d{10}$/.test(ad.phone) &&
    ad.line &&
    ad.city &&
    /^\d{6}$/.test(ad.pin);

  const pay = async () => {
    setE('');
    setBusy(true);

    try {
      const r = (
        await api('/payments/create', {
          method: 'POST',
          body: { coupon, address: ad }
        })
      ).data;

      const done = async body => {
        await api('/payments/verify', {
          method: 'POST',
          body
        });

        onDone();
        nav('/orders');
      };

      if (r.demo) {
        return await done({
          razorpay_order_id: r.orderId,
          demo: true
        });
      }

      await loadRzp();

      new window.Razorpay({
        key: r.keyId,
        amount: r.amount,
        currency: 'INR',
        name: 'HerStyle',
        description: 'Order payment',
        order_id: r.orderId,
        prefill: {
          name: ad.name,
          contact: ad.phone,
          email: auth.user.email
        },
        theme: { color: '#B76E79' },
        handler: res =>
          done(res).catch(x => setE(x.message)),
        modal: {
          ondismiss: () => setBusy(false)
        }
      }).open();
    } catch (x) {
      setE(x.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="wrap two">
      <div>
        <h2>Your bag</h2>

        {!items.length && (
          <p>
            Your bag is empty.
            {' '}
            <Link to="/shop" style={{ color: 'var(--rose)' }}>
              Keep shopping
            </Link>
          </p>
        )}

        {items.map(i => (
          <div className="row" key={i.productId}>
            <span>{i.product.name} × {i.qty}</span>

            <span>
              {rs(i.product.price * i.qty)}
              {' '}
              <button
                className="btn alt"
                style={{ padding: '.2rem .8rem' }}
                onClick={() => rm(i.productId)}
              >
                Remove
              </button>
            </span>
          </div>
        ))}

        {!!items.length && (
          <div className="panel" style={{ marginTop: '1.5rem' }}>
            <h3>Delivery address</h3>

            <input
              placeholder="Full name"
              value={ad.name}
              onChange={s('name')}
            />

            <div className="f2">
              <input
                placeholder="Mobile (10 digits)"
                inputMode="numeric"
                value={ad.phone}
                onChange={s('phone')}
              />

              <input
                placeholder="Pincode"
                inputMode="numeric"
                value={ad.pin}
                onChange={s('pin')}
              />
            </div>

            <input
              placeholder="House, street, area"
              value={ad.line}
              onChange={s('line')}
            />

            <input
              placeholder="City"
              value={ad.city}
              onChange={s('city')}
            />
          </div>
        )}
      </div>

      {!!items.length && (
        <div className="panel" style={{ height: 'fit-content' }}>
          <h3>Order summary</h3>

          <div className="row">
            <span>Subtotal</span><span>{rs(t.sub)}</span>
          </div>

          <div className="row">
            <span>Discount</span><span>−{rs(t.disc)}</span>
          </div>

          <div className="row">
            <span>Delivery</span>
            <span>{t.ship ? rs(t.ship) : 'Free'}</span>
          </div>

          <div className="row">
            <b>Total</b><b>{rs(t.total)}</b>
          </div>

          <input
            placeholder="Coupon code (try HERSTYLE10)"
            value={coupon}
            onChange={ev => setCoupon(ev.target.value)}
          />

          <Err e={e} />

          <button
            className="btn"
            disabled={!valid || busy}
            onClick={pay}
          >
            {busy ? 'Please wait…' : `Pay ${rs(t.total)}`}
          </button>

          {!valid && (
            <p className="muted">Fill in the address to pay.</p>
          )}

          <p className="muted">
            Secure payment by Razorpay: UPI, cards, net banking.
          </p>
        </div>
      )}
    </div>
  );
}

// ORDERS
function Orders() {
  const { api } = useA();
  const [o, setO] = useState();

  useEffect(() => {
    api('/orders')
      .then(r => setO(r.data))
      .catch(() => setO([]));
  }, [api]);

  return (
    <div className="wrap">
      <h2>Your orders</h2>

      {o && !o.length && <p>No orders yet.</p>}

      {o?.map(x => (
        <div className="panel" key={x.id} style={{ margin: '1rem 0' }}>
          <b>{rs(x.total)} · {x.payment.status}</b>

          <span className="muted">
            {new Date(x.createdAt).toLocaleString()}
            {' '}· {x.sellerOrders.length} seller shipment(s)
            {' '}· paid via {x.payment.provider}
          </span>

          {x.sellerOrders.flatMap(s => s.items).map(i => (
            <span key={i.productId}>{i.name} × {i.qty}</span>
          ))}
        </div>
      ))}
    </div>
  );
}

// SELLER
function Seller() {
  const { api } = useA();

  const [list, setList] = useState([]);
  const [f, setF] = useState({
    name: '',
    category: 'Handbags',
    price: '',
    mrp: '',
    stock: ''
  });

  const [e, setE] = useState('');

  const refresh = useCallback(() =>
    api('/seller/products')
      .then(r => setList(r.data))
      .catch(x => setE(x.message)),
    [api]
  );

  useEffect(() => {
    refresh();
  }, [refresh]);

  const s = k => ev =>
    setF({ ...f, [k]: ev.target.value });

  const add = async () => {
    try {
      await api('/seller/products', {
        method: 'POST',
        body: f
      });

      setE('');

      setF({
        ...f,
        name: '',
        price: '',
        mrp: '',
        stock: ''
      });

      refresh();
    } catch (x) {
      setE(x.message);
    }
  };

  return (
    <div className="wrap two">
      <div className="panel">
        <h2>List a product</h2>

        <input
          placeholder="Product name"
          value={f.name}
          onChange={s('name')}
        />

        <select value={f.category} onChange={s('category')}>
          {Object.keys(CATS).map(c => (
            <option key={c}>{c}</option>
          ))}
        </select>

        <div className="f2">
          <input
            placeholder="Price (₹)"
            type="number"
            value={f.price}
            onChange={s('price')}
          />

          <input
            placeholder="MRP (₹)"
            type="number"
            value={f.mrp}
            onChange={s('mrp')}
          />
        </div>

        <input
          placeholder="Stock"
          type="number"
          value={f.stock}
          onChange={s('stock')}
        />

        <Err e={e} />

        <button className="btn" onClick={add}>
          Submit for approval
        </button>
      </div>

      <div>
        <h2>Your listings</h2>

        {!list.length && <p>No listings yet.</p>}

        {list.map(p => (
          <div className="row" key={p.id}>
            <span>{p.name}</span>
            <span>
              {rs(p.price)} · {p.stock} left · <b>{p.status}</b>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ADMIN
function Admin() {
  const { api } = useA();

  const [list, setList] = useState([]);
  const [e, setE] = useState('');

  const refresh = useCallback(() =>
    api('/admin/products?status=pending')
      .then(r => setList(r.data))
      .catch(x => setE(x.message)),
    [api]
  );

  useEffect(() => {
    refresh();
  }, [refresh]);

  const act = async (id, status) => {
    await api('/admin/products/' + id, {
      method: 'PATCH',
      body: { status }
    });

    refresh();
  };

  return (
    <div className="wrap">
      <h2>Pending product approvals</h2>

      <Err e={e} />

      {!list.length && <p>Nothing waiting for review.</p>}

      {list.map(p => (
        <div className="row" key={p.id}>
          <span>{p.name} · {p.seller} · {rs(p.price)}</span>

          <span>
            <button className="btn" onClick={() => act(p.id, 'approved')}>
              Approve
            </button>

            {' '}

            <button className="btn alt" onClick={() => act(p.id, 'rejected')}>
              Reject
            </button>
          </span>
        </div>
      ))}
    </div>
  );
}

// FOOTER
function Footer() {
  return (
    <footer>
      <div className="cols">
        <div>
          <h3>HerStyle</h3>
          <p>Bags, jewellery and accessories from independent Indian sellers.</p>
        </div>

        <div>
          <h3>Shop</h3>
          <Link to="/shop?category=Handbags">Handbags</Link>
          <Link to="/shop?category=Jewellery">Jewellery</Link>
          <Link to="/shop?category=Accessories">Accessories</Link>
        </div>

        <div>
          <h3>Help</h3>
          <Link to="/orders">Track order</Link>
          <a href="#">Returns</a>
          <a href="#">Shipping</a>
        </div>

        <div>
          <h3>Sell</h3>
          <Link to="/login">Become a seller</Link>
        </div>
      </div>

      <p style={{
        textAlign: 'center',
        fontSize: '.8rem',
        marginTop: '2rem'
      }}>
        © 2026 HerStyle
      </p>
    </footer>
  );
}
