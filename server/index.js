import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import multer from 'multer';
import { db, DB_PATH, initSchema, hydrateListing } from './db.js';
import { seedDatabase } from './seed.js';
import { SRI_LANKA_LOCATIONS } from './locations.js';
import {
  hashPassword,
  verifyPassword,
  verifyToken,
  setSessionCookie,
  clearSessionCookie,
  getTokenFromRequest,
} from './auth.js';

initSchema();
seedDatabase();

const app = express();
const PORT = Number(process.env.PORT || 3000);
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
const PUBLIC_DIR = path.resolve(process.cwd(), 'public');
const DIST_DIR = path.resolve(process.cwd(), 'dist');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

app.use(express.json({ limit: '10mb' }));
app.use('/uploads', express.static(UPLOADS_DIR));
app.use('/assets', express.static(path.join(PUBLIC_DIR, 'assets')));
app.use('/Tripadvisor2u/assets', express.static(path.join(PUBLIC_DIR, 'assets')));
app.use('/seed-images', express.static(path.join(PUBLIC_DIR, 'seed-images')));
app.use('/Tripadvisor2u/seed-images', express.static(path.join(PUBLIC_DIR, 'seed-images')));
app.get(['/manifest.webmanifest', '/Tripadvisor2u/manifest.webmanifest'], (_req, res) => {
  res.type('application/manifest+json').sendFile(path.join(PUBLIC_DIR, 'manifest.webmanifest'));
});

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '.jpg').replace(/[^a-zA-Z0-9.]/g, '') || '.jpg';
    cb(null, `listing-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 6 },
});

function normalizeWebsiteUrl(raw) {
  const val = String(raw || '').trim();
  if (!val) return '';
  if (/^(javascript|data|vbscript):/i.test(val)) {
    throw new Error('Invalid website URL protocol.');
  }
  const withProto = /^https?:\/\//i.test(val) ? val : `https://${val}`;
  let parsed;
  try {
    parsed = new URL(withProto);
  } catch {
    throw new Error('Please enter a valid website URL (e.g., https://example.lk).');
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('Website URL must use http or https.');
  }
  return parsed.toString();
}

function attachUser(req, _res, next) {
  const token = getTokenFromRequest(req);
  if (token) {
    const decoded = verifyToken(token);
    if (decoded?.id) {
      const user = db
        .prepare("SELECT id, name, email, role, phone, whatsapp, status, created_at FROM users WHERE id = ? AND status = 'APPROVED'")
        .get(decoded.id);
      if (user) req.user = user;
    }
  }
  next();
}

function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required. Please log in.' });
  }
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Access denied. Required role: ${roles.join(' or ')}. Your role: ${req.user.role}.`,
      });
    }
    next();
  };
}

app.use(attachUser);

app.get('/api/health', (_req, res) => {
  const counts = {
    approvedListings: db.prepare("SELECT COUNT(*) as c FROM listings WHERE status = 'APPROVED'").get().c,
    pendingListings: db.prepare("SELECT COUNT(*) as c FROM listings WHERE status = 'PENDING'").get().c,
    enquiries: db.prepare('SELECT COUNT(*) as c FROM enquiries').get().c,
    bookings: db.prepare('SELECT COUNT(*) as c FROM bookings').get().c,
  };
  res.json({ ok: true, database: DB_PATH, counts });
});

app.get('/api/system/integrations', (_req, res) => {
  res.json({
    database: {
      status: 'connected',
      provider: 'SQLite (Node.js native node:sqlite)',
      path: DB_PATH,
      persistent: true,
    },
    authentication: {
      status: 'connected',
      provider: 'Local scrypt + HTTP-only HMAC signed session cookies',
      roles: ['customer', 'business_owner', 'admin'],
    },
    mediaStorage: {
      status: 'connected',
      provider: 'Local disk storage (/uploads)',
      externalCdnConfigured: Boolean(process.env.CLOUDINARY_URL || process.env.S3_BUCKET),
    },
    whatsapp: {
      deepLinkFlow: 'connected (opens https://wa.me/<number>?text=<prefilled> without auto-sending)',
      cloudApiStatus: process.env.WHATSAPP_CLOUD_API_TOKEN ? 'configured' : 'not_configured',
      requiredEnvVars: ['WHATSAPP_CLOUD_API_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID'],
      note: 'Interactive wa.me pre-filled WhatsApp launch works natively. Automated server-side WhatsApp Cloud API messaging requires Meta Business API credentials.',
    },
    maps: {
      interactiveEmbed: 'OpenStreetMap embedded iframe & coordinate markers active',
      googleMapsApiStatus: process.env.GOOGLE_MAPS_API_KEY ? 'configured' : 'not_configured',
      requiredEnvVars: ['GOOGLE_MAPS_API_KEY'],
    },
    payments: {
      onlineCheckoutStatus: process.env.PAYHERE_MERCHANT_ID || process.env.STRIPE_SECRET_KEY ? 'configured' : 'not_configured',
      requiredEnvVars: ['PAYHERE_MERCHANT_ID', 'PAYHERE_SECRET (or STRIPE_SECRET_KEY)'],
      note: 'Bookings save as reservation requests in SQLite. Live card checkout requires payment gateway merchant credentials.',
    },
  });
});

app.get('/api/locations', (_req, res) => {
  res.json(SRI_LANKA_LOCATIONS);
});

app.post('/api/auth/register', (req, res) => {
  const { name, email, password, role, phone, whatsapp } = req.body || {};
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Name, email, and password are required.' });
  }
  if (String(password).length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }
  const safeRole = role === 'business_owner' ? 'business_owner' : 'customer';
  const normalizedEmail = String(email).trim().toLowerCase();

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const info = db
    .prepare(
      "INSERT INTO users (name, email, password_hash, role, phone, whatsapp, status) VALUES (?, ?, ?, ?, ?, ?, 'PENDING')"
    )
    .run(
      String(name).trim(),
      normalizedEmail,
      hashPassword(password),
      safeRole,
      String(phone || '').trim(),
      String(whatsapp || phone || '').trim()
    );

  const user = db
    .prepare('SELECT id, name, email, role, phone, whatsapp, status, created_at FROM users WHERE id = ?')
    .get(info.lastInsertRowid);

  res.status(201).json({
    pendingApproval: true,
    message:
      'Registration submitted! Mandatory approval by Admin (Nilanpriya Dissanayaka) is required before you can log in.',
    user,
  });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }
  const normalizedInput = String(email).trim().toLowerCase();
  const lookupEmail =
    normalizedInput === 'admin' || normalizedInput === 'admin@trip2u.lk'
      ? 'nilan1616@gmail.com'
      : normalizedInput;
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(lookupEmail);
  if (!row || !verifyPassword(password, row.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  if (row.status === 'PENDING') {
    return res.status(403).json({
      error:
        'Your registration is awaiting mandatory approval by Admin (Nilanpriya Dissanayaka). You cannot sign in until approved.',
    });
  }
  if (row.status === 'REJECTED') {
    return res.status(403).json({
      error: `Your registration was declined by Admin (Nilanpriya Dissanayaka).${row.approval_notes ? ` Note: ${row.approval_notes}` : ''}`,
    });
  }
  const user = {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    phone: row.phone,
    whatsapp: row.whatsapp,
    status: row.status,
    created_at: row.created_at,
  };
  setSessionCookie(res, user);
  res.json({ user });
});

app.post('/api/auth/logout', (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  res.json({ user: req.user || null });
});

app.post('/api/upload', requireAuth, upload.array('photos', 6), (req, res) => {
  const files = req.files || [];
  const urls = files.map((f) => `/uploads/${f.filename}`);
  res.json({ urls });
});

app.get('/api/listings', (req, res) => {
  const {
    q = '',
    category = '',
    transport_type = '',
    province = '',
    district = '',
    ds_division = '',
    town = '',
    listing_id = '',
    featured = '',
    deals = '',
    sort = 'featured',
  } = req.query;

  const clauses = ["status = 'APPROVED'"];
  const params = [];

  if (category && category !== 'all') {
    clauses.push('category = ?');
    params.push(category);
  }
  if (transport_type && transport_type !== 'all') {
    clauses.push('transport_type = ?');
    params.push(transport_type);
  }
  if (province) {
    clauses.push('province = ?');
    params.push(province);
  }
  if (district) {
    clauses.push('district = ?');
    params.push(district);
  }
  if (ds_division) {
    clauses.push('ds_division = ?');
    params.push(ds_division);
  }
  if (town) {
    clauses.push('town = ?');
    params.push(town);
  }
  if (listing_id) {
    clauses.push('id = ?');
    params.push(Number(listing_id));
  }
  if (featured === '1' || featured === 'true') {
    clauses.push('is_featured = 1');
  }
  if (deals === '1' || deals === 'true') {
    clauses.push('is_deal = 1');
  }
  if (String(q).trim()) {
    const like = `%${String(q).trim()}%`;
    clauses.push(`(
      name LIKE ? OR short_description LIKE ? OR description LIKE ? OR
      province LIKE ? OR district LIKE ? OR ds_division LIKE ? OR town LIKE ? OR
      category LIKE ? OR IFNULL(transport_type, '') LIKE ? OR IFNULL(deal_title, '') LIKE ?
    )`);
    for (let i = 0; i < 10; i++) params.push(like);
  }

  let orderBy = 'is_featured DESC, rating_avg DESC, id DESC';
  if (sort === 'rating') orderBy = 'rating_avg DESC, review_count DESC';
  else if (sort === 'price_asc') orderBy = 'price_lkr ASC, rating_avg DESC';
  else if (sort === 'price_desc') orderBy = 'price_lkr DESC, rating_avg DESC';
  else if (sort === 'newest') orderBy = 'id DESC';

  const sql = `SELECT * FROM listings WHERE ${clauses.join(' AND ')} ORDER BY ${orderBy}`;
  const rows = db.prepare(sql).all(...params);
  res.json({ listings: rows.map(hydrateListing) });
});

app.get('/api/listings/:id', (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM listings WHERE id = ?').get(id);
  if (!row) {
    return res.status(404).json({ error: 'Listing not found.' });
  }
  const isPrivileged =
    req.user && (req.user.role === 'admin' || req.user.id === row.owner_id);
  if (row.status !== 'APPROVED' && !isPrivileged) {
    return res.status(404).json({ error: 'Listing is not publicly available.' });
  }

  const reviews = db
    .prepare('SELECT * FROM reviews WHERE listing_id = ? ORDER BY id DESC')
    .all(id);
  const ads = db
    .prepare("SELECT * FROM advertisements WHERE listing_id = ? AND status = 'APPROVED' ORDER BY id DESC")
    .all(id);

  res.json({
    listing: hydrateListing(row),
    reviews,
    advertisements: ads,
  });
});

app.post('/api/listings/:id/reviews', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const listing = db.prepare("SELECT id FROM listings WHERE id = ? AND status = 'APPROVED'").get(id);
  if (!listing) {
    return res.status(404).json({ error: 'Approved listing not found.' });
  }
  const rating = Math.min(5, Math.max(1, Number(req.body?.rating || 5)));
  const comment = String(req.body?.comment || '').trim();
  if (!comment) {
    return res.status(400).json({ error: 'Review comment is required.' });
  }

  const info = db
    .prepare('INSERT INTO reviews (listing_id, user_id, author_name, rating, comment) VALUES (?, ?, ?, ?, ?)')
    .run(id, req.user.id, req.user.name, rating, comment);

  const stats = db
    .prepare('SELECT AVG(rating) as avg_r, COUNT(*) as cnt FROM reviews WHERE listing_id = ?')
    .get(id);
  db.prepare('UPDATE listings SET rating_avg = ?, review_count = ? WHERE id = ?').run(
    Number((stats.avg_r || 5).toFixed(1)),
    stats.cnt,
    id
  );

  const review = db.prepare('SELECT * FROM reviews WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ review });
});

app.post('/api/enquiries', (req, res) => {
  const {
    listing_id,
    customer_name,
    customer_email,
    customer_phone,
    customer_whatsapp,
    whatsapp_consent,
    subject,
    message,
    preferred_date,
    guests,
  } = req.body || {};

  const listing = db
    .prepare("SELECT id, name FROM listings WHERE id = ? AND status = 'APPROVED'")
    .get(Number(listing_id));
  if (!listing) {
    return res.status(404).json({ error: 'Approved listing not found for enquiry.' });
  }

  const name = String(customer_name || req.user?.name || '').trim();
  const email = String(customer_email || req.user?.email || '').trim();
  const phone = String(customer_phone || req.user?.phone || '').trim();
  const whatsapp = String(customer_whatsapp || req.user?.whatsapp || phone).trim();

  if (!name || !email || !phone || !String(message || '').trim()) {
    return res.status(400).json({ error: 'Name, email, phone, and enquiry message are required.' });
  }

  const info = db
    .prepare(`
      INSERT INTO enquiries (
        listing_id, customer_id, customer_name, customer_email, customer_phone,
        customer_whatsapp, whatsapp_consent, subject, message, preferred_date, guests
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      listing.id,
      req.user?.id || null,
      name,
      email,
      phone,
      whatsapp,
      whatsapp_consent ? 1 : 0,
      String(subject || `Enquiry: ${listing.name}`).trim(),
      String(message).trim(),
      String(preferred_date || '').trim(),
      Number(guests || 1)
    );

  const saved = db.prepare('SELECT * FROM enquiries WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ enquiry: saved });
});

app.post('/api/bookings', requireAuth, (req, res) => {
  const {
    listing_id,
    customer_name,
    customer_email,
    customer_phone,
    customer_whatsapp,
    whatsapp_consent,
    check_in_date,
    check_out_date,
    guests,
    notes,
  } = req.body || {};

  const listing = db
    .prepare("SELECT * FROM listings WHERE id = ? AND status = 'APPROVED'")
    .get(Number(listing_id));
  if (!listing) {
    return res.status(404).json({ error: 'Approved listing not found.' });
  }
  if (!listing.bookable) {
    return res.status(400).json({ error: 'This listing accepts enquiries rather than direct bookings.' });
  }
  if (!check_in_date) {
    return res.status(400).json({ error: 'Check-in / start date is required.' });
  }

  const guestCount = Math.max(1, Number(guests || 1));
  let nights = 1;
  if (check_out_date) {
    const d1 = new Date(check_in_date);
    const d2 = new Date(check_out_date);
    const diff = Math.round((d2 - d1) / (1000 * 60 * 60 * 24));
    if (diff > 0) nights = diff;
  }

  const baseUnit = Number(listing.price_lkr || 0);
  const multiplier = listing.category === 'hotels' || listing.category === 'transport' ? nights : guestCount;
  const discountFactor = listing.is_deal && listing.deal_discount_percent > 0
    ? 1 - listing.deal_discount_percent / 100
    : 1;
  const totalPrice = Math.round(baseUnit * multiplier * discountFactor);

  const info = db
    .prepare(`
      INSERT INTO bookings (
        listing_id, customer_id, customer_name, customer_email, customer_phone,
        customer_whatsapp, whatsapp_consent, check_in_date, check_out_date,
        guests, total_price_lkr, notes, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'CONFIRMED')
    `)
    .run(
      listing.id,
      req.user.id,
      String(customer_name || req.user.name).trim(),
      String(customer_email || req.user.email).trim(),
      String(customer_phone || req.user.phone || '').trim(),
      String(customer_whatsapp || req.user.whatsapp || customer_phone || '').trim(),
      whatsapp_consent ? 1 : 0,
      String(check_in_date).trim(),
      String(check_out_date || '').trim(),
      guestCount,
      totalPrice,
      String(notes || '').trim()
    );

  const saved = db.prepare('SELECT * FROM bookings WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ booking: saved });
});

app.get('/api/customer/activity', requireAuth, (req, res) => {
  const bookings = db
    .prepare(`
      SELECT b.*, l.name as listing_name, l.category, l.town, l.district, l.province, l.images_json
      FROM bookings b
      JOIN listings l ON l.id = b.listing_id
      WHERE b.customer_id = ?
      ORDER BY b.id DESC
    `)
    .all(req.user.id);

  const enquiries = db
    .prepare(`
      SELECT e.*, l.name as listing_name, l.category, l.town, l.district, l.province, l.whatsapp_number
      FROM enquiries e
      JOIN listings l ON l.id = e.listing_id
      WHERE e.customer_id = ? OR LOWER(e.customer_email) = LOWER(?)
      ORDER BY e.id DESC
    `)
    .all(req.user.id, req.user.email);

  res.json({ bookings, enquiries });
});

app.get('/api/ads/public', (_req, res) => {
  const ads = db
    .prepare(`
      SELECT a.*, l.name as listing_name, l.category as listing_category, l.town as listing_town, l.district as listing_district
      FROM advertisements a
      LEFT JOIN listings l ON l.id = a.listing_id
      WHERE a.status = 'APPROVED'
      ORDER BY a.id DESC
    `)
    .all();
  res.json({ advertisements: ads });
});

app.get('/api/owner/listings', requireRole('business_owner', 'admin'), (req, res) => {
  const rows = db
    .prepare('SELECT * FROM listings WHERE owner_id = ? ORDER BY id DESC')
    .all(req.user.id);
  res.json({ listings: rows.map(hydrateListing) });
});

app.post('/api/owner/listings', requireRole('business_owner', 'admin'), (req, res) => {
  const body = req.body || {};
  const required = ['name', 'category', 'short_description', 'description', 'province', 'district', 'ds_division', 'town', 'contact_phone', 'whatsapp_number'];
  for (const field of required) {
    if (!String(body[field] || '').trim()) {
      return res.status(400).json({ error: `Field "${field}" is required.` });
    }
  }
  if (body.category === 'transport' && !String(body.transport_type || '').trim()) {
    return res.status(400).json({ error: 'Transport sub-type is required for Transport listings.' });
  }

  const images = Array.isArray(body.images) && body.images.length > 0
    ? body.images
    : ['/seed-images/hotel-colombo.svg'];
  const facilities = Array.isArray(body.facilities)
    ? body.facilities
    : String(body.facilities || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

  let websiteUrl = '';
  try {
    websiteUrl = normalizeWebsiteUrl(body.website_url);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }

  const info = db
    .prepare(`
      INSERT INTO listings (
        owner_id, name, category, transport_type, short_description, description,
        country, province, district, ds_division, town, address,
        latitude, longitude, facilities_json, price_lkr, price_unit, bookable,
        availability, contact_phone, contact_email, whatsapp_number, website_url, images_json,
        status
      ) VALUES (?, ?, ?, ?, ?, ?, 'Sri Lanka', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')
    `)
    .run(
      req.user.id,
      String(body.name).trim(),
      String(body.category).trim(),
      body.category === 'transport' ? String(body.transport_type).trim() : null,
      String(body.short_description).trim(),
      String(body.description).trim(),
      String(body.province).trim(),
      String(body.district).trim(),
      String(body.ds_division).trim(),
      String(body.town).trim(),
      String(body.address || '').trim(),
      Number(body.latitude || 6.9271),
      Number(body.longitude || 79.8612),
      JSON.stringify(facilities),
      Number(body.price_lkr || 0),
      String(body.price_unit || 'per night').trim(),
      body.bookable === false ? 0 : 1,
      String(body.availability || 'Available Daily').trim(),
      String(body.contact_phone).trim(),
      String(body.contact_email || req.user.email).trim(),
      String(body.whatsapp_number).trim(),
      websiteUrl,
      JSON.stringify(images)
    );

  const created = db.prepare('SELECT * FROM listings WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ listing: hydrateListing(created) });
});

app.patch('/api/listings/:id/website', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM listings WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Listing not found.' });
  }
  if (req.user.role !== 'admin' && req.user.id !== existing.owner_id) {
    return res.status(403).json({ error: 'Only the business owner or an Admin can update the website link.' });
  }

  let websiteUrl = '';
  try {
    websiteUrl = normalizeWebsiteUrl(req.body?.website_url);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }

  db.prepare("UPDATE listings SET website_url = ?, updated_at = datetime('now') WHERE id = ?").run(websiteUrl, id);
  const updated = db.prepare('SELECT * FROM listings WHERE id = ?').get(id);
  res.json({ listing: hydrateListing(updated) });
});

app.get('/api/owner/advertisements', requireRole('business_owner', 'admin'), (req, res) => {
  const ads = db
    .prepare(`
      SELECT a.*, l.name as listing_name
      FROM advertisements a
      LEFT JOIN listings l ON l.id = a.listing_id
      WHERE a.owner_id = ?
      ORDER BY a.id DESC
    `)
    .all(req.user.id);
  res.json({ advertisements: ads });
});

app.post('/api/owner/advertisements', requireRole('business_owner', 'admin'), (req, res) => {
  const body = req.body || {};
  if (!body.ad_type || !body.title || !body.description) {
    return res.status(400).json({ error: 'Advertisement type, title, and description are required.' });
  }

  const info = db
    .prepare(`
      INSERT INTO advertisements (
        owner_id, listing_id, ad_type, title, description,
        target_province, target_district, target_category, discount_text,
        banner_image, start_date, end_date, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')
    `)
    .run(
      req.user.id,
      body.listing_id ? Number(body.listing_id) : null,
      String(body.ad_type).trim(),
      String(body.title).trim(),
      String(body.description).trim(),
      String(body.target_province || '').trim(),
      String(body.target_district || '').trim(),
      String(body.target_category || '').trim(),
      String(body.discount_text || '').trim(),
      String(body.banner_image || '/seed-images/ad-banner.svg').trim(),
      String(body.start_date || '').trim(),
      String(body.end_date || '').trim()
    );

  const created = db.prepare('SELECT * FROM advertisements WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ advertisement: created });
});

app.get('/api/admin/overview', requireRole('admin'), (_req, res) => {
  const listings = db
    .prepare(`
      SELECT l.*, u.name as owner_name, u.email as owner_email
      FROM listings l
      JOIN users u ON u.id = l.owner_id
      ORDER BY CASE WHEN l.status = 'PENDING' THEN 0 ELSE 1 END, l.id DESC
    `)
    .all()
    .map(hydrateListing);

  const advertisements = db
    .prepare(`
      SELECT a.*, u.name as owner_name, u.email as owner_email, l.name as listing_name
      FROM advertisements a
      JOIN users u ON u.id = a.owner_id
      LEFT JOIN listings l ON l.id = a.listing_id
      ORDER BY CASE WHEN a.status = 'PENDING' THEN 0 ELSE 1 END, a.id DESC
    `)
    .all();

  const enquiries = db
    .prepare(`
      SELECT e.*, l.name as listing_name, l.category as listing_category, l.town as listing_town
      FROM enquiries e
      JOIN listings l ON l.id = e.listing_id
      ORDER BY e.id DESC
    `)
    .all();

  const bookings = db
    .prepare(`
      SELECT b.*, l.name as listing_name, l.category as listing_category
      FROM bookings b
      JOIN listings l ON l.id = b.listing_id
      ORDER BY b.id DESC
    `)
    .all();

  const users = db
    .prepare(
      "SELECT id, name, email, role, phone, whatsapp, status, approval_notes, approved_by, created_at FROM users ORDER BY CASE WHEN status = 'PENDING' THEN 0 ELSE 1 END, id DESC"
    )
    .all();

  res.json({ listings, advertisements, enquiries, bookings, users });
});

app.patch('/api/admin/users/:id/status', requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  const { status, approval_notes } = req.body || {};
  const allowed = ['APPROVED', 'REJECTED', 'PENDING'];
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: 'Invalid user approval status.' });
  }
  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'User not found.' });
  if (existing.id === req.user.id && status !== 'APPROVED') {
    return res.status(400).json({ error: 'Cannot revoke your own active Admin account.' });
  }

  db.prepare('UPDATE users SET status = ?, approval_notes = ?, approved_by = ? WHERE id = ?').run(
    status,
    String(approval_notes ?? existing.approval_notes ?? '').trim(),
    req.user.name,
    id
  );

  const updated = db
    .prepare('SELECT id, name, email, role, phone, whatsapp, status, approval_notes, approved_by, created_at FROM users WHERE id = ?')
    .get(id);
  res.json({ user: updated });
});

app.patch('/api/admin/listings/:id/status', requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  const { status, admin_notes, is_featured } = req.body || {};
  const allowed = ['APPROVED', 'REJECTED', 'CHANGES_REQUESTED', 'PENDING'];
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: 'Invalid status.' });
  }
  const existing = db.prepare('SELECT * FROM listings WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Listing not found.' });

  db.prepare(`
    UPDATE listings
    SET status = ?, admin_notes = ?, is_featured = COALESCE(?, is_featured), updated_at = datetime('now')
    WHERE id = ?
  `).run(
    status,
    String(admin_notes ?? existing.admin_notes ?? '').trim(),
    typeof is_featured === 'boolean' ? (is_featured ? 1 : 0) : null,
    id
  );

  const updated = db.prepare('SELECT * FROM listings WHERE id = ?').get(id);
  res.json({ listing: hydrateListing(updated) });
});

app.patch('/api/admin/advertisements/:id/status', requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  const { status, admin_notes } = req.body || {};
  const allowed = ['APPROVED', 'REJECTED', 'CHANGES_REQUESTED', 'PENDING'];
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: 'Invalid advertisement status.' });
  }
  const existing = db.prepare('SELECT * FROM advertisements WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Advertisement not found.' });

  db.prepare('UPDATE advertisements SET status = ?, admin_notes = ? WHERE id = ?').run(
    status,
    String(admin_notes ?? existing.admin_notes ?? '').trim(),
    id
  );

  if (status === 'APPROVED' && existing.listing_id) {
    if (['Featured Listing', 'Sponsored Listing', 'Homepage Advertisement', 'Premium Business Profile'].includes(existing.ad_type)) {
      db.prepare('UPDATE listings SET is_featured = 1 WHERE id = ?').run(existing.listing_id);
    }
    if (['Special Deal', 'Seasonal Promotion'].includes(existing.ad_type)) {
      db.prepare('UPDATE listings SET is_deal = 1, deal_title = ? WHERE id = ?').run(
        existing.discount_text || existing.title,
        existing.listing_id
      );
    }
  }

  const updated = db.prepare('SELECT * FROM advertisements WHERE id = ?').get(id);
  res.json({ advertisement: updated });
});

app.patch('/api/admin/enquiries/:id/status', requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  const { status, admin_notes } = req.body || {};
  const allowed = ['NEW', 'CONTACTED', 'RESOLVED'];
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: 'Invalid enquiry status.' });
  }
  const existing = db.prepare('SELECT * FROM enquiries WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Enquiry not found.' });

  db.prepare('UPDATE enquiries SET status = ?, admin_notes = ? WHERE id = ?').run(
    status,
    String(admin_notes ?? existing.admin_notes ?? '').trim(),
    id
  );
  const updated = db.prepare('SELECT * FROM enquiries WHERE id = ?').get(id);
  res.json({ enquiry: updated });
});

if (fs.existsSync(DIST_DIR)) {
  app.use('/Tripadvisor2u', express.static(DIST_DIR));
  app.use(express.static(DIST_DIR));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Tripadvisor 2U server running at http://localhost:${PORT} (LAN: http://0.0.0.0:${PORT})`);
});
