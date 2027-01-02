import express from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import multer from 'multer';
import {
  db,
  DATA_DIR,
  DB_PATH,
  initSchema,
  hydrateListing,
  hydrateShop,
  hydrateProduct,
  ALLOWED_VISIBILITY_FIELDS,
  parseVisibilityConfig,
  sanitizeListingForPublic,
  OWNER_PROFILE_PHOTO_SLOTS,
  parseOwnerPhotosVisibility,
  hydrateOwnerProfile,
  sanitizeOwnerProfileForPublic,
  recordAdminAuditLog,
  MAIN_CATEGORY_LIST,
  slugifyTaxonomy,
} from './db.js';
import { seedDatabase } from './seed.js';
import {
  SRI_LANKA_LOCATIONS,
  matchesLocation,
  getCanonicalLocation,
  normalizeProvince,
  normalizeDistrict,
  normalizeDsDivision,
  buildLocationsWithGnHierarchy,
  enrichGnDivisionRow,
  DEFAULT_COUNTRY_CODE,
  SUPPORTED_COUNTRIES,
  SUPPORTED_COUNTRY_CODES,
  getCountryConfig,
  normalizeCountry,
  isSriLankaCountry,
} from './locations.js';
import {
  resolveListingCoordinates,
  parseExplicitCoordinates,
  isLegacyColomboFallbackListing,
} from './geocoding.js';
import { createMarketplaceRouter } from './marketplace.js';
import { createNotification, notifyAdmins, createNotificationsRouter } from './notifications.js';
import { createAdminCleanupRouter } from './cleanup.js';
import {
  getWhatsAppConfigStatus,
  maskWhatsAppByConsent,
  normalizeSriLankaPhone,
  buildWhatsAppDeepLink,
  buildBusinessApprovalWhatsAppMessage,
  dispatchBusinessApprovalWhatsApp,
} from './whatsapp.js';
import { parseMapCoordinates, parseGoogleMapsUrl } from '../shared/mapsLocation.js';
import { getEmailIntegrationStatus, isSmtpConfigured, sendPasswordResetEmail } from './email.js';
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
app.set('trust proxy', 1);
const PORT = Number(process.env.PORT || 3000);
const UPLOADS_DIR = process.env.UPLOADS_DIR?.trim()
  ? path.resolve(process.env.UPLOADS_DIR.trim())
  : process.env.DATA_DIR?.trim()
    ? path.join(DATA_DIR, 'uploads')
    : path.resolve(process.cwd(), 'uploads');
const PUBLIC_DIR = path.resolve(process.cwd(), 'public');
const DIST_DIR = path.resolve(process.cwd(), 'dist');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

app.use(express.json({ limit: '10mb' }));
app.use('/uploads', express.static(UPLOADS_DIR));
app.use('/assets', express.static(path.join(PUBLIC_DIR, 'assets')));
app.use('/Tripadvisor2u/assets', express.static(path.join(PUBLIC_DIR, 'assets')));
app.use('/icons', express.static(path.join(PUBLIC_DIR, 'icons')));
app.use('/seed-images', express.static(path.join(PUBLIC_DIR, 'seed-images')));
app.use('/Tripadvisor2u/seed-images', express.static(path.join(PUBLIC_DIR, 'seed-images')));
app.get(['/manifest.webmanifest', '/Tripadvisor2u/manifest.webmanifest'], (_req, res) => {
  res.type('application/manifest+json').sendFile(path.join(PUBLIC_DIR, 'manifest.webmanifest'));
});
app.get('/sw.js', (_req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Service-Worker-Allowed', '/');
  res.type('application/javascript').sendFile(path.join(PUBLIC_DIR, 'sw.js'));
});
app.get('/robots.txt', (_req, res) => {
  res.type('text/plain').sendFile(path.join(PUBLIC_DIR, 'robots.txt'));
});
app.get('/sitemap.xml', (_req, res) => {
  res.type('application/xml').sendFile(path.join(PUBLIC_DIR, 'sitemap.xml'));
});

const ALLOWED_IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

function hasValidImageSignature(filePath, ext) {
  let fd;
  try {
    fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(12);
    const bytesRead = fs.readSync(fd, buf, 0, 12, 0);
    if (ext === '.jpg' || ext === '.jpeg') {
      return bytesRead >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    }
    if (ext === '.png') {
      return (
        bytesRead >= 8 &&
        buf[0] === 0x89 &&
        buf[1] === 0x50 &&
        buf[2] === 0x4e &&
        buf[3] === 0x47 &&
        buf[4] === 0x0d &&
        buf[5] === 0x0a &&
        buf[6] === 0x1a &&
        buf[7] === 0x0a
      );
    }
    if (ext === '.webp') {
      return (
        bytesRead >= 12 &&
        buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buf.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    }
    return false;
  } catch {
    return false;
  } finally {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch {}
    }
  }
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const rawExt = path.extname(file.originalname || '').toLowerCase();
    const ext = ALLOWED_IMAGE_EXTENSIONS.has(rawExt) ? rawExt : '.jpg';
    const isProfilePhoto = String(file.fieldname || '').startsWith('profile_photo_') || file.fieldname === 'photo';
    const prefix = isProfilePhoto ? 'owner-profile' : 'listing';
    const filename = `${prefix}-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`;
    if (!Array.isArray(req._uploadedTempPaths)) req._uploadedTempPaths = [];
    req._uploadedTempPaths.push(path.join(UPLOADS_DIR, filename));
    cb(null, filename);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 6 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const mime = String(file.mimetype || '').toLowerCase();
    if (!ALLOWED_IMAGE_EXTENSIONS.has(ext) || !ALLOWED_IMAGE_MIMES.has(mime)) {
      return cb(new Error('Only JPG, JPEG, PNG, and WEBP image files are allowed.'));
    }
    cb(null, true);
  },
});

function collectUploadedFiles(req) {
  if (!req.files) return [];
  if (Array.isArray(req.files)) return req.files;
  const list = [];
  for (const val of Object.values(req.files)) {
    if (Array.isArray(val)) list.push(...val);
  }
  return list;
}

function cleanupRequestTempUploads(req) {
  const pathSet = new Set(Array.isArray(req._uploadedTempPaths) ? req._uploadedTempPaths : []);
  for (const f of collectUploadedFiles(req)) {
    if (f?.path) pathSet.add(f.path);
  }
  for (const filePath of pathSet) {
    try {
      if (filePath && fs.existsSync(filePath)) fs.unlinkSync(filePath);
    } catch {}
  }
}

function uploadedPublicFileExists(publicUrl) {
  const raw = String(publicUrl || '').trim();
  if (!raw.startsWith('/uploads/')) return false;
  const base = path.basename(raw);
  if (!base || base === '.' || base === '..' || `/uploads/${base}` !== raw) return false;
  return fs.existsSync(path.join(UPLOADS_DIR, base));
}

function uploadPhotosMiddleware(req, res, next) {
  upload.array('photos', 6)(req, res, (err) => {
    if (err) {
      cleanupRequestTempUploads(req);
      return res.status(400).json({ error: err.message || 'Invalid file upload.' });
    }
    const files = collectUploadedFiles(req);
    const invalid = files.find((f) => !hasValidImageSignature(f.path, path.extname(f.filename).toLowerCase()));
    if (invalid) {
      cleanupRequestTempUploads(req);
      return res.status(400).json({ error: 'Invalid image content. Only real JPG, JPEG, PNG, and WEBP images are allowed.' });
    }
    next();
  });
}

const registerProfilePhotoFields = upload.fields([
  { name: 'profile_photo_1', maxCount: 1 },
  { name: 'profile_photo_2', maxCount: 1 },
  { name: 'profile_photo_3', maxCount: 1 },
]);

function uploadRegisterProfilePhotosMiddleware(req, res, next) {
  if (!req.is('multipart/form-data')) return next();
  registerProfilePhotoFields(req, res, (err) => {
    if (err) {
      cleanupRequestTempUploads(req);
      return res.status(400).json({ error: err.message || 'Invalid Business Profile Photo upload.' });
    }
    const files = collectUploadedFiles(req);
    if (files.length > 3) {
      cleanupRequestTempUploads(req);
      return res.status(400).json({ error: 'A maximum of 3 Business Profile Photos is allowed.' });
    }
    const invalid = files.find((f) => !hasValidImageSignature(f.path, path.extname(f.filename).toLowerCase()));
    if (invalid) {
      cleanupRequestTempUploads(req);
      return res.status(400).json({ error: 'Invalid image content. Only real JPG, JPEG, PNG, and WEBP images are allowed.' });
    }
    next();
  });
}

const ownerProfilePhotoFields = upload.fields([
  { name: 'photo', maxCount: 1 },
  { name: 'profile_photo_1', maxCount: 1 },
  { name: 'profile_photo_2', maxCount: 1 },
  { name: 'profile_photo_3', maxCount: 1 },
]);

function uploadOwnerProfilePhotoMiddleware(req, res, next) {
  ownerProfilePhotoFields(req, res, (err) => {
    if (err) {
      cleanupRequestTempUploads(req);
      return res.status(400).json({ error: err.message || 'Invalid Business Profile Photo upload.' });
    }
    const files = collectUploadedFiles(req);
    const invalid = files.find((f) => !hasValidImageSignature(f.path, path.extname(f.filename).toLowerCase()));
    if (invalid) {
      cleanupRequestTempUploads(req);
      return res.status(400).json({ error: 'Invalid image content. Only real JPG, JPEG, PNG, and WEBP images are allowed.' });
    }
    next();
  });
}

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
        .prepare("SELECT id, name, email, role, phone, whatsapp, status, session_version, created_at FROM users WHERE id = ? AND status = 'APPROVED'")
        .get(decoded.id);
      if (user && Number(decoded.sv ?? 1) === Number(user.session_version ?? 1)) {
        req.user = user;
      }
    }
  }
  next();
}

const RESET_WINDOW_MS = 15 * 60 * 1000;
const resetIpBuckets = new Map();
const resetEmailBuckets = new Map();
const resetVerifyBuckets = new Map();

function checkRateLimit(bucketMap, key, maxRequests, windowMs = RESET_WINDOW_MS) {
  const now = Date.now();
  const entries = (bucketMap.get(key) || []).filter((ts) => now - ts < windowMs);
  if (entries.length >= maxRequests) {
    bucketMap.set(key, entries);
    return false;
  }
  entries.push(now);
  bucketMap.set(key, entries);
  return true;
}

function hashResetSecret(userId, rawSecret) {
  return crypto.createHash('sha256').update(`${userId}:${rawSecret}`).digest('hex');
}

function hashLegacyResetSecret(rawSecret) {
  return crypto.createHash('sha256').update(rawSecret).digest('hex');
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
    approvedShops: db.prepare("SELECT COUNT(*) as c FROM shops WHERE status = 'APPROVED'").get().c,
    approvedProducts: db
      .prepare("SELECT COUNT(*) as c FROM products p JOIN shops s ON s.id = p.shop_id WHERE p.status = 'APPROVED' AND s.status = 'APPROVED'")
      .get().c,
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
      path: UPLOADS_DIR,
      externalCdnConfigured: Boolean(process.env.CLOUDINARY_URL || process.env.S3_BUCKET),
    },
    whatsapp: getWhatsAppConfigStatus(),
    email: getEmailIntegrationStatus(),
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

app.get('/api/locations/countries', (_req, res) => {
  res.json({ countries: SUPPORTED_COUNTRIES });
});

app.get('/api/locations', (req, res) => {
  const includeGn = req.query?.include_gn === '1' || req.query?.include_gn === 'true';
  if (!includeGn) {
    return res.json({
      ...SRI_LANKA_LOCATIONS,
      countries: SUPPORTED_COUNTRIES,
    });
  }
  const rows = db
    .prepare(
      `SELECT id, gn_code, gn_number, name, province, province_code, district, district_code, ds_division, ds_division_code
       FROM gn_divisions
       WHERE is_active = 1
       ORDER BY province, district, ds_division, name, gn_code`
    )
    .all();
  res.json({
    ...buildLocationsWithGnHierarchy(SRI_LANKA_LOCATIONS, rows),
    countries: SUPPORTED_COUNTRIES,
  });
});

app.get('/api/locations/gn', (req, res) => {
  const { province = '', district = '', ds_division = '', q = '' } = req.query || {};
  const clauses = ['is_active = 1'];
  const params = [];

  const cleanProv = province ? normalizeProvince(String(province).trim()) : '';
  const cleanDist = district ? normalizeDistrict(String(district).trim()) : '';
  const cleanDs = ds_division ? normalizeDsDivision(String(ds_division).trim(), cleanDist) : '';

  if (cleanProv) {
    clauses.push('LOWER(province) = LOWER(?)');
    params.push(cleanProv);
  }
  if (cleanDist) {
    clauses.push('LOWER(district) = LOWER(?)');
    params.push(cleanDist);
  }
  if (cleanDs) {
    clauses.push('LOWER(ds_division) = LOWER(?)');
    params.push(cleanDs);
  }
  const needle = String(q || '').trim().toLowerCase();
  if (needle) {
    clauses.push('(LOWER(name) LIKE ? OR LOWER(gn_code) LIKE ? OR LOWER(gn_number) LIKE ?)');
    const like = `%${needle}%`;
    params.push(like, like, like);
  }

  const gnDivisions = db
    .prepare(
      `SELECT id, gn_code, gn_number, name, province, province_code, district, district_code, ds_division, ds_division_code
       FROM gn_divisions
       WHERE ${clauses.join(' AND ')}
       ORDER BY province, district, ds_division, name, gn_code`
    )
    .all(...params)
    .map(enrichGnDivisionRow);

  let dsDivisions = [];
  if (cleanProv && cleanDist) {
    dsDivisions = db
      .prepare(
        `SELECT DISTINCT ds_division
         FROM gn_divisions
         WHERE is_active = 1 AND LOWER(province) = LOWER(?) AND LOWER(district) = LOWER(?)
         ORDER BY ds_division ASC`
      )
      .all(cleanProv, cleanDist)
      .map((r) => r.ds_division);
  }

  const summary = db
    .prepare(
      `SELECT COUNT(*) AS total,
              COUNT(DISTINCT province) AS provinces,
              COUNT(DISTINCT district) AS districts,
              COUNT(DISTINCT province || '|' || district || '|' || ds_division) AS ds_divisions
       FROM gn_divisions
       WHERE is_active = 1`
    )
    .get();

  res.json({
    gn_divisions: gnDivisions,
    ds_divisions: dsDivisions,
    total: gnDivisions.length,
    summary,
  });
});

app.get('/api/categories', (_req, res) => {
  const subs = db
    .prepare(
      `SELECT id, main_category, name, slug, sort_order, is_active
       FROM sub_categories
       WHERE is_active = 1
       ORDER BY main_category ASC, sort_order ASC, id ASC`
    )
    .all();

  const grouped = new Map();
  for (const sc of subs) {
    if (!grouped.has(sc.main_category)) grouped.set(sc.main_category, []);
    grouped.get(sc.main_category).push(sc);
  }

  const categories = MAIN_CATEGORY_LIST.map((cat) => ({
    ...cat,
    sub_categories: grouped.get(cat.key) || [],
  }));

  res.json({ categories, sub_categories: subs });
});

app.get('/api/languages', (_req, res) => {
  const languages = db
    .prepare(
      `SELECT id, code, name, sort_order, is_active
       FROM languages
       WHERE is_active = 1
       ORDER BY sort_order ASC, id ASC`
    )
    .all();
  res.json({ languages });
});

function normalizeAndValidatePhone(rawPhone) {
  const trimmed = String(rawPhone || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'Phone number is required.' };
  }
  if (!/^[+\d\s\-().]+$/.test(trimmed)) {
    return {
      ok: false,
      error: 'Please enter a valid phone number (digits, +, spaces, hyphens, or parentheses only).',
    };
  }
  const normalized = normalizeSriLankaPhone(trimmed);
  if (!normalized) {
    return {
      ok: false,
      error: 'Please enter a valid phone number (e.g., +94 77 123 4567 or 077 123 4567).',
    };
  }
  return { ok: true, normalized, display: trimmed };
}

app.post('/api/auth/register', uploadRegisterProfilePhotosMiddleware, (req, res) => {
  const body = req.body || {};
  const { name, email, password, role, phone, whatsapp } = body;
  const requestedRole = String(role || '').trim();
  if (requestedRole !== 'business_owner') {
    cleanupRequestTempUploads(req);
    return res.status(403).json({
      error: 'Traveler / Customer registration is disabled. Only Business Owner / Partner registration is available.',
    });
  }
  const safeRole = 'business_owner';

  if (!String(name || '').trim() || !password) {
    cleanupRequestTempUploads(req);
    return res.status(400).json({ error: 'Full name and password are required.' });
  }
  if (String(password).length < 6) {
    cleanupRequestTempUploads(req);
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }

  const phoneCheck = normalizeAndValidatePhone(phone);
  if (!phoneCheck.ok) {
    cleanupRequestTempUploads(req);
    return res.status(400).json({ error: phoneCheck.error });
  }

  const rawEmail = String(email || '').trim().toLowerCase();
  let normalizedEmail = null;
  if (rawEmail) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
      cleanupRequestTempUploads(req);
      return res.status(400).json({ error: 'Please enter a valid email address or leave email blank.' });
    }
    normalizedEmail = rawEmail;
    const existingEmail = db.prepare('SELECT id FROM users WHERE LOWER(email) = ?').get(normalizedEmail);
    if (existingEmail) {
      cleanupRequestTempUploads(req);
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }
  }

  const existingPhone = db
    .prepare('SELECT id FROM users WHERE normalized_phone = ?')
    .get(phoneCheck.normalized);
  if (existingPhone) {
    cleanupRequestTempUploads(req);
    return res.status(409).json({ error: 'An account with this phone number already exists.' });
  }

  let parsedBpObj = body.businessProfile && typeof body.businessProfile === 'object' ? body.businessProfile : null;
  if (!parsedBpObj && typeof body.businessProfile === 'string' && body.businessProfile.trim()) {
    try {
      parsedBpObj = JSON.parse(body.businessProfile);
    } catch {
      parsedBpObj = null;
    }
  }
  const bpSource = parsedBpObj || body;
  const countryInput = normalizeCountry(bpSource.country ?? body.country, DEFAULT_COUNTRY_CODE);
  const isRegSriLanka = isSriLankaCountry(countryInput);
  const rawGnDivisionId = bpSource.gn_division_id !== undefined ? bpSource.gn_division_id : body.gn_division_id;
  const rawLatitude = bpSource.latitude !== undefined ? bpSource.latitude : body.latitude;
  const rawLongitude = bpSource.longitude !== undefined ? bpSource.longitude : body.longitude;
  const rawGoogleMapsUrl = bpSource.google_maps_url !== undefined ? bpSource.google_maps_url : body.google_maps_url;
  const businessProfileInput = {
    business_name: String(bpSource.business_name ?? body.business_name ?? '').trim(),
    business_type: String(bpSource.business_type ?? body.business_type ?? '').trim(),
    registration_number: String(bpSource.registration_number ?? body.registration_number ?? '').trim(),
    business_description: String(bpSource.business_description ?? body.business_description ?? '').trim(),
    province: String(bpSource.province ?? body.province ?? '').trim(),
    district: String(bpSource.district ?? body.district ?? '').trim(),
    ds_division: String(bpSource.ds_division ?? body.ds_division ?? '').trim(),
    town: String(bpSource.town ?? body.town ?? '').trim(),
    address: String(bpSource.address ?? body.address ?? '').trim(),
  };

  if (safeRole === 'business_owner') {
    const requiredBusinessFields = [
      ['business_name', 'Business Name'],
      ['business_type', 'Business Type'],
      ['province', 'Province'],
      ['district', 'District'],
      ['ds_division', 'DS Division'],
      ['town', 'Town / Area'],
      ['address', 'Business Address'],
    ];
    for (const [key, label] of requiredBusinessFields) {
      if (!businessProfileInput[key]) {
        cleanupRequestTempUploads(req);
        return res.status(400).json({ error: `${label} is required for Business Owner registration.` });
      }
    }
  }

  let validatedGnDivisionId = null;
  if (rawGnDivisionId !== undefined && rawGnDivisionId !== null && String(rawGnDivisionId).trim() !== '') {
    if (!isRegSriLanka) {
      cleanupRequestTempUploads(req);
      return res.status(400).json({ error: 'Grama Niladhari Division can only be selected for Sri Lanka registrations.' });
    }
    let gnInfo;
    try {
      gnInfo = resolveGnDivisionInput({ gn_division_id: rawGnDivisionId });
    } catch (err) {
      cleanupRequestTempUploads(req);
      return res.status(400).json({ error: err.message || 'Invalid Grama Niladhari Division selection.' });
    }
    if (gnInfo.row) {
      const sameProvince =
        normalizeProvince(businessProfileInput.province).toLowerCase() ===
        normalizeProvince(gnInfo.row.province).toLowerCase();
      const sameDistrict =
        normalizeDistrict(businessProfileInput.district).toLowerCase() ===
        normalizeDistrict(gnInfo.row.district).toLowerCase();
      const sameDsDivision =
        normalizeDsDivision(businessProfileInput.ds_division, businessProfileInput.district).toLowerCase() ===
        normalizeDsDivision(gnInfo.row.ds_division, gnInfo.row.district).toLowerCase();
      if (!sameProvince || !sameDistrict || !sameDsDivision) {
        cleanupRequestTempUploads(req);
        return res.status(400).json({
          error: 'Selected Grama Niladhari Division does not belong to the selected Province, District, and DS Division.',
        });
      }
      validatedGnDivisionId = gnInfo.row.id;
    }
  }

  const urlCheck = parseGoogleMapsUrl(rawGoogleMapsUrl);
  if (!urlCheck.valid) {
    cleanupRequestTempUploads(req);
    return res.status(400).json({ error: urlCheck.error });
  }
  const coordCheck = parseMapCoordinates(rawLatitude, rawLongitude);
  if (!coordCheck.valid) {
    cleanupRequestTempUploads(req);
    return res.status(400).json({ error: coordCheck.error });
  }
  const finalLatitude = !coordCheck.empty
    ? coordCheck.latitude
    : (urlCheck.coords ? urlCheck.coords.latitude : null);
  const finalLongitude = !coordCheck.empty
    ? coordCheck.longitude
    : (urlCheck.coords ? urlCheck.coords.longitude : null);
  const finalGoogleMapsUrl = urlCheck.url || '';

  const profilePhoto1 = req.files?.profile_photo_1?.[0]?.filename
    ? `/uploads/${req.files.profile_photo_1[0].filename}`
    : '';
  const profilePhoto2 = req.files?.profile_photo_2?.[0]?.filename
    ? `/uploads/${req.files.profile_photo_2[0].filename}`
    : '';
  const profilePhoto3 = req.files?.profile_photo_3?.[0]?.filename
    ? `/uploads/${req.files.profile_photo_3[0].filename}`
    : '';
  const initialPhotoVis = JSON.stringify({ photo_1: false, photo_2: false, photo_3: false });

  let createdUserId = null;
  try {
    db.exec('BEGIN IMMEDIATE');
    const info = db
      .prepare(
        "INSERT INTO users (name, email, password_hash, role, phone, normalized_phone, whatsapp, status) VALUES (?, ?, ?, ?, ?, ?, ?, 'PENDING')"
      )
      .run(
        String(name).trim(),
        normalizedEmail,
        hashPassword(password),
        safeRole,
        phoneCheck.display,
        phoneCheck.normalized,
        String(whatsapp || phoneCheck.display).trim()
      );
    createdUserId = Number(info.lastInsertRowid);

    if (safeRole === 'business_owner') {
      db.prepare(`
        INSERT INTO owner_profiles (
          user_id, business_name, business_type, registration_number,
          business_description, province, district, ds_division, town, gn_division_id,
          latitude, longitude, google_maps_url, address,
          profile_photo_1, profile_photo_2, profile_photo_3, profile_photos_visibility_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        createdUserId,
        businessProfileInput.business_name,
        businessProfileInput.business_type,
        businessProfileInput.registration_number,
        businessProfileInput.business_description,
        businessProfileInput.province,
        businessProfileInput.district,
        businessProfileInput.ds_division,
        businessProfileInput.town,
        validatedGnDivisionId,
        finalLatitude,
        finalLongitude,
        finalGoogleMapsUrl,
        businessProfileInput.address,
        profilePhoto1,
        profilePhoto2,
        profilePhoto3,
        initialPhotoVis
      );
    }
    db.exec('COMMIT');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {}
    cleanupRequestTempUploads(req);
    return res.status(500).json({ error: 'Unable to complete registration safely. Please try again.' });
  }

  const user = db
    .prepare('SELECT id, name, email, role, phone, whatsapp, status, created_at FROM users WHERE id = ?')
    .get(createdUserId);
  const rawOwnerProfile =
    safeRole === 'business_owner'
      ? db
          .prepare(
            `SELECT op.id, op.user_id, op.business_name, op.business_type, op.registration_number, op.business_description,
                    op.province, op.district, op.ds_division, op.town, op.gn_division_id,
                    op.latitude, op.longitude, op.google_maps_url, op.address, op.verification_document,
                    op.profile_photo_1, op.profile_photo_2, op.profile_photo_3, op.profile_photos_visibility_json,
                    op.created_at, op.updated_at,
                    gn.name as _gn_name, gn.gn_code as _gn_code, gn.gn_number as _gn_number
             FROM owner_profiles op
             LEFT JOIN gn_divisions gn ON gn.id = op.gn_division_id
             WHERE op.user_id = ?`
          )
          .get(createdUserId)
      : null;
  const ownerProfile = hydrateOwnerProfile(rawOwnerProfile);

  const contactSummary = [user.email, user.phone].filter(Boolean).join(' • ');
  notifyAdmins(db, {
    type: 'ACCOUNT_STATUS',
    title: 'New User Registration',
    message: `${user.name} (${contactSummary}, ${user.role.replace('_', ' ')}${ownerProfile?.business_name ? ` — ${ownerProfile.business_name}` : ''}) is awaiting approval.`,
    link: '/admin?tab=users',
  });

  res.status(201).json({
    pendingApproval: true,
    message:
      'Registration submitted! Mandatory approval by Admin (Nilanpriya Dissanayaka) is required before you can log in.',
    user,
    ...(ownerProfile ? { ownerProfile } : {}),
  });
});

app.post('/api/auth/login', (req, res) => {
  const { identifier, email, phone, password } = req.body || {};
  const rawIdentifier = String(identifier ?? email ?? phone ?? '').trim();
  if (!rawIdentifier || !password) {
    return res.status(400).json({ error: 'Email or phone number and password are required.' });
  }
  const normalizedInput = rawIdentifier.toLowerCase();
  let row = null;
  if (normalizedInput === 'admin' || normalizedInput === 'admin@trip2u.lk') {
    const envAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    row = envAdminEmail
      ? db.prepare('SELECT * FROM users WHERE email = ?').get(envAdminEmail)
      : db.prepare("SELECT * FROM users WHERE role = 'admin' ORDER BY id ASC LIMIT 1").get();
  } else if (rawIdentifier.includes('@')) {
    row = db.prepare('SELECT * FROM users WHERE LOWER(email) = ?').get(normalizedInput);
  } else {
    const normPhone = normalizeSriLankaPhone(rawIdentifier);
    if (normPhone) {
      row = db
        .prepare('SELECT * FROM users WHERE normalized_phone = ? OR phone = ?')
        .get(normPhone, rawIdentifier);
    } else {
      row = db.prepare('SELECT * FROM users WHERE phone = ?').get(rawIdentifier);
    }
  }
  if (!row || !verifyPassword(password, row.password_hash)) {
    return res.status(401).json({ error: 'Invalid email/phone number or password.' });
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
    session_version: Number(row.session_version ?? 1),
    created_at: row.created_at,
  };
  setSessionCookie(res, user, req);
  res.json({ user });
});

app.post('/api/auth/logout', (req, res) => {
  clearSessionCookie(res, req);
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  res.json({ user: req.user || null });
});

app.patch('/api/auth/profile', requireAuth, (req, res) => {
  const { name, phone, whatsapp } = req.body || {};
  const nextName = String(name ?? req.user.name).trim();
  if (!nextName) {
    return res.status(400).json({ error: 'Name is required.' });
  }
  let nextPhone = String(req.user.phone ?? '').trim();
  let nextNormPhone = normalizeSriLankaPhone(nextPhone);
  if (phone !== undefined) {
    const phoneCheck = normalizeAndValidatePhone(phone);
    if (!phoneCheck.ok) {
      return res.status(400).json({ error: phoneCheck.error });
    }
    const conflict = db
      .prepare('SELECT id FROM users WHERE normalized_phone = ? AND id != ?')
      .get(phoneCheck.normalized, req.user.id);
    if (conflict) {
      return res.status(409).json({ error: 'An account with this phone number already exists.' });
    }
    nextPhone = phoneCheck.display;
    nextNormPhone = phoneCheck.normalized;
  }
  const nextWhatsapp = String(whatsapp ?? req.user.whatsapp ?? '').trim();

  db.prepare('UPDATE users SET name = ?, phone = ?, normalized_phone = ?, whatsapp = ? WHERE id = ?').run(
    nextName,
    nextPhone,
    nextNormPhone,
    nextWhatsapp,
    req.user.id
  );

  const updated = db
    .prepare('SELECT id, name, email, role, phone, whatsapp, status, session_version, created_at FROM users WHERE id = ?')
    .get(req.user.id);
  setSessionCookie(res, updated, req);
  res.json({ user: updated });
});

app.patch('/api/auth/password', requireAuth, (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Current password and new password are required.' });
  }
  if (String(newPassword).length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters.' });
  }
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!row || !verifyPassword(currentPassword, row.password_hash)) {
    return res.status(401).json({ error: 'Current password is incorrect.' });
  }

  db.prepare('UPDATE users SET password_hash = ?, session_version = COALESCE(session_version, 1) + 1 WHERE id = ?').run(
    hashPassword(newPassword),
    req.user.id
  );
  const updated = db
    .prepare('SELECT id, name, email, role, phone, whatsapp, status, session_version, created_at FROM users WHERE id = ?')
    .get(req.user.id);
  setSessionCookie(res, updated, req);
  res.json({ ok: true, message: 'Password updated successfully.' });
});

app.post('/api/auth/forgot-password', async (req, res) => {
  const rawInput = String(req.body?.email || '').trim();
  if (!rawInput) {
    return res.status(400).json({ error: 'Email address is required.' });
  }
  if (!rawInput.includes('@')) {
    return res.status(400).json({
      error:
        'Email password reset is only available for accounts registered with an email address. Users registered without an email cannot receive reset emails — please contact Platform Admin for assistance.',
    });
  }
  const normalizedEmail = rawInput.toLowerCase();

  const clientIp = req.ip || 'unknown';
  const ipOk = checkRateLimit(resetIpBuckets, clientIp, 10);
  const emailOk = checkRateLimit(resetEmailBuckets, normalizedEmail, 4);
  if (!ipOk || !emailOk) {
    return res.status(429).json({ error: 'Too many password reset requests. Please try again in 15 minutes.' });
  }

  const user = db
    .prepare("SELECT id, name, email, status FROM users WHERE LOWER(email) = ? AND IFNULL(email, '') != '' AND status = 'APPROVED'")
    .get(normalizedEmail);

  if (user && user.email) {
    const code = String(crypto.randomInt(100000, 1000000));
    const codeHash = hashResetSecret(user.id, code);
    db.prepare("UPDATE password_reset_tokens SET used_at = datetime('now') WHERE user_id = ? AND used_at IS NULL").run(
      user.id
    );
    db.prepare(`
      INSERT INTO password_reset_tokens (user_id, token_hash, expires_at, attempts)
      VALUES (?, ?, datetime('now', '+15 minutes'), 0)
    `).run(user.id, codeHash);

    if (isSmtpConfigured()) {
      await sendPasswordResetEmail({
        toEmail: user.email,
        userName: user.name,
        code,
        expiresMinutes: 15,
      });
    } else {
      console.warn('[email] SMTP is not configured; password reset code generated but not emailed.');
    }

    notifyAdmins(db, {
      type: 'ACCOUNT_STATUS',
      title: 'Password Reset Requested',
      message: `${user.name} (${user.email}) requested a password reset verification email.`,
      link: '/admin?tab=users',
    });
  }

  res.json({
    ok: true,
    message: 'If an approved account matches that email, a verification code has been sent to your email address.',
  });
});

app.post('/api/auth/reset-password', (req, res) => {
  const { identifier, email, phone, token, code, newPassword, confirmPassword } = req.body || {};
  const rawIdentifier = String(identifier ?? email ?? phone ?? '').trim();
  const rawToken = String(token ?? code ?? '').trim();
  if (!rawIdentifier || !rawToken || !newPassword) {
    return res.status(400).json({ error: 'Email or phone number, verification code/token, and new password are required.' });
  }
  if (confirmPassword !== undefined && String(newPassword) !== String(confirmPassword)) {
    return res.status(400).json({ error: 'New password and confirmation password do not match.' });
  }
  if (String(newPassword).length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters.' });
  }

  const normalizedKey = rawIdentifier.includes('@')
    ? rawIdentifier.toLowerCase()
    : normalizeSriLankaPhone(rawIdentifier) || rawIdentifier;
  const verifyKey = `${req.ip || 'unknown'}:${normalizedKey}`;
  if (!checkRateLimit(resetVerifyBuckets, verifyKey, 12)) {
    return res.status(429).json({ error: 'Too many verification attempts. Please request a new code later.' });
  }

  let user = null;
  if (rawIdentifier.includes('@')) {
    user = db
      .prepare("SELECT id, name, email, phone FROM users WHERE LOWER(email) = ? AND IFNULL(email, '') != '' AND status = 'APPROVED'")
      .get(rawIdentifier.toLowerCase());
  } else {
    const normPhone = normalizeSriLankaPhone(rawIdentifier);
    if (normPhone) {
      user = db
        .prepare("SELECT id, name, email, phone FROM users WHERE (normalized_phone = ? OR phone = ?) AND status = 'APPROVED'")
        .get(normPhone, rawIdentifier);
    }
  }
  if (!user) {
    return res.status(400).json({ error: 'Invalid or expired verification code.' });
  }

  const emailCodeHash = hashResetSecret(user.id, rawToken);
  const legacyHash = hashLegacyResetSecret(rawToken);
  const tokenRow = db
    .prepare(`
      SELECT * FROM password_reset_tokens
      WHERE user_id = ?
        AND (token_hash = ? OR token_hash = ?)
        AND used_at IS NULL
        AND IFNULL(attempts, 0) < 5
        AND expires_at > datetime('now')
      ORDER BY id DESC LIMIT 1
    `)
    .get(user.id, emailCodeHash, legacyHash);

  if (!tokenRow) {
    db.prepare(`
      UPDATE password_reset_tokens
      SET attempts = IFNULL(attempts, 0) + 1,
          used_at = CASE WHEN IFNULL(attempts, 0) + 1 >= 5 THEN datetime('now') ELSE used_at END
      WHERE user_id = ? AND used_at IS NULL AND expires_at > datetime('now')
    `).run(user.id);
    return res.status(400).json({ error: 'Invalid or expired verification code.' });
  }

  db.prepare('UPDATE users SET password_hash = ?, session_version = COALESCE(session_version, 1) + 1 WHERE id = ?').run(
    hashPassword(newPassword),
    user.id
  );
  db.prepare("UPDATE password_reset_tokens SET used_at = datetime('now') WHERE id = ?").run(tokenRow.id);
  createNotification(db, {
    userId: user.id,
    type: 'ACCOUNT_STATUS',
    title: 'Password Reset Completed',
    message: 'Your password was successfully reset and earlier sessions were signed out.',
    link: '/login',
  });
  res.json({ ok: true, message: 'Password reset successful. Please log in with your new password.' });
});

app.post('/api/upload', requireAuth, uploadPhotosMiddleware, (req, res) => {
  const files = req.files || [];
  const urls = files.map((f) => `/uploads/${f.filename}`);
  res.json({ urls });
});

const LISTING_WITH_OWNER_SELECT = `
  SELECT l.*, u.name as owner_name, u.status as _owner_status,
         sc.name as _sub_cat_name,
         gn.name as _gn_name, gn.gn_code as _gn_code, gn.gn_number as _gn_number,
         (
           SELECT COALESCE(json_group_array(json_object('id', lg.id, 'code', lg.code, 'name', lg.name)), '[]')
           FROM listing_languages ll
           JOIN languages lg ON lg.id = ll.language_id
           WHERE ll.listing_id = l.id AND lg.is_active = 1
         ) as _languages_json,
         op.business_name as _op_business_name, op.business_type as _op_business_type,
         op.business_description as _op_business_description, op.province as _op_province,
         op.district as _op_district, op.ds_division as _op_ds_division, op.town as _op_town,
         op.gn_division_id as _op_gn_division_id,
         op.latitude as _op_latitude, op.longitude as _op_longitude, op.google_maps_url as _op_google_maps_url,
         op_gn.name as _op_gn_name, op_gn.gn_code as _op_gn_code, op_gn.gn_number as _op_gn_number,
         op.profile_photo_1 as _op_profile_photo_1, op.profile_photo_2 as _op_profile_photo_2,
         op.profile_photo_3 as _op_profile_photo_3, op.profile_photos_visibility_json as _op_profile_photos_visibility_json,
         op.is_featured as _op_is_featured, op.featured_order as _op_featured_order
  FROM listings l
  LEFT JOIN users u ON u.id = l.owner_id
  LEFT JOIN sub_categories sc ON sc.id = l.sub_category_id
  LEFT JOIN gn_divisions gn ON gn.id = l.gn_division_id
  LEFT JOIN owner_profiles op ON op.user_id = l.owner_id
  LEFT JOIN gn_divisions op_gn ON op_gn.id = op.gn_division_id
`;

function extractListingAndOwnerProfile(row) {
  const ownerStatus = row._owner_status;
  const rawOpForPublic =
    row._op_business_name || row._op_profile_photo_1 || row._op_profile_photo_2 || row._op_profile_photo_3
      ? {
          business_name: row._op_business_name,
          business_type: row._op_business_type,
          business_description: row._op_business_description,
          province: row._op_province,
          district: row._op_district,
          ds_division: row._op_ds_division,
          town: row._op_town,
          gn_division_id: row._op_gn_division_id,
          latitude: row._op_latitude,
          longitude: row._op_longitude,
          google_maps_url: row._op_google_maps_url,
          _gn_name: row._op_gn_name,
          _gn_code: row._op_gn_code,
          _gn_number: row._op_gn_number,
          profile_photo_1: row._op_profile_photo_1,
          profile_photo_2: row._op_profile_photo_2,
          profile_photo_3: row._op_profile_photo_3,
          profile_photos_visibility_json: row._op_profile_photos_visibility_json,
          is_featured: row._op_is_featured,
          featured_order: row._op_featured_order,
        }
      : null;
  const publicOwnerProfile =
    row.status === 'APPROVED'
      ? sanitizeOwnerProfileForPublic(rawOpForPublic, {
          ownerStatus,
          fileExists: uploadedPublicFileExists,
        })
      : null;

  const cleanListingRow = { ...row };
  for (const key of Object.keys(cleanListingRow)) {
    if (key.startsWith('_op_') || key === '_owner_status') {
      delete cleanListingRow[key];
    }
  }
  return { cleanListingRow, publicOwnerProfile };
}

app.get('/api/owner-profiles/featured', (_req, res) => {
  const rows = db
    .prepare(`
      SELECT op.id as profile_id,
             op.user_id as owner_user_id,
             op.business_name,
             op.business_type,
             op.business_description,
             op.province,
             op.district,
             op.ds_division,
             op.town,
             op.gn_division_id,
             op.latitude,
             op.longitude,
             op.google_maps_url,
             gn.name as _gn_name,
             gn.gn_code as _gn_code,
             gn.gn_number as _gn_number,
             op.profile_photo_1,
             op.profile_photo_2,
             op.profile_photo_3,
             op.profile_photos_visibility_json,
             op.is_featured,
             op.featured_order,
             u.status as owner_status,
             u.role as owner_role
      FROM owner_profiles op
      JOIN users u ON u.id = op.user_id
      LEFT JOIN gn_divisions gn ON gn.id = op.gn_division_id
      WHERE u.role = 'business_owner'
        AND u.status = 'APPROVED'
        AND op.is_featured = 1
      ORDER BY op.featured_order ASC, op.updated_at DESC, op.id DESC
    `)
    .all();

  const selectPrimaryApprovedListing = db.prepare(`
    SELECT *
    FROM listings
    WHERE owner_id = ? AND status = 'APPROVED'
    ORDER BY is_featured DESC, rating_avg DESC, id DESC
    LIMIT 1
  `);

  const featuredOwners = [];
  for (const row of rows) {
    const primaryRaw = selectPrimaryApprovedListing.get(row.owner_user_id);
    if (!primaryRaw) continue;

    const sanitizedListing = sanitizeListingForPublic(hydrateListing(primaryRaw));
    const clean = sanitizeOwnerProfileForPublic(row, {
      ownerStatus: row.owner_status,
      ownerRole: row.owner_role,
      fileExists: uploadedPublicFileExists,
    });
    if (!clean) continue;

    const fallbackBusinessType =
      sanitizedListing?.transport_type ||
      (sanitizedListing?.category
        ? String(sanitizedListing.category).replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
        : '');

    const publicCard = {
      id: Number(row.profile_id),
      business_name: clean.business_name || sanitizedListing?.name || '',
      business_type: clean.business_type || fallbackBusinessType,
      ...(clean.business_description || sanitizedListing?.short_description
        ? { business_description: clean.business_description || sanitizedListing.short_description }
        : {}),
      ...(clean.province || sanitizedListing?.province
        ? { province: clean.province || sanitizedListing.province }
        : {}),
      ...(clean.district || sanitizedListing?.district
        ? { district: clean.district || sanitizedListing.district }
        : {}),
      ...(clean.ds_division || sanitizedListing?.ds_division
        ? { ds_division: clean.ds_division || sanitizedListing.ds_division }
        : {}),
      ...(clean.town || sanitizedListing?.town ? { town: clean.town || sanitizedListing.town } : {}),
      verified_photos: clean.verified_photos,
      is_featured: clean.is_featured,
      featured_order: clean.featured_order,
      primary_listing_id: Number(sanitizedListing.id),
    };

    if (!publicCard.business_name && publicCard.verified_photos.length === 0) {
      continue;
    }

    featuredOwners.push(publicCard);
  }

  res.json({ featured_owners: featuredOwners });
});

app.get('/api/listings', (req, res) => {
  const {
    q = '',
    category = '',
    sub_category = '',
    sub_category_id = '',
    transport_type = '',
    language = '',
    languages = '',
    country = '',
    province = '',
    district = '',
    ds_division = '',
    gs_division = '',
    gn_division_id = '',
    town = '',
    listing_id = '',
    featured = '',
    deals = '',
    min_price = '',
    max_price = '',
    sort = 'featured',
  } = req.query;

  const clauses = ["l.status = 'APPROVED'"];
  const params = [];

  if (category && category !== 'all') {
    clauses.push('l.category = ?');
    params.push(String(category).trim());
  }

  const subCatIdRaw = String(sub_category_id || '').trim();
  const subCatRaw = String(sub_category || '').trim();
  if (subCatIdRaw && /^\d+$/.test(subCatIdRaw)) {
    clauses.push('l.sub_category_id = ?');
    params.push(Number(subCatIdRaw));
  } else if (subCatRaw && subCatRaw !== 'all') {
    if (/^\d+$/.test(subCatRaw)) {
      clauses.push('l.sub_category_id = ?');
      params.push(Number(subCatRaw));
    } else {
      clauses.push(
        `(
          l.sub_category_id IN (
            SELECT id FROM sub_categories
            WHERE (? = '' OR ? = 'all' OR main_category = ?)
              AND (LOWER(slug) = LOWER(?) OR LOWER(name) = LOWER(?))
          )
          OR LOWER(IFNULL(l.sub_category, '')) = LOWER(?)
          OR LOWER(IFNULL(l.transport_type, '')) = LOWER(?)
        )`
      );
      const catFilter = String(category || '').trim();
      params.push(catFilter, catFilter, catFilter, subCatRaw, subCatRaw, subCatRaw, subCatRaw);
    }
  }

  if (transport_type && transport_type !== 'all') {
    clauses.push('l.transport_type = ?');
    params.push(String(transport_type).trim());
  }

  const rawLangTokens = []
    .concat(Array.isArray(languages) ? languages : String(languages || '').split(','))
    .concat(Array.isArray(language) ? language : String(language || '').split(','))
    .map((v) => String(v || '').trim())
    .filter((v) => v && v.toLowerCase() !== 'all');

  if (rawLangTokens.length > 0) {
    const langConditions = [];
    const langParams = [];
    for (const token of rawLangTokens) {
      if (/^\d+$/.test(token)) {
        langConditions.push('lg.id = ?');
        langParams.push(Number(token));
      } else {
        langConditions.push('LOWER(lg.code) = LOWER(?) OR LOWER(lg.name) = LOWER(?)');
        langParams.push(token, token);
      }
    }
    clauses.push(
      `EXISTS (
        SELECT 1
        FROM listing_languages ll
        JOIN languages lg ON lg.id = ll.language_id
        WHERE ll.listing_id = l.id
          AND lg.is_active = 1
          AND (${langConditions.join(' OR ')})
      )`
    );
    params.push(...langParams);
  }

  const gnIdRaw = String(gn_division_id || '').trim();
  const gsRaw = String(gs_division || '').trim();
  if (gnIdRaw && /^\d+$/.test(gnIdRaw)) {
    clauses.push('l.gn_division_id = ?');
    params.push(Number(gnIdRaw));
  } else if (gsRaw) {
    if (/^\d+$/.test(gsRaw)) {
      clauses.push('l.gn_division_id = ?');
      params.push(Number(gsRaw));
    } else {
      clauses.push(
        `l.gn_division_id IN (
          SELECT id FROM gn_divisions
          WHERE is_active = 1
            AND (LOWER(gn_code) = LOWER(?) OR LOWER(name) = LOWER(?))
        )`
      );
      params.push(gsRaw, gsRaw);
    }
  }

  if (listing_id) {
    clauses.push('l.id = ?');
    params.push(Number(listing_id));
  }
  if (featured === '1' || featured === 'true') {
    clauses.push('l.is_featured = 1');
  }
  if (deals === '1' || deals === 'true') {
    clauses.push('l.is_deal = 1');
  }

  const parsePriceParam = (raw) => {
    const scalar = Array.isArray(raw) ? raw[raw.length - 1] : raw;
    const str = String(scalar ?? '').trim();
    if (!str) return null;
    const num = Number(str);
    return Number.isFinite(num) && num >= 0 ? num : null;
  };

  const minVal = parsePriceParam(min_price);
  if (minVal !== null) {
    clauses.push('IFNULL(l.price_lkr, 0) >= ?');
    params.push(minVal);
  }
  const maxVal = parsePriceParam(max_price);
  if (maxVal !== null) {
    clauses.push('IFNULL(l.price_lkr, 0) <= ?');
    params.push(maxVal);
  }

  let orderBy = 'l.is_featured DESC, l.rating_avg DESC, l.id DESC';
  if (sort === 'rating') orderBy = 'l.rating_avg DESC, l.review_count DESC';
  else if (sort === 'price_asc') orderBy = 'l.price_lkr ASC, l.rating_avg DESC';
  else if (sort === 'price_desc') orderBy = 'l.price_lkr DESC, l.rating_avg DESC';
  else if (sort === 'newest') orderBy = 'l.id DESC';

  const sql = `
    ${LISTING_WITH_OWNER_SELECT}
    WHERE ${clauses.join(' AND ')}
    ORDER BY ${orderBy}
  `;
  const rows = db.prepare(sql).all(...params);
  let publicListings = rows.map((r) => {
    const { cleanListingRow, publicOwnerProfile } = extractListingAndOwnerProfile(r);
    const out = sanitizeListingForPublic(hydrateListing(cleanListingRow));
    if (publicOwnerProfile) {
      out.owner_profile = publicOwnerProfile;
    }
    return out;
  });

  if (country || province || district || ds_division || town) {
    publicListings = publicListings.filter((item) =>
      matchesLocation(item, { country, province, district, ds_division, town })
    );
  }
  const qNeedle = String(q).trim().toLowerCase();
  if (qNeedle) {
    publicListings = publicListings.filter((item) => {
      const canonLoc = getCanonicalLocation(item);
      const countryCfg = getCountryConfig(item.country);
      const langNames = (item.languages || []).map((lg) => `${lg.name} ${lg.code}`).join(' ');
      return [
        item.name,
        item.short_description,
        item.description,
        item.country,
        countryCfg?.defaultLabel,
        item.province,
        item.district,
        item.ds_division,
        item.town,
        item.gn_division?.name,
        canonLoc.province,
        canonLoc.district,
        canonLoc.ds_division,
        canonLoc.town,
        item.category,
        item.sub_category,
        item.transport_type,
        langNames,
        item.deal_title,
      ]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(qNeedle));
    });
  }

  res.json({ listings: publicListings });
});

app.get('/api/listings/:id', async (req, res) => {
  const id = Number(req.params.id);
  const row = db
    .prepare(`
      ${LISTING_WITH_OWNER_SELECT}
      WHERE l.id = ?
    `)
    .get(id);
  if (!row) {
    return res.status(404).json({ error: 'Listing not found.' });
  }
  const isPrivileged =
    req.user && (req.user.role === 'admin' || req.user.id === row.owner_id);
  if (row.status !== 'APPROVED' && !isPrivileged) {
    return res.status(404).json({ error: 'Listing is not publicly available.' });
  }

  const { cleanListingRow, publicOwnerProfile } = extractListingAndOwnerProfile(row);
  const listingHasExplicitCoords =
    Boolean(parseExplicitCoordinates(cleanListingRow.latitude, cleanListingRow.longitude)) &&
    !isLegacyColomboFallbackListing(cleanListingRow);
  const ownerFallbackCoords =
    publicOwnerProfile?.latitude !== undefined &&
    publicOwnerProfile?.latitude !== null &&
    publicOwnerProfile?.longitude !== undefined &&
    publicOwnerProfile?.longitude !== null
      ? { latitude: publicOwnerProfile.latitude, longitude: publicOwnerProfile.longitude }
      : null;
  const resolvedCoords = listingHasExplicitCoords
    ? await resolveListingCoordinates(cleanListingRow)
    : ownerFallbackCoords || (await resolveListingCoordinates(cleanListingRow));
  cleanListingRow.latitude = resolvedCoords ? resolvedCoords.latitude : null;
  cleanListingRow.longitude = resolvedCoords ? resolvedCoords.longitude : null;

  const reviews = db
    .prepare('SELECT * FROM reviews WHERE listing_id = ? AND IFNULL(is_hidden, 0) = 0 ORDER BY id DESC')
    .all(id);
  const ads = db
    .prepare("SELECT * FROM advertisements WHERE listing_id = ? AND status = 'APPROVED' ORDER BY id DESC")
    .all(id)
    .map(({ admin_notes: _adminNotes, ...ad }) => ad);

  const hydrated = hydrateListing(cleanListingRow);
  const responseListing = row.status === 'APPROVED' ? sanitizeListingForPublic(hydrated) : hydrated;
  if (publicOwnerProfile) {
    responseListing.owner_profile = publicOwnerProfile;
  }

  res.json({
    listing: responseListing,
    reviews,
    advertisements: ads,
    ...(publicOwnerProfile ? { owner_profile: publicOwnerProfile } : {}),
  });
});

app.post('/api/listings/:id/reviews', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const listing = db.prepare("SELECT id, owner_id, name FROM listings WHERE id = ? AND status = 'APPROVED'").get(id);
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
    .prepare('SELECT AVG(rating) as avg_r, COUNT(*) as cnt FROM reviews WHERE listing_id = ? AND IFNULL(is_hidden, 0) = 0')
    .get(id);
  db.prepare('UPDATE listings SET rating_avg = ?, review_count = ? WHERE id = ?').run(
    Number((stats.avg_r || 5).toFixed(1)),
    stats.cnt,
    id
  );

  if (listing.owner_id !== req.user.id) {
    createNotification(db, {
      userId: listing.owner_id,
      type: 'REVIEW',
      title: `New ${rating}★ Review on ${listing.name}`,
      message: `${req.user.name} left a review: "${comment.slice(0, 90)}"`,
      link: `/listing/${id}`,
    });
  }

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
    .prepare("SELECT id, owner_id, name FROM listings WHERE id = ? AND status = 'APPROVED'")
    .get(Number(listing_id));
  if (!listing) {
    return res.status(404).json({ error: 'Approved listing not found for enquiry.' });
  }

  const name = String(customer_name || req.user?.name || '').trim();
  const rawEmail = customer_email === undefined || customer_email === null ? (req.user?.email || '') : customer_email;
  const email = String(rawEmail || '').trim();
  const phone = String(customer_phone || req.user?.phone || '').trim();
  const consent = whatsapp_consent ? 1 : 0;
  const whatsapp = consent ? String(customer_whatsapp || req.user?.whatsapp || phone).trim() : '';

  if (!name || !phone || !String(message || '').trim()) {
    return res.status(400).json({ error: 'Name, phone, and enquiry message are required.' });
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address or leave email blank.' });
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
      consent,
      String(subject || `Enquiry: ${listing.name}`).trim(),
      String(message).trim(),
      String(preferred_date || '').trim(),
      Number(guests || 1)
    );

  createNotification(db, {
    userId: listing.owner_id,
    type: 'ENQUIRY',
    title: `New Enquiry for ${listing.name}`,
    message: `${name} sent an enquiry${preferred_date ? ` for ${preferred_date}` : ''}.`,
    link: '/dashboard/owner?tab=enquiries',
  });
  notifyAdmins(db, {
    type: 'ENQUIRY',
    title: `New Customer Enquiry (#${info.lastInsertRowid})`,
    message: `${name} enquired about ${listing.name}.`,
    link: '/admin?tab=enquiries',
  });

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

  const checkInStr = String(check_in_date).trim();
  const checkOutStr = String(check_out_date || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(checkInStr) || Number.isNaN(new Date(`${checkInStr}T00:00:00Z`).getTime())) {
    return res.status(400).json({ error: 'Check-in / start date must be a valid YYYY-MM-DD date.' });
  }
  const todayStr = new Date().toISOString().slice(0, 10);
  if (checkInStr < todayStr) {
    return res.status(400).json({ error: 'Check-in / start date cannot be in the past.' });
  }
  if (checkOutStr) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(checkOutStr) || Number.isNaN(new Date(`${checkOutStr}T00:00:00Z`).getTime())) {
      return res.status(400).json({ error: 'Check-out / end date must be a valid YYYY-MM-DD date.' });
    }
    if (checkOutStr < checkInStr) {
      return res.status(400).json({ error: 'Check-out / end date cannot be earlier than check-in date.' });
    }
  }

  const guestCount = Math.max(1, Number(guests || 1));
  let nights = 1;
  if (checkOutStr) {
    const d1 = new Date(`${checkInStr}T00:00:00Z`);
    const d2 = new Date(`${checkOutStr}T00:00:00Z`);
    const diff = Math.round((d2 - d1) / (1000 * 60 * 60 * 24));
    if (diff > 0) nights = diff;
  }

  const baseUnit = Number(listing.price_lkr || 0);
  const multiplier = listing.category === 'hotels' || listing.category === 'transport' ? nights : guestCount;
  const discountFactor = listing.is_deal && listing.deal_discount_percent > 0
    ? 1 - listing.deal_discount_percent / 100
    : 1;
  const totalPrice = Math.round(baseUnit * multiplier * discountFactor);

  const consent = whatsapp_consent ? 1 : 0;
  const bookingWhatsapp = consent ? String(customer_whatsapp || req.user.whatsapp || customer_phone || '').trim() : '';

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
      String(customer_email || req.user.email || '').trim(),
      String(customer_phone || req.user.phone || '').trim(),
      bookingWhatsapp,
      consent,
      String(check_in_date).trim(),
      String(check_out_date || '').trim(),
      guestCount,
      totalPrice,
      String(notes || '').trim()
    );

  const saved = db.prepare('SELECT * FROM bookings WHERE id = ?').get(info.lastInsertRowid);
  createNotification(db, {
    userId: listing.owner_id,
    type: 'BOOKING',
    title: `New Booking #${saved.id} — ${listing.name}`,
    message: `${saved.customer_name} booked for ${saved.check_in_date} (${saved.guests} guest(s)).`,
    link: '/dashboard/owner?tab=bookings',
  });
  notifyAdmins(db, {
    type: 'BOOKING',
    title: `New Booking #${saved.id}`,
    message: `${saved.customer_name} booked ${listing.name} for ${saved.check_in_date}.`,
    link: '/admin?tab=bookings',
  });
  createNotification(db, {
    userId: req.user.id,
    type: 'BOOKING',
    title: `Booking #${saved.id} Confirmed`,
    message: `Your reservation at ${listing.name} (${saved.check_in_date}) has been saved.`,
    link: '/dashboard/customer',
  });
  res.status(201).json({ booking: saved });
});

app.patch('/api/bookings/:id/status', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const { status, owner_notes, admin_notes } = req.body || {};
  const allowed = ['CONFIRMED', 'PENDING', 'CANCELLED'];
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: 'Invalid booking status.' });
  }

  const existing = db
    .prepare(`
      SELECT b.*, l.owner_id as listing_owner_id, l.name as listing_name
      FROM bookings b
      JOIN listings l ON l.id = b.listing_id
      WHERE b.id = ?
    `)
    .get(id);

  if (!existing) {
    return res.status(404).json({ error: 'Booking not found.' });
  }

  const isAdmin = req.user.role === 'admin';
  const isOwner = existing.listing_owner_id === req.user.id;
  const isCustomer = existing.customer_id === req.user.id;

  if (!isAdmin && !isOwner && !isCustomer) {
    return res.status(403).json({ error: 'Access denied for this booking.' });
  }
  if (!isAdmin && !isOwner && isCustomer && status !== 'CANCELLED') {
    return res.status(403).json({ error: 'Customers may only cancel their own bookings.' });
  }

  const nextOwnerNotes =
    (isOwner || isAdmin) && owner_notes !== undefined
      ? String(owner_notes || '').trim()
      : existing.owner_notes || '';
  const nextAdminNotes =
    isAdmin && admin_notes !== undefined
      ? String(admin_notes || '').trim()
      : existing.admin_notes || '';

  db.prepare(`
    UPDATE bookings
    SET status = ?, owner_notes = ?, admin_notes = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(status, nextOwnerNotes, nextAdminNotes, id);

  const updated = db.prepare('SELECT * FROM bookings WHERE id = ?').get(id);
  if (req.user.id !== existing.customer_id) {
    createNotification(db, {
      userId: existing.customer_id,
      type: 'BOOKING',
      title: `Booking #${id} ${status}`,
      message: `Your booking for ${existing.listing_name} is now ${status}.${nextOwnerNotes || nextAdminNotes ? ` Note: ${nextOwnerNotes || nextAdminNotes}` : ''}`,
      link: '/dashboard/customer',
    });
  } else if (status === 'CANCELLED') {
    createNotification(db, {
      userId: existing.listing_owner_id,
      type: 'BOOKING',
      title: `Booking #${id} Cancelled by Guest`,
      message: `${existing.customer_name} cancelled their booking for ${existing.listing_name}.`,
      link: '/dashboard/owner?tab=bookings',
    });
  }
  res.json({ booking: updated });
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

  const productEnquiries = db
    .prepare(`
      SELECT pe.*, p.name as product_name, p.price_lkr, p.whatsapp_number as product_whatsapp,
             s.name as shop_name, s.whatsapp_number as shop_whatsapp
      FROM product_enquiries pe
      JOIN products p ON p.id = pe.product_id
      JOIN shops s ON s.id = pe.shop_id
      WHERE pe.customer_id = ? OR LOWER(pe.customer_email) = LOWER(?)
      ORDER BY pe.id DESC
    `)
    .all(req.user.id, req.user.email);

  res.json({ bookings, enquiries, productEnquiries });
});

app.get('/api/customer/favorites', requireAuth, (req, res) => {
  const listings = db
    .prepare(`
      SELECT l.*, u.name as owner_name, f.created_at as favorited_at
      FROM favorites f
      JOIN listings l ON l.id = f.listing_id
      LEFT JOIN users u ON u.id = l.owner_id
      WHERE f.user_id = ? AND f.listing_id IS NOT NULL AND l.status = 'APPROVED'
      ORDER BY f.id DESC
    `)
    .all(req.user.id)
    .map((r) => sanitizeListingForPublic(hydrateListing(r)));

  const products = db
    .prepare(`
      SELECT p.*, s.name as shop_name, s.town as shop_town, s.district as shop_district, f.created_at as favorited_at
      FROM favorites f
      JOIN products p ON p.id = f.product_id
      JOIN shops s ON s.id = p.shop_id
      WHERE f.user_id = ? AND f.product_id IS NOT NULL AND p.status = 'APPROVED' AND s.status = 'APPROVED'
      ORDER BY f.id DESC
    `)
    .all(req.user.id)
    .map(hydrateProduct);

  res.json({
    listings,
    products,
    listingIds: listings.map((l) => l.id),
    productIds: products.map((p) => p.id),
  });
});

app.post('/api/customer/favorites/listing/:id', requireAuth, (req, res) => {
  const listingId = Number(req.params.id);
  const listing = db.prepare("SELECT id FROM listings WHERE id = ? AND status = 'APPROVED'").get(listingId);
  if (!listing) {
    return res.status(404).json({ error: 'Approved listing not found.' });
  }
  db.prepare('INSERT OR IGNORE INTO favorites (user_id, listing_id) VALUES (?, ?)').run(req.user.id, listingId);
  res.status(201).json({ ok: true, listing_id: listingId });
});

app.delete('/api/customer/favorites/listing/:id', requireAuth, (req, res) => {
  const listingId = Number(req.params.id);
  db.prepare('DELETE FROM favorites WHERE user_id = ? AND listing_id = ?').run(req.user.id, listingId);
  res.json({ ok: true, listing_id: listingId });
});

app.post('/api/customer/favorites/product/:id', requireAuth, (req, res) => {
  const productId = Number(req.params.id);
  const product = db
    .prepare("SELECT p.id FROM products p JOIN shops s ON s.id = p.shop_id WHERE p.id = ? AND p.status = 'APPROVED' AND s.status = 'APPROVED'")
    .get(productId);
  if (!product) {
    return res.status(404).json({ error: 'Approved product not found.' });
  }
  db.prepare('INSERT OR IGNORE INTO favorites (user_id, product_id) VALUES (?, ?)').run(req.user.id, productId);
  res.status(201).json({ ok: true, product_id: productId });
});

app.delete('/api/customer/favorites/product/:id', requireAuth, (req, res) => {
  const productId = Number(req.params.id);
  db.prepare('DELETE FROM favorites WHERE user_id = ? AND product_id = ?').run(req.user.id, productId);
  res.json({ ok: true, product_id: productId });
});

app.get('/api/ads/public', (_req, res) => {
  const ads = db
    .prepare(`
      SELECT a.*, l.name as listing_name, l.category as listing_category, l.town as listing_town, l.district as listing_district, l.listing_visibility_json as _l_vis
      FROM advertisements a
      LEFT JOIN listings l ON l.id = a.listing_id
      WHERE a.status = 'APPROVED'
      ORDER BY a.id DESC
    `)
    .all()
    .map(({ admin_notes: _adminNotes, _l_vis, ...ad }) => {
      const vis = parseVisibilityConfig(_l_vis);
      if (vis.business_name === false) delete ad.listing_name;
      if (vis.town === false) delete ad.listing_town;
      if (vis.district === false) delete ad.listing_district;
      return ad;
    });
  res.json({ advertisements: ads });
});

app.get('/api/owner/profile', requireRole('business_owner', 'admin'), (req, res) => {
  const profile = db
    .prepare(
      `SELECT op.id, op.user_id, op.business_name, op.business_type, op.registration_number, op.business_description,
              op.province, op.district, op.ds_division, op.town, op.gn_division_id,
              op.latitude, op.longitude, op.google_maps_url, op.address, op.verification_document,
              op.profile_photo_1, op.profile_photo_2, op.profile_photo_3, op.profile_photos_visibility_json,
              op.is_featured, op.featured_order, op.created_at, op.updated_at,
              gn.name as _gn_name, gn.gn_code as _gn_code, gn.gn_number as _gn_number
       FROM owner_profiles op
       LEFT JOIN gn_divisions gn ON gn.id = op.gn_division_id
       WHERE op.user_id = ?`
    )
    .get(req.user.id);
  res.json({ profile: hydrateOwnerProfile(profile) });
});

app.post('/api/owner/profile/photos', requireRole('business_owner', 'admin'), uploadOwnerProfilePhotoMiddleware, (req, res) => {
  const body = req.body || {};

  // Owners must never submit or alter visibility flags
  const forbiddenVisKeys = [
    'visibility',
    'profile_photos_visibility',
    'profile_photos_visibility_json',
    'photo_1_visible',
    'photo_2_visible',
    'photo_3_visible',
  ];
  const hasForbiddenVis =
    forbiddenVisKeys.some((k) => body[k] !== undefined) ||
    OWNER_PROFILE_PHOTO_SLOTS.some((slotKey) => body[slotKey] !== undefined && typeof body[slotKey] !== 'object');
  if (hasForbiddenVis && req.user.role !== 'admin') {
    cleanupRequestTempUploads(req);
    return res.status(403).json({ error: 'Only Admin can control Business Profile Photo visibility.' });
  }

  // Owners cannot target another owner's profile
  const requestedUserId = body.user_id ?? body.owner_id ?? body.target_user_id;
  if (requestedUserId !== undefined && Number(requestedUserId) !== req.user.id && req.user.role !== 'admin') {
    cleanupRequestTempUploads(req);
    return res.status(403).json({ error: 'Access denied. You can only modify your own Business Profile Photos.' });
  }

  const targetUserId = req.user.role === 'admin' && requestedUserId ? Number(requestedUserId) : req.user.id;
  if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
    cleanupRequestTempUploads(req);
    return res.status(400).json({ error: 'Invalid target user ID.' });
  }

  const targetUser = db.prepare('SELECT id, name, email, role FROM users WHERE id = ?').get(targetUserId);
  if (!targetUser) {
    cleanupRequestTempUploads(req);
    return res.status(404).json({ error: 'Target user not found.' });
  }
  if (targetUser.role !== 'business_owner') {
    cleanupRequestTempUploads(req);
    return res.status(403).json({ error: 'Business Profile Photos apply only to Business Owner accounts.' });
  }

  const updatesBySlot = {};
  const singleFile = req.files?.photo?.[0];
  if (singleFile) {
    const slotStr = String(body.slot || '').trim();
    if (!['1', '2', '3'].includes(slotStr)) {
      cleanupRequestTempUploads(req);
      return res.status(400).json({ error: 'Invalid photo slot. Slot must be 1, 2, or 3.' });
    }
    updatesBySlot[slotStr] = `/uploads/${singleFile.filename}`;
  }

  for (const slotNum of ['1', '2', '3']) {
    const f = req.files?.[`profile_photo_${slotNum}`]?.[0];
    if (f) {
      updatesBySlot[slotNum] = `/uploads/${f.filename}`;
    }
  }

  const slotKeysToUpdate = Object.keys(updatesBySlot);
  if (slotKeysToUpdate.length === 0) {
    cleanupRequestTempUploads(req);
    return res.status(400).json({ error: 'Please select a valid JPG, JPEG, PNG, or WEBP photo (slot 1, 2, or 3).' });
  }

  let existingProfile = db
    .prepare('SELECT * FROM owner_profiles WHERE user_id = ?')
    .get(targetUserId);

  const oldPathsToClean = [];
  try {
    db.exec('BEGIN IMMEDIATE');
    if (!existingProfile) {
      db.prepare(
        "INSERT INTO owner_profiles (user_id, business_name, profile_photos_visibility_json) VALUES (?, ?, '{\"photo_1\":false,\"photo_2\":false,\"photo_3\":false}')"
      ).run(targetUserId, targetUser.name || '');
      existingProfile = db.prepare('SELECT * FROM owner_profiles WHERE user_id = ?').get(targetUserId);
    }

    const nextVis = parseOwnerPhotosVisibility(existingProfile.profile_photos_visibility_json);
    const nextPhoto1 = updatesBySlot['1'] || existingProfile.profile_photo_1 || '';
    const nextPhoto2 = updatesBySlot['2'] || existingProfile.profile_photo_2 || '';
    const nextPhoto3 = updatesBySlot['3'] || existingProfile.profile_photo_3 || '';

    for (const slotNum of slotKeysToUpdate) {
      nextVis[`photo_${slotNum}`] = false; // Automatically reset replaced/new slot to HIDDEN
      const prevUrl = existingProfile[`profile_photo_${slotNum}`];
      if (prevUrl && String(prevUrl).startsWith('/uploads/owner-profile-')) {
        oldPathsToClean.push(path.join(UPLOADS_DIR, path.basename(prevUrl)));
      }
    }

    db.prepare(`
      UPDATE owner_profiles
      SET profile_photo_1 = ?,
          profile_photo_2 = ?,
          profile_photo_3 = ?,
          profile_photos_visibility_json = ?,
          updated_at = datetime('now')
      WHERE user_id = ?
    `).run(nextPhoto1, nextPhoto2, nextPhoto3, JSON.stringify(nextVis), targetUserId);
    db.exec('COMMIT');
  } catch {
    try {
      db.exec('ROLLBACK');
    } catch {}
    cleanupRequestTempUploads(req);
    return res.status(500).json({ error: 'Unable to update Business Profile Photos safely.' });
  }

  for (const oldPath of oldPathsToClean) {
    try {
      if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
    } catch {}
  }

  const updated = db
    .prepare(
      `SELECT op.id, op.user_id, op.business_name, op.business_type, op.registration_number, op.business_description,
              op.province, op.district, op.ds_division, op.town, op.gn_division_id,
              op.latitude, op.longitude, op.google_maps_url, op.address, op.verification_document,
              op.profile_photo_1, op.profile_photo_2, op.profile_photo_3, op.profile_photos_visibility_json,
              op.created_at, op.updated_at,
              gn.name as _gn_name, gn.gn_code as _gn_code, gn.gn_number as _gn_number
       FROM owner_profiles op
       LEFT JOIN gn_divisions gn ON gn.id = op.gn_division_id
       WHERE op.user_id = ?`
    )
    .get(targetUserId);

  notifyAdmins(db, {
    type: 'ACCOUNT_STATUS',
    title: 'Business Profile Photo Submitted',
    message: `${targetUser.name} uploaded/updated Business Profile Photo ${slotKeysToUpdate.join(', ')}. Review and set SHOW/HIDE in Admin Users.`,
    link: '/admin?tab=users',
  });

  res.json({
    profile: hydrateOwnerProfile(updated),
    message: `Business Profile Photo ${slotKeysToUpdate.join(', ')} uploaded. Status set to Hidden until Admin sets SHOW.`,
  });
});

app.get('/api/owner/listings', requireRole('business_owner', 'admin'), (req, res) => {
  const rows = db
    .prepare(
      `SELECT l.*, sc.name as _sub_cat_name, gn.name as _gn_name, gn.gn_code as _gn_code, gn.gn_number as _gn_number,
              (
                SELECT COALESCE(json_group_array(json_object('id', lg.id, 'code', lg.code, 'name', lg.name)), '[]')
                FROM listing_languages ll
                JOIN languages lg ON lg.id = ll.language_id
                WHERE ll.listing_id = l.id AND lg.is_active = 1
              ) as _languages_json
       FROM listings l
       LEFT JOIN sub_categories sc ON sc.id = l.sub_category_id
       LEFT JOIN gn_divisions gn ON gn.id = l.gn_division_id
       WHERE l.owner_id = ?
       ORDER BY l.id DESC`
    )
    .all(req.user.id);
  res.json({ listings: rows.map(hydrateListing) });
});

function resolveSubCategoryInput(category, body, allowInactiveId = null) {
  const rawId = body?.sub_category_id;
  const rawName = String(body?.sub_category || '').trim();
  if (rawId !== undefined && rawId !== null && String(rawId).trim() !== '') {
    const idNum = Number(rawId);
    if (!Number.isInteger(idNum) || idNum <= 0) {
      throw new Error('Invalid sub-category selection.');
    }
    const row = db
      .prepare('SELECT id, main_category, name, is_active FROM sub_categories WHERE id = ?')
      .get(idNum);
    if (!row || row.main_category !== category) {
      throw new Error('Selected sub-category does not belong to the chosen Main Category.');
    }
    if (!row.is_active && Number(allowInactiveId) !== row.id) {
      throw new Error('Selected sub-category is disabled.');
    }
    return { sub_category_id: row.id, sub_category: row.name };
  }
  if (rawName) {
    const row = db
      .prepare(
        `SELECT id, main_category, name, is_active FROM sub_categories
         WHERE main_category = ? AND (LOWER(name) = LOWER(?) OR LOWER(slug) = LOWER(?))
         LIMIT 1`
      )
      .get(category, rawName, rawName);
    if (row) {
      if (!row.is_active && Number(allowInactiveId) !== row.id) {
        throw new Error('Selected sub-category is disabled.');
      }
      return { sub_category_id: row.id, sub_category: row.name };
    }
    if (category === 'transport' && ALLOWED_TRANSPORT_TYPES.has(rawName)) {
      return { sub_category_id: null, sub_category: rawName };
    }
    throw new Error('Selected sub-category is invalid for this Main Category.');
  }
  return { sub_category_id: null, sub_category: null };
}

function resolveLanguageIdsInput(body) {
  if (body?.language_ids === undefined && body?.languages === undefined) {
    return null; // Not specified (keep existing on PATCH, empty on POST)
  }
  const rawTokens = []
    .concat(Array.isArray(body.language_ids) ? body.language_ids : [])
    .concat(Array.isArray(body.languages) ? body.languages : typeof body.languages === 'string' ? body.languages.split(',') : []);

  const allActive = db
    .prepare('SELECT id, code, name FROM languages WHERE is_active = 1')
    .all();
  const byId = new Map(allActive.map((l) => [String(l.id), l.id]));
  const byCode = new Map(allActive.map((l) => [l.code.toLowerCase(), l.id]));
  const byName = new Map(allActive.map((l) => [l.name.toLowerCase(), l.id]));

  const resolvedIds = new Set();
  for (const item of rawTokens) {
    if (item && typeof item === 'object') {
      const idKey = String(item.id ?? '').trim();
      const codeKey = String(item.code ?? '').trim().toLowerCase();
      const nameKey = String(item.name ?? '').trim().toLowerCase();
      if (byId.has(idKey)) resolvedIds.add(byId.get(idKey));
      else if (byCode.has(codeKey)) resolvedIds.add(byCode.get(codeKey));
      else if (byName.has(nameKey)) resolvedIds.add(byName.get(nameKey));
      continue;
    }
    const token = String(item ?? '').trim();
    if (!token) continue;
    if (byId.has(token)) resolvedIds.add(byId.get(token));
    else if (byCode.has(token.toLowerCase())) resolvedIds.add(byCode.get(token.toLowerCase()));
    else if (byName.has(token.toLowerCase())) resolvedIds.add(byName.get(token.toLowerCase()));
    else throw new Error(`Unknown or inactive language: "${token}".`);
  }
  return Array.from(resolvedIds);
}

function syncListingLanguages(listingId, languageIds) {
  if (!Array.isArray(languageIds)) return;
  db.prepare('DELETE FROM listing_languages WHERE listing_id = ?').run(listingId);
  const insert = db.prepare('INSERT OR IGNORE INTO listing_languages (listing_id, language_id) VALUES (?, ?)');
  for (const langId of languageIds) {
    insert.run(listingId, langId);
  }
}

function resolveGnDivisionInput(body) {
  const rawId = body?.gn_division_id;
  if (rawId === undefined) return { provided: false, row: null };
  if (rawId === null || String(rawId).trim() === '') return { provided: true, row: null };
  const idNum = Number(rawId);
  if (!Number.isInteger(idNum) || idNum <= 0) {
    throw new Error('Invalid GS Division selection.');
  }
  const row = db
    .prepare('SELECT id, gn_code, gn_number, name, province, district, ds_division FROM gn_divisions WHERE id = ? AND is_active = 1')
    .get(idNum);
  if (!row) {
    throw new Error('Selected GS Division was not found or is inactive.');
  }
  return { provided: true, row };
}

const ALLOWED_LISTING_CATEGORIES = new Set(['hotels', 'restaurants', 'things-to-do', 'attractions', 'transport', 'tours']);
const ALLOWED_TRANSPORT_TYPES = new Set([
  'Bike Rentals',
  'Car Rentals',
  'Van Rentals',
  'Driver Services',
  'Airport Transfers',
  'Tourist Transport',
  'Private Vehicles',
]);

function parseAndValidateVehicleSpecs(body, transportType, requireFields = true) {
  let rawSpecs = body.vehicle_specs;
  if (rawSpecs === undefined && body.vehicle_specs_json !== undefined) {
    if (typeof body.vehicle_specs_json === 'string') {
      const trimmed = body.vehicle_specs_json.trim();
      try {
        rawSpecs = trimmed ? JSON.parse(trimmed) : {};
      } catch {
        throw new Error('vehicle_specs_json must be valid JSON.');
      }
    } else if (body.vehicle_specs_json && typeof body.vehicle_specs_json === 'object') {
      rawSpecs = body.vehicle_specs_json;
    } else {
      throw new Error('vehicle_specs_json must be valid JSON.');
    }
  }

  if (rawSpecs === undefined || rawSpecs === null) {
    if (requireFields) {
      throw new Error('Vehicle specifications are required for Transport / Van Rental listings.');
    }
    return {};
  }

  if (typeof rawSpecs !== 'object' || Array.isArray(rawSpecs)) {
    throw new Error('Vehicle specifications must be a valid JSON object.');
  }

  const brand = String(rawSpecs.brand || '').trim();
  const model = String(rawSpecs.model || '').trim();
  const yearRaw = String(rawSpecs.year ?? '').trim();
  const fuelType = String(rawSpecs.fuel_type || '').trim();
  const transmission = String(rawSpecs.transmission || '').trim();
  const seatsNum = rawSpecs.seating_capacity === '' || rawSpecs.seating_capacity === undefined ? NaN : Number(rawSpecs.seating_capacity);
  const luggage = String(rawSpecs.luggage_capacity || '').trim();
  const isBike = transportType === 'Bike Rentals';

  if (requireFields) {
    if (!brand) throw new Error('Vehicle Brand is required.');
    if (!model) throw new Error('Vehicle / Van Model is required.');
    if (!Number.isInteger(seatsNum) || seatsNum < 1 || seatsNum > 80) {
      throw new Error('Seating Capacity must be a valid whole number (1 or more).');
    }
    if (!fuelType) throw new Error('Fuel Type is required.');
    if (!transmission) throw new Error('Transmission is required.');
  } else if (yearRaw && !/^\d{4}$/.test(yearRaw)) {
    throw new Error('Vehicle Year must be a 4-digit year (e.g., 2022).');
  }

  if (yearRaw && !/^\d{4}$/.test(yearRaw)) {
    throw new Error('Vehicle Year must be a 4-digit year (e.g., 2022).');
  }

  const cleaned = {
    vehicle_type: transportType,
    ...(brand ? { brand } : {}),
    ...(model ? { model } : {}),
    ...(yearRaw ? { year: yearRaw } : {}),
    ...(Number.isInteger(seatsNum) && seatsNum >= 1 ? { seating_capacity: seatsNum } : {}),
    ...(fuelType ? { fuel_type: fuelType } : {}),
    ...(transmission ? { transmission } : {}),
  };

  if (!isBike) {
    cleaned.air_conditioning = Boolean(rawSpecs.air_conditioning);
    cleaned.driver_included = Boolean(rawSpecs.driver_included);
    cleaned.self_drive = Boolean(rawSpecs.self_drive);
    if (luggage) cleaned.luggage_capacity = luggage;
  } else {
    cleaned.driver_included = Boolean(rawSpecs.driver_included);
    cleaned.self_drive = rawSpecs.self_drive === undefined ? true : Boolean(rawSpecs.self_drive);
  }

  return cleaned;
}

app.post('/api/owner/listings', requireRole('business_owner', 'admin'), async (req, res) => {
  const body = req.body || {};

  const effectiveCountry = normalizeCountry(body.country, DEFAULT_COUNTRY_CODE);
  if (!SUPPORTED_COUNTRY_CODES.has(effectiveCountry)) {
    return res.status(400).json({ error: 'Unsupported destination country.' });
  }
  const isSriLanka = effectiveCountry === DEFAULT_COUNTRY_CODE;

  let gnInfo = { provided: false, row: null };
  let subCatResolved;
  let languageIds;
  try {
    if (isSriLanka) {
      gnInfo = resolveGnDivisionInput(body);
    }
    languageIds = resolveLanguageIdsInput(body);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }

  const category = String(body.category || '').trim();
  if (!ALLOWED_LISTING_CATEGORIES.has(category)) {
    return res.status(400).json({ error: 'Invalid listing category.' });
  }

  try {
    subCatResolved = resolveSubCategoryInput(category, body);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }

  const effectiveProvince = String(body.province || (isSriLanka ? gnInfo.row?.province : '') || '').trim();
  const effectiveDistrict = String(body.district || (isSriLanka ? gnInfo.row?.district : '') || '').trim();
  const effectiveDs = String(body.ds_division || (isSriLanka ? gnInfo.row?.ds_division : '') || '').trim();
  const effectiveTown = String(body.town || (isSriLanka ? gnInfo.row?.name : '') || '').trim();

  const requiredChecks = [
    ['name', body.name],
    ['short_description', body.short_description],
    ['description', body.description],
    ['province', effectiveProvince],
    ['district', effectiveDistrict],
    ...(isSriLanka ? [['ds_division', effectiveDs]] : []),
    ['town', effectiveTown],
    ['address', body.address],
    ['contact_phone', body.contact_phone],
    ['whatsapp_number', body.whatsapp_number],
  ];
  for (const [field, val] of requiredChecks) {
    if (!String(val || '').trim()) {
      return res.status(400).json({ error: `Field "${field}" is required.` });
    }
  }

  const NON_VEHICLE_TRANSPORT_SUBS = new Set(['guide only', 'driver only']);
  const transportType = category === 'transport'
    ? String(body.transport_type || subCatResolved.sub_category || '').trim() || null
    : null;
  if (category === 'transport' && !ALLOWED_TRANSPORT_TYPES.has(transportType) && !subCatResolved.sub_category) {
    return res.status(400).json({ error: 'A valid Transport Sub-Category is required for Transport listings.' });
  }

  let vehicleSpecs = {};
  if (category === 'transport') {
    const hasIncomingSpecs = body.vehicle_specs !== undefined || body.vehicle_specs_json !== undefined;
    const isExemptSub = NON_VEHICLE_TRANSPORT_SUBS.has(String(transportType || '').toLowerCase());
    const requireSpecs = ALLOWED_TRANSPORT_TYPES.has(transportType) || (!isExemptSub && hasIncomingSpecs);
    try {
      if (requireSpecs || hasIncomingSpecs) {
        vehicleSpecs = parseAndValidateVehicleSpecs(body, transportType, requireSpecs);
      }
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }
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

  const locationPayload = {
    country: effectiveCountry,
    province: effectiveProvince,
    district: effectiveDistrict,
    ds_division: effectiveDs,
    town: effectiveTown,
    address: String(body.address).trim(),
    latitude: body.latitude,
    longitude: body.longitude,
  };
  const resolvedCoords = await resolveListingCoordinates(locationPayload);

  let createdId;
  db.exec('BEGIN IMMEDIATE;');
  try {
    const info = db
      .prepare(`
        INSERT INTO listings (
          owner_id, name, category, sub_category_id, sub_category, transport_type,
          short_description, description,
          country, province, district, ds_division, town, gn_division_id, address,
          latitude, longitude, facilities_json, price_lkr, price_unit, bookable,
          availability, contact_phone, contact_email, whatsapp_number, website_url, images_json,
          vehicle_specs_json, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')
      `)
      .run(
        req.user.id,
        String(body.name).trim(),
        category,
        subCatResolved.sub_category_id,
        subCatResolved.sub_category,
        transportType,
        String(body.short_description).trim(),
        String(body.description).trim(),
        locationPayload.country,
        locationPayload.province,
        locationPayload.district,
        locationPayload.ds_division,
        locationPayload.town,
        isSriLanka && gnInfo.row ? gnInfo.row.id : null,
        locationPayload.address,
        resolvedCoords ? resolvedCoords.latitude : null,
        resolvedCoords ? resolvedCoords.longitude : null,
        JSON.stringify(facilities),
        Number(body.price_lkr || 0),
        String(body.price_unit || (category === 'transport' ? 'per day' : 'per night')).trim(),
        body.bookable === false ? 0 : 1,
        String(body.availability || 'Available Daily').trim(),
        String(body.contact_phone).trim(),
        String(body.contact_email || req.user.email || '').trim(),
        String(body.whatsapp_number).trim(),
        websiteUrl,
        JSON.stringify(images),
        JSON.stringify(vehicleSpecs)
      );
    createdId = info.lastInsertRowid;
    if (Array.isArray(languageIds)) {
      syncListingLanguages(createdId, languageIds);
    }
    db.exec('COMMIT;');
  } catch (err) {
    try {
      db.exec('ROLLBACK;');
    } catch {}
    return res.status(500).json({ error: 'Unable to save listing cleanly.' });
  }

  const created = db
    .prepare(
      `SELECT l.*, sc.name as _sub_cat_name, gn.name as _gn_name, gn.gn_code as _gn_code, gn.gn_number as _gn_number
       FROM listings l
       LEFT JOIN sub_categories sc ON sc.id = l.sub_category_id
       LEFT JOIN gn_divisions gn ON gn.id = l.gn_division_id
       WHERE l.id = ?`
    )
    .get(createdId);
  notifyAdmins(db, {
    type: 'LISTING_STATUS',
    title: 'New Business Listing Submitted',
    message: `"${created.name}" (${created._sub_cat_name || created.transport_type || created.category}) is awaiting Admin approval.`,
    link: '/admin?tab=pending-listings',
  });
  res.status(201).json({ listing: hydrateListing(created) });
});

app.patch('/api/owner/listings/:id', requireRole('business_owner', 'admin'), async (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM listings WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Listing not found.' });
  }
  if (req.user.role !== 'admin' && existing.owner_id !== req.user.id) {
    return res.status(403).json({ error: 'You can only edit your own listings.' });
  }

  const body = req.body || {};
  const category = String(body.category || '').trim();
  if (!ALLOWED_LISTING_CATEGORIES.has(category)) {
    return res.status(400).json({ error: 'Invalid listing category.' });
  }

  const nextCountry = normalizeCountry(body.country, existing.country || DEFAULT_COUNTRY_CODE);
  if (!SUPPORTED_COUNTRY_CODES.has(nextCountry)) {
    return res.status(400).json({ error: 'Unsupported destination country.' });
  }
  const isSriLanka = nextCountry === DEFAULT_COUNTRY_CODE;

  let gnInfo = { provided: false, row: null };
  let subCatResolved;
  let languageIds;
  try {
    if (isSriLanka) {
      gnInfo = resolveGnDivisionInput(body);
    }
    subCatResolved = resolveSubCategoryInput(category, body, existing.sub_category_id);
    languageIds = resolveLanguageIdsInput(body);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }

  const nextGnId = isSriLanka
    ? (gnInfo.provided ? (gnInfo.row ? gnInfo.row.id : null) : (existing.gn_division_id ?? null))
    : null;
  const nextProvince = String(body.province || (isSriLanka ? gnInfo.row?.province : '') || '').trim();
  const nextDistrict = String(body.district || (isSriLanka ? gnInfo.row?.district : '') || '').trim();
  const nextDsDivision = String(body.ds_division || (isSriLanka ? gnInfo.row?.ds_division : '') || '').trim();
  const nextTown = String(body.town || (isSriLanka ? gnInfo.row?.name : '') || (gnInfo.provided ? '' : existing.town) || '').trim();
  const nextAddress = String(body.address || '').trim();

  const requiredChecks = [
    ['name', body.name],
    ['short_description', body.short_description],
    ['description', body.description],
    ['province', nextProvince],
    ['district', nextDistrict],
    ...(isSriLanka ? [['ds_division', nextDsDivision]] : []),
    ['town', nextTown],
    ['address', nextAddress],
    ['contact_phone', body.contact_phone],
    ['whatsapp_number', body.whatsapp_number],
  ];
  for (const [field, val] of requiredChecks) {
    if (!String(val || '').trim()) {
      return res.status(400).json({ error: `Field "${field}" is required.` });
    }
  }

  const NON_VEHICLE_TRANSPORT_SUBS = new Set(['guide only', 'driver only']);
  const transportType = category === 'transport'
    ? String(body.transport_type || subCatResolved.sub_category || existing.transport_type || '').trim() || null
    : null;
  if (category === 'transport' && !ALLOWED_TRANSPORT_TYPES.has(transportType) && !subCatResolved.sub_category) {
    return res.status(400).json({ error: 'A valid Transport Sub-Category is required for Transport listings.' });
  }

  let existingSpecs = {};
  try {
    const parsed = JSON.parse(existing.vehicle_specs_json || '{}');
    existingSpecs = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    existingSpecs = {};
  }

  let vehicleSpecs = {};
  if (category === 'transport') {
    const hasIncomingSpecs = body.vehicle_specs !== undefined || body.vehicle_specs_json !== undefined;
    const isExemptSub = NON_VEHICLE_TRANSPORT_SUBS.has(String(transportType || '').toLowerCase());
    const shouldRequireSpecs = !isExemptSub && (hasIncomingSpecs || (ALLOWED_TRANSPORT_TYPES.has(transportType) && Object.keys(existingSpecs).length > 0));
    try {
      vehicleSpecs = hasIncomingSpecs
        ? parseAndValidateVehicleSpecs(body, transportType, shouldRequireSpecs)
        : existingSpecs;
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }
  }

  let existingImages = [];
  try {
    existingImages = JSON.parse(existing.images_json || '[]');
  } catch {
    existingImages = [];
  }
  const images = Array.isArray(body.images) && body.images.length > 0
    ? body.images
    : existingImages.length > 0
      ? existingImages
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

  const locationChanged =
    nextCountry !== String(existing.country || DEFAULT_COUNTRY_CODE) ||
    nextProvince !== String(existing.province || '').trim() ||
    nextDistrict !== String(existing.district || '').trim() ||
    nextDsDivision !== String(existing.ds_division || '').trim() ||
    nextTown !== String(existing.town || '').trim() ||
    nextAddress !== String(existing.address || '').trim();

  const explicitCoords = parseExplicitCoordinates(body.latitude, body.longitude);
  const existingCoords = parseExplicitCoordinates(existing.latitude, existing.longitude);
  let nextLat = existingCoords ? existingCoords.latitude : null;
  let nextLon = existingCoords ? existingCoords.longitude : null;

  if (explicitCoords) {
    nextLat = explicitCoords.latitude;
    nextLon = explicitCoords.longitude;
  } else if (locationChanged || !existingCoords || isLegacyColomboFallbackListing(existing)) {
    const resolvedCoords = await resolveListingCoordinates({
      country: nextCountry,
      province: nextProvince,
      district: nextDistrict,
      ds_division: nextDsDivision,
      town: nextTown,
      address: nextAddress,
    });
    nextLat = resolvedCoords ? resolvedCoords.latitude : null;
    nextLon = resolvedCoords ? resolvedCoords.longitude : null;
  }

  db.exec('BEGIN IMMEDIATE;');
  try {
    db.prepare(`
      UPDATE listings
      SET name = ?, category = ?, sub_category_id = ?, sub_category = ?, transport_type = ?,
          short_description = ?, description = ?,
          country = ?, province = ?, district = ?, ds_division = ?, town = ?, gn_division_id = ?, address = ?,
          latitude = ?, longitude = ?,
          facilities_json = ?, price_lkr = ?, price_unit = ?, bookable = ?,
          availability = ?, contact_phone = ?, contact_email = ?, whatsapp_number = ?,
          website_url = ?, images_json = ?, vehicle_specs_json = ?, status = 'PENDING', updated_at = datetime('now')
      WHERE id = ?
    `).run(
      String(body.name).trim(),
      category,
      subCatResolved.sub_category_id,
      subCatResolved.sub_category,
      transportType,
      String(body.short_description).trim(),
      String(body.description).trim(),
      nextCountry,
      nextProvince,
      nextDistrict,
      nextDsDivision,
      nextTown,
      nextGnId,
      nextAddress,
      nextLat,
      nextLon,
      JSON.stringify(facilities),
      Number(body.price_lkr || 0),
      String(body.price_unit || (category === 'transport' ? 'per day' : 'per night')).trim(),
      body.bookable === false ? 0 : 1,
      String(body.availability || 'Available Daily').trim(),
      String(body.contact_phone).trim(),
      String(body.contact_email || req.user.email || '').trim(),
      String(body.whatsapp_number).trim(),
      websiteUrl,
      JSON.stringify(images),
      JSON.stringify(vehicleSpecs),
      id
    );
    if (Array.isArray(languageIds)) {
      syncListingLanguages(id, languageIds);
    }
    db.exec('COMMIT;');
  } catch (err) {
    try {
      db.exec('ROLLBACK;');
    } catch {}
    return res.status(500).json({ error: 'Unable to update listing cleanly.' });
  }

  const updated = db
    .prepare(
      `SELECT l.*, sc.name as _sub_cat_name, gn.name as _gn_name, gn.gn_code as _gn_code, gn.gn_number as _gn_number
       FROM listings l
       LEFT JOIN sub_categories sc ON sc.id = l.sub_category_id
       LEFT JOIN gn_divisions gn ON gn.id = l.gn_division_id
       WHERE l.id = ?`
    )
    .get(id);
  notifyAdmins(db, {
    type: 'LISTING_STATUS',
    title: 'Listing Resubmitted for Review',
    message: `"${updated.name}" was edited by ${req.user.name} and requires re-approval.`,
    link: '/admin?tab=pending-listings',
  });
  res.json({ listing: hydrateListing(updated) });
});

app.get('/api/owner/bookings', requireRole('business_owner', 'admin'), (req, res) => {
  const bookings = db
    .prepare(`
      SELECT b.*, l.name as listing_name, l.category as listing_category, l.town as listing_town, l.district as listing_district
      FROM bookings b
      JOIN listings l ON l.id = b.listing_id
      WHERE l.owner_id = ?
      ORDER BY b.id DESC
    `)
    .all(req.user.id)
    .map(maskWhatsAppByConsent);
  res.json({ bookings });
});

app.get('/api/owner/enquiries', requireRole('business_owner', 'admin'), (req, res) => {
  const enquiries = db
    .prepare(`
      SELECT e.*, l.name as listing_name, l.category as listing_category, l.town as listing_town
      FROM enquiries e
      JOIN listings l ON l.id = e.listing_id
      WHERE l.owner_id = ?
      ORDER BY e.id DESC
    `)
    .all(req.user.id)
    .map(maskWhatsAppByConsent);
  res.json({ enquiries });
});

app.patch('/api/owner/enquiries/:id/status', requireRole('business_owner', 'admin'), (req, res) => {
  const id = Number(req.params.id);
  const { status, admin_notes } = req.body || {};
  const allowed = ['NEW', 'CONTACTED', 'RESOLVED'];
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: 'Invalid enquiry status.' });
  }
  const existing = db
    .prepare(`
      SELECT e.*, l.owner_id as listing_owner_id
      FROM enquiries e
      JOIN listings l ON l.id = e.listing_id
      WHERE e.id = ?
    `)
    .get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Enquiry not found.' });
  }
  if (req.user.role !== 'admin' && existing.listing_owner_id !== req.user.id) {
    return res.status(403).json({ error: 'You can only update enquiries for your own listings.' });
  }

  db.prepare('UPDATE enquiries SET status = ?, admin_notes = ? WHERE id = ?').run(
    status,
    String(admin_notes ?? existing.admin_notes ?? '').trim(),
    id
  );
  const updated = db.prepare('SELECT * FROM enquiries WHERE id = ?').get(id);
  res.json({ enquiry: maskWhatsAppByConsent(updated) });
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
  notifyAdmins(db, {
    type: 'AD_STATUS',
    title: 'New Advertisement Request',
    message: `"${created.title}" (${created.ad_type}) is awaiting Admin approval.`,
    link: '/admin?tab=ads',
  });
  res.status(201).json({ advertisement: created });
});

app.get('/api/admin/overview', requireRole('admin'), (_req, res) => {
  const listings = db
    .prepare(`
      SELECT l.*, u.name as owner_name, u.email as owner_email,
             sc.name as _sub_cat_name,
             gn.name as _gn_name, gn.gn_code as _gn_code, gn.gn_number as _gn_number,
             (
               SELECT COALESCE(json_group_array(json_object('id', lg.id, 'code', lg.code, 'name', lg.name)), '[]')
               FROM listing_languages ll
               JOIN languages lg ON lg.id = ll.language_id
               WHERE ll.listing_id = l.id AND lg.is_active = 1
             ) as _languages_json
      FROM listings l
      JOIN users u ON u.id = l.owner_id
      LEFT JOIN sub_categories sc ON sc.id = l.sub_category_id
      LEFT JOIN gn_divisions gn ON gn.id = l.gn_division_id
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
    .all()
    .map(maskWhatsAppByConsent);

  const bookings = db
    .prepare(`
      SELECT b.*, l.name as listing_name, l.category as listing_category
      FROM bookings b
      JOIN listings l ON l.id = b.listing_id
      ORDER BY b.id DESC
    `)
    .all()
    .map(maskWhatsAppByConsent);

  const userRows = db
    .prepare(`
      SELECT u.id, u.name, u.email, u.role, u.phone, u.whatsapp, u.status, u.approval_notes, u.approved_by, u.created_at,
             op.id as op_id, op.business_name as op_business_name, op.business_type as op_business_type,
             op.registration_number as op_registration_number, op.business_description as op_business_description,
             op.province as op_province, op.district as op_district, op.ds_division as op_ds_division,
             op.town as op_town, op.gn_division_id as op_gn_division_id,
             op.latitude as op_latitude, op.longitude as op_longitude, op.google_maps_url as op_google_maps_url,
             op.address as op_address, op.verification_document as op_verification_document,
             op_gn.name as op_gn_name, op_gn.gn_code as op_gn_code, op_gn.gn_number as op_gn_number,
             op.profile_photo_1 as op_profile_photo_1, op.profile_photo_2 as op_profile_photo_2,
             op.profile_photo_3 as op_profile_photo_3, op.profile_photos_visibility_json as op_profile_photos_visibility_json,
             op.is_featured as op_is_featured, op.featured_order as op_featured_order,
             op.created_at as op_created_at, op.updated_at as op_updated_at
      FROM users u
      LEFT JOIN owner_profiles op ON op.user_id = u.id
      LEFT JOIN gn_divisions op_gn ON op_gn.id = op.gn_division_id
      ORDER BY CASE WHEN u.status = 'PENDING' THEN 0 ELSE 1 END, u.id DESC
    `)
    .all();

  const users = userRows.map((row) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    phone: row.phone,
    whatsapp: row.whatsapp,
    status: row.status,
    approval_notes: row.approval_notes,
    approved_by: row.approved_by,
    created_at: row.created_at,
    owner_profile: row.op_id
      ? hydrateOwnerProfile({
          id: row.op_id,
          user_id: row.id,
          business_name: row.op_business_name,
          business_type: row.op_business_type,
          registration_number: row.op_registration_number,
          business_description: row.op_business_description,
          province: row.op_province,
          district: row.op_district,
          ds_division: row.op_ds_division,
          town: row.op_town,
          gn_division_id: row.op_gn_division_id,
          latitude: row.op_latitude,
          longitude: row.op_longitude,
          google_maps_url: row.op_google_maps_url,
          _gn_name: row.op_gn_name,
          _gn_code: row.op_gn_code,
          _gn_number: row.op_gn_number,
          address: row.op_address,
          verification_document: row.op_verification_document,
          profile_photo_1: row.op_profile_photo_1,
          profile_photo_2: row.op_profile_photo_2,
          profile_photo_3: row.op_profile_photo_3,
          profile_photos_visibility_json: row.op_profile_photos_visibility_json,
          is_featured: row.op_is_featured,
          featured_order: row.op_featured_order,
          created_at: row.op_created_at,
          updated_at: row.op_updated_at,
        })
      : null,
  }));

  const shops = db
    .prepare(`
      SELECT s.*, u.name as owner_name, u.email as owner_email,
             (SELECT COUNT(*) FROM products p WHERE p.shop_id = s.id) as product_count
      FROM shops s
      JOIN users u ON u.id = s.owner_id
      ORDER BY CASE WHEN s.status = 'PENDING' THEN 0 ELSE 1 END, s.id DESC
    `)
    .all()
    .map(hydrateShop);

  const products = db
    .prepare(`
      SELECT p.*, s.name as shop_name, s.status as shop_status, u.name as owner_name, u.email as owner_email
      FROM products p
      JOIN shops s ON s.id = p.shop_id
      JOIN users u ON u.id = p.owner_id
      ORDER BY CASE WHEN p.status = 'PENDING' THEN 0 ELSE 1 END, p.id DESC
    `)
    .all()
    .map(hydrateProduct);

  const productEnquiries = db
    .prepare(`
      SELECT pe.*, p.name as product_name, s.name as shop_name
      FROM product_enquiries pe
      JOIN products p ON p.id = pe.product_id
      JOIN shops s ON s.id = pe.shop_id
      ORDER BY pe.id DESC
    `)
    .all()
    .map(maskWhatsAppByConsent);

  const reviews = db
    .prepare(`
      SELECT r.*, l.name as listing_name
      FROM reviews r
      JOIN listings l ON l.id = r.listing_id
      ORDER BY r.id DESC
    `)
    .all();

  const whatsappNotifications = db
    .prepare(`
      SELECT wn.id, wn.user_id, wn.event_key, wn.recipient_phone, wn.normalized_phone,
             wn.message_preview, wn.status, wn.provider, wn.error_reason,
             wn.created_at, wn.updated_at,
             u.name as owner_name, u.status as user_status, u.whatsapp as user_whatsapp, u.phone as user_phone,
             op.business_name
      FROM whatsapp_notifications wn
      JOIN users u ON u.id = wn.user_id
      LEFT JOIN owner_profiles op ON op.user_id = wn.user_id
      ORDER BY wn.id DESC
    `)
    .all()
    .map((row) => {
      const eventKey = row.event_key === 'business_owner_approval' ? 'business_approved' : row.event_key;
      const recipientPhone = row.recipient_phone || row.user_whatsapp || row.user_phone || '';
      const normalized = row.normalized_phone || normalizeSriLankaPhone(recipientPhone);
      const messageText = row.message_preview || buildBusinessApprovalWhatsAppMessage(row.business_name || '');
      return {
        id: row.id,
        user_id: row.user_id,
        event_key: eventKey,
        recipient_phone: recipientPhone,
        normalized_phone: normalized,
        message_preview: messageText,
        status: row.status,
        provider: row.provider || 'whatsapp_cloud_api',
        error_reason: row.error_reason || '',
        owner_name: row.owner_name || '',
        business_name: row.business_name || '',
        user_status: row.user_status || '',
        wa_deep_link: normalized ? buildWhatsAppDeepLink(normalized, messageText) : '',
        created_at: row.created_at,
        updated_at: row.updated_at,
      };
    });

  const whatsappConfig = getWhatsAppConfigStatus();

  res.json({
    listings,
    advertisements,
    enquiries,
    bookings,
    users,
    shops,
    products,
    productEnquiries,
    reviews,
    whatsappNotifications,
    whatsappConfig: {
      cloudApiStatus: whatsappConfig.cloudApiStatus,
      requiredEnvVars: whatsappConfig.requiredEnvVars,
    },
  });
});

app.post('/api/admin/whatsapp-notifications/:id/send', requireRole('admin'), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid WhatsApp notification ID.' });
  }

  const row = db
    .prepare('SELECT * FROM whatsapp_notifications WHERE id = ?')
    .get(id);
  if (!row) {
    return res.status(404).json({ error: 'WhatsApp notification record not found.' });
  }

  const targetUser = db
    .prepare('SELECT id, name, email, role, phone, whatsapp, status FROM users WHERE id = ?')
    .get(row.user_id);
  if (!targetUser || targetUser.role !== 'business_owner' || targetUser.status !== 'APPROVED') {
    return res.status(400).json({ error: 'WhatsApp approval notification can only be sent for an APPROVED Business Owner.' });
  }

  if (row.status === 'sent') {
    const ownerProfile = db
      .prepare('SELECT id, business_name FROM owner_profiles WHERE user_id = ?')
      .get(targetUser.id);
    const fullMsg = row.message_preview || buildBusinessApprovalWhatsAppMessage(ownerProfile?.business_name || '');
    return res.json({
      skipped: true,
      delivery: {
        attempted: false,
        skipped: true,
        sent: true,
        status: 'sent',
        reason: 'duplicate_approval_prevented',
      },
      notification: {
        id: row.id,
        user_id: row.user_id,
        event_key: row.event_key === 'business_owner_approval' ? 'business_approved' : row.event_key,
        recipient_phone: row.recipient_phone || targetUser.whatsapp || targetUser.phone || '',
        normalized_phone: row.normalized_phone || '',
        message_preview: fullMsg,
        status: 'sent',
        provider: row.provider || 'whatsapp_cloud_api',
        error_reason: row.error_reason || '',
        owner_name: targetUser.name || '',
        business_name: ownerProfile?.business_name || '',
        created_at: row.created_at,
        updated_at: row.updated_at,
      },
    });
  }

  const ownerProfile = db
    .prepare('SELECT id, business_name FROM owner_profiles WHERE user_id = ?')
    .get(targetUser.id);

  const delivery = await dispatchBusinessApprovalWhatsApp({
    db,
    user: targetUser,
    ownerProfile,
    wasAlreadyApproved: false,
    allowManualRetry: true,
  });

  const updatedRow = db
    .prepare('SELECT * FROM whatsapp_notifications WHERE id = ?')
    .get(id);
  const recipientPhone = updatedRow.recipient_phone || targetUser.whatsapp || targetUser.phone || '';
  const normalized = updatedRow.normalized_phone || normalizeSriLankaPhone(recipientPhone);
  const fullMsg = updatedRow.message_preview || buildBusinessApprovalWhatsAppMessage(ownerProfile?.business_name || '');

  res.json({
    skipped: false,
    delivery,
    notification: {
      id: updatedRow.id,
      user_id: updatedRow.user_id,
      event_key: updatedRow.event_key === 'business_owner_approval' ? 'business_approved' : updatedRow.event_key,
      recipient_phone: recipientPhone,
      normalized_phone: normalized,
      message_preview: fullMsg,
      status: updatedRow.status,
      provider: updatedRow.provider || 'whatsapp_cloud_api',
      error_reason: updatedRow.error_reason || '',
      owner_name: targetUser.name || '',
      business_name: ownerProfile?.business_name || '',
      wa_deep_link: normalized ? buildWhatsAppDeepLink(normalized, fullMsg) : '',
      created_at: updatedRow.created_at,
      updated_at: updatedRow.updated_at,
    },
  });
});

app.post('/api/admin/users/:id/reset-token', requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  const targetUser = db.prepare("SELECT id, name, email, phone, status FROM users WHERE id = ? AND status = 'APPROVED'").get(id);
  if (!targetUser) {
    return res.status(404).json({ error: 'Approved user not found.' });
  }
  const rawToken = crypto.randomBytes(16).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  db.prepare(`
    INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
    VALUES (?, ?, datetime('now', '+60 minutes'))
  `).run(targetUser.id, tokenHash);

  res.status(201).json({
    resetToken: rawToken,
    expiresInMinutes: 60,
    user: targetUser,
  });
});

app.patch('/api/admin/users/:id/status', requireRole('admin'), async (req, res) => {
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
  createNotification(db, {
    userId: id,
    type: 'ACCOUNT_STATUS',
    title: `Account ${status}`,
    message: `Your account registration has been ${status.toLowerCase()} by ${req.user.name}.${updated.approval_notes ? ` Note: ${updated.approval_notes}` : ''}`,
    link: updated.role === 'business_owner' ? '/dashboard/owner' : '/dashboard/customer',
  });

  let whatsappNotification = null;
  if (status === 'APPROVED' && updated.role === 'business_owner') {
    try {
      const ownerProfile = db
        .prepare('SELECT id, business_name FROM owner_profiles WHERE user_id = ?')
        .get(id);
      whatsappNotification = await dispatchBusinessApprovalWhatsApp({
        db,
        user: updated,
        ownerProfile,
        wasAlreadyApproved: existing.status === 'APPROVED',
      });
    } catch {
      whatsappNotification = {
        attempted: false,
        skipped: false,
        sent: false,
        status: 'failed',
        reason: 'whatsapp_dispatch_exception',
      };
    }
  }

  res.json({
    user: updated,
    ...(whatsappNotification ? { whatsapp_notification: whatsappNotification } : {}),
  });
});

app.patch('/api/admin/users/:id/profile-photos/visibility', requireRole('admin'), (req, res) => {
  const userId = Number(req.params.id);
  if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(400).json({ error: 'Invalid user ID.' });
  }

  const targetUser = db
    .prepare('SELECT id, name, email, phone, role, status FROM users WHERE id = ?')
    .get(userId);
  if (!targetUser) {
    return res.status(404).json({ error: 'User not found.' });
  }
  if (targetUser.role !== 'business_owner') {
    return res.status(400).json({ error: 'Target user is not a Business Owner.' });
  }

  const existingProfile = db
    .prepare('SELECT * FROM owner_profiles WHERE user_id = ?')
    .get(userId);
  if (!existingProfile) {
    return res.status(404).json({ error: 'Business Owner profile not found.' });
  }

  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ error: 'Visibility payload must be a JSON object.' });
  }

  const keys = Object.keys(body);
  if (keys.length === 0) {
    return res.status(400).json({ error: 'At least one visibility field (photo_1, photo_2, photo_3) is required.' });
  }
  for (const key of keys) {
    if (!OWNER_PROFILE_PHOTO_SLOTS.includes(key)) {
      return res.status(400).json({ error: `Unknown visibility field "${key}".` });
    }
    if (typeof body[key] !== 'boolean') {
      return res.status(400).json({ error: `Visibility value for "${key}" must be a boolean.` });
    }
  }

  const nextVis = parseOwnerPhotosVisibility(existingProfile.profile_photos_visibility_json);
  for (const key of keys) {
    nextVis[key] = body[key];
  }

  try {
    db.exec('BEGIN IMMEDIATE');
    db.prepare(
      "UPDATE owner_profiles SET profile_photos_visibility_json = ?, updated_at = datetime('now') WHERE user_id = ?"
    ).run(JSON.stringify(nextVis), userId);
    db.exec('COMMIT');
  } catch {
    try {
      db.exec('ROLLBACK');
    } catch {}
    return res.status(500).json({ error: 'Unable to update Business Profile Photo visibility safely.' });
  }

  const updatedProfile = db
    .prepare(
      `SELECT op.id, op.user_id, op.business_name, op.business_type, op.registration_number, op.business_description,
              op.province, op.district, op.ds_division, op.town, op.gn_division_id,
              op.latitude, op.longitude, op.google_maps_url, op.address, op.verification_document,
              op.profile_photo_1, op.profile_photo_2, op.profile_photo_3, op.profile_photos_visibility_json,
              op.created_at, op.updated_at,
              gn.name as _gn_name, gn.gn_code as _gn_code, gn.gn_number as _gn_number
       FROM owner_profiles op
       LEFT JOIN gn_divisions gn ON gn.id = op.gn_division_id
       WHERE op.user_id = ?`
    )
    .get(userId);

  createNotification(db, {
    userId,
    type: 'ACCOUNT_STATUS',
    title: 'Business Profile Photo Visibility Updated',
    message: `Admin ${req.user.name} updated public visibility for your Business Profile Photos.`,
    link: '/dashboard/owner?tab=profile',
  });

  res.json({ owner_profile: hydrateOwnerProfile(updatedProfile) });
});

app.patch('/api/admin/users/:id/owner-profile/featured', requireRole('admin'), (req, res) => {
  const userId = Number(req.params.id);
  if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(400).json({ error: 'Invalid user ID.' });
  }

  const targetUser = db
    .prepare('SELECT id, name, role, status FROM users WHERE id = ?')
    .get(userId);
  if (!targetUser) {
    return res.status(404).json({ error: 'User not found.' });
  }
  if (targetUser.role !== 'business_owner') {
    return res.status(400).json({ error: 'Only Business Owner profiles can be featured.' });
  }

  const existingProfile = db
    .prepare('SELECT * FROM owner_profiles WHERE user_id = ?')
    .get(userId);

  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ error: 'Featured payload must be a JSON object.' });
  }

  const hasIsFeatured = Object.prototype.hasOwnProperty.call(body, 'is_featured');
  const hasFeaturedOrder = Object.prototype.hasOwnProperty.call(body, 'featured_order');
  if (!hasIsFeatured && !hasFeaturedOrder) {
    return res.status(400).json({ error: 'Provide at least is_featured or featured_order.' });
  }

  if (hasIsFeatured && typeof body.is_featured !== 'boolean') {
    return res.status(400).json({ error: 'is_featured must be a boolean.' });
  }

  let nextFeaturedOrder = Number(existingProfile?.featured_order || 0);
  if (hasFeaturedOrder) {
    const parsedOrder = Number(body.featured_order);
    if (!Number.isInteger(parsedOrder) || parsedOrder < 0 || body.featured_order === '' || typeof body.featured_order === 'boolean') {
      return res.status(400).json({ error: 'featured_order must be an integer >= 0.' });
    }
    nextFeaturedOrder = parsedOrder;
  }

  const nextIsFeatured = hasIsFeatured ? body.is_featured : Boolean(existingProfile?.is_featured);
  if (hasIsFeatured && nextIsFeatured === true && targetUser.status !== 'APPROVED') {
    return res.status(400).json({ error: 'Only APPROVED Business Owner accounts can be featured.' });
  }
  if (!existingProfile && targetUser.status !== 'APPROVED') {
    return res.status(400).json({ error: 'Only APPROVED Business Owner accounts can be featured.' });
  }

  let auditAction = 'OWNER_PROFILE_FEATURED_ORDER_UPDATED';
  if (hasIsFeatured && body.is_featured !== Boolean(existingProfile?.is_featured)) {
    auditAction = nextIsFeatured ? 'OWNER_PROFILE_FEATURED' : 'OWNER_PROFILE_UNFEATURED';
  }

  try {
    db.exec('BEGIN IMMEDIATE');
    let profileRow = db.prepare('SELECT * FROM owner_profiles WHERE user_id = ?').get(userId);
    let createdLegacyProfile = false;
    if (!profileRow) {
      const initialBusinessName = String(targetUser.name || '').trim();
      db.prepare(`
        INSERT INTO owner_profiles (
          user_id, business_name, business_type, registration_number, business_description,
          province, district, ds_division, town, address, verification_document,
          profile_photo_1, profile_photo_2, profile_photo_3,
          profile_photos_visibility_json, is_featured, featured_order
        ) VALUES (?, ?, '', '', '', '', '', '', '', '', '', '', '', '', '{"photo_1":false,"photo_2":false,"photo_3":false}', 0, 0)
        ON CONFLICT(user_id) DO NOTHING
      `).run(userId, initialBusinessName);
      profileRow = db.prepare('SELECT * FROM owner_profiles WHERE user_id = ?').get(userId);
      createdLegacyProfile = true;
    }

    db.prepare(
      "UPDATE owner_profiles SET is_featured = ?, featured_order = ?, updated_at = datetime('now') WHERE user_id = ?"
    ).run(nextIsFeatured ? 1 : 0, nextFeaturedOrder, userId);

    recordAdminAuditLog(db, {
      adminUserId: req.user.id,
      action: auditAction,
      targetEntityType: 'owner_profile',
      targetEntityId: profileRow.id,
      targetRole: targetUser.role,
      details: {
        is_featured: nextIsFeatured,
        featured_order: nextFeaturedOrder,
        ...(createdLegacyProfile ? { created_legacy_profile: true } : {}),
      },
    });
    db.exec('COMMIT');
  } catch {
    try {
      db.exec('ROLLBACK');
    } catch {}
    return res.status(500).json({ error: 'Unable to update Featured Business Owner status.' });
  }

  const updatedProfile = db
    .prepare(
      `SELECT op.id, op.user_id, op.business_name, op.business_type, op.registration_number, op.business_description,
              op.province, op.district, op.ds_division, op.town, op.gn_division_id,
              op.latitude, op.longitude, op.google_maps_url, op.address, op.verification_document,
              op.profile_photo_1, op.profile_photo_2, op.profile_photo_3, op.profile_photos_visibility_json,
              op.is_featured, op.featured_order, op.created_at, op.updated_at,
              gn.name as _gn_name, gn.gn_code as _gn_code, gn.gn_number as _gn_number
       FROM owner_profiles op
       LEFT JOIN gn_divisions gn ON gn.id = op.gn_division_id
       WHERE op.user_id = ?`
    )
    .get(userId);

  createNotification(db, {
    userId,
    type: 'ACCOUNT_STATUS',
    title: nextIsFeatured ? 'Business Profile Featured on Homepage' : 'Business Profile Featured Status Updated',
    message: nextIsFeatured
      ? `Admin ${req.user.name} featured your Business Owner profile (display order #${nextFeaturedOrder}).`
      : `Admin ${req.user.name} updated your Business Owner profile featured status.`,
    link: '/dashboard/owner?tab=profile',
  });

  res.json({ owner_profile: hydrateOwnerProfile(updatedProfile) });
});

function parseSafeJsonArray(raw) {
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function classifyUploadCandidate(rawUrl) {
  const raw = String(rawUrl || '').trim();
  if (!raw || !raw.startsWith('/uploads/')) {
    return { isUploadUrl: false, safe: false, canonicalUrl: '', diskPath: '' };
  }
  const base = path.basename(raw);
  if (!base || base === '.' || base === '..' || `/uploads/${base}` !== raw) {
    return { isUploadUrl: true, safe: false, canonicalUrl: raw, diskPath: '' };
  }
  const uploadsRoot = path.resolve(UPLOADS_DIR);
  const resolvedPath = path.resolve(uploadsRoot, base);
  const rel = path.relative(uploadsRoot, resolvedPath);
  const safe = Boolean(rel && !rel.startsWith('..') && !path.isAbsolute(rel));
  return { isUploadUrl: true, safe, canonicalUrl: `/uploads/${base}`, diskPath: resolvedPath };
}

function collectOwnerUploadCandidates(database, userId) {
  const safeCandidates = new Map();
  const unresolvedUrls = [];
  const profilePhotoSet = new Set();

  const recordCandidate = (rawUrl, isProfilePhoto = false) => {
    const info = classifyUploadCandidate(rawUrl);
    if (!info.isUploadUrl) return;
    if (isProfilePhoto) profilePhotoSet.add(info.canonicalUrl);
    if (!info.safe) {
      unresolvedUrls.push(info.canonicalUrl);
      return;
    }
    safeCandidates.set(info.canonicalUrl, info.diskPath);
  };

  const opRow = database
    .prepare(
      'SELECT profile_photo_1, profile_photo_2, profile_photo_3, verification_document FROM owner_profiles WHERE user_id = ?'
    )
    .get(userId);
  if (opRow) {
    recordCandidate(opRow.profile_photo_1, true);
    recordCandidate(opRow.profile_photo_2, true);
    recordCandidate(opRow.profile_photo_3, true);
    recordCandidate(opRow.verification_document, false);
  }

  const listingRows = database.prepare('SELECT images_json FROM listings WHERE owner_id = ?').all(userId);
  for (const row of listingRows) {
    for (const img of parseSafeJsonArray(row.images_json)) {
      recordCandidate(img, false);
    }
  }

  const shopRows = database.prepare('SELECT logo_image, banner_image FROM shops WHERE owner_id = ?').all(userId);
  for (const row of shopRows) {
    recordCandidate(row.logo_image, false);
    recordCandidate(row.banner_image, false);
  }

  const productRows = database
    .prepare(
      'SELECT images_json FROM products WHERE owner_id = ? OR shop_id IN (SELECT id FROM shops WHERE owner_id = ?)'
    )
    .all(userId, userId);
  for (const row of productRows) {
    for (const img of parseSafeJsonArray(row.images_json)) {
      recordCandidate(img, false);
    }
  }

  const adRows = database.prepare('SELECT banner_image FROM advertisements WHERE owner_id = ?').all(userId);
  for (const row of adRows) {
    recordCandidate(row.banner_image, false);
  }

  return {
    safeCandidates,
    unresolvedUrls,
    profilePhotosCount: profilePhotoSet.size,
    uploadedFilesCount: safeCandidates.size + unresolvedUrls.length,
  };
}

function getAllReferencedUploadUrls(database) {
  const referenced = new Set();
  const addUrl = (raw) => {
    const info = classifyUploadCandidate(raw);
    if (info.isUploadUrl) referenced.add(info.canonicalUrl);
  };

  for (const row of database
    .prepare('SELECT profile_photo_1, profile_photo_2, profile_photo_3, verification_document FROM owner_profiles')
    .all()) {
    addUrl(row.profile_photo_1);
    addUrl(row.profile_photo_2);
    addUrl(row.profile_photo_3);
    addUrl(row.verification_document);
  }
  for (const row of database.prepare('SELECT images_json FROM listings').all()) {
    for (const img of parseSafeJsonArray(row.images_json)) addUrl(img);
  }
  for (const row of database.prepare('SELECT logo_image, banner_image FROM shops').all()) {
    addUrl(row.logo_image);
    addUrl(row.banner_image);
  }
  for (const row of database.prepare('SELECT images_json FROM products').all()) {
    for (const img of parseSafeJsonArray(row.images_json)) addUrl(img);
  }
  for (const row of database.prepare('SELECT banner_image FROM advertisements').all()) {
    addUrl(row.banner_image);
  }
  return referenced;
}

function getBusinessOwnerDeleteSummary(database, userId) {
  const ownerProfile = database
    .prepare(
      'SELECT id, business_name, business_type, is_featured, featured_order FROM owner_profiles WHERE user_id = ?'
    )
    .get(userId);
  const listingsCount = database
    .prepare('SELECT COUNT(*) as c FROM listings WHERE owner_id = ?')
    .get(userId).c;
  const bookingsCount = database
    .prepare('SELECT COUNT(*) as c FROM bookings b JOIN listings l ON l.id = b.listing_id WHERE l.owner_id = ?')
    .get(userId).c;
  const confirmedBookingsCount = database
    .prepare(
      "SELECT COUNT(*) as c FROM bookings b JOIN listings l ON l.id = b.listing_id WHERE l.owner_id = ? AND b.status = 'CONFIRMED'"
    )
    .get(userId).c;
  const upcomingBookingsCount = database
    .prepare(
      `SELECT COUNT(*) as c
       FROM bookings b
       JOIN listings l ON l.id = b.listing_id
       WHERE l.owner_id = ?
         AND b.status != 'CANCELLED'
         AND (
           b.check_in_date >= date('now')
           OR (IFNULL(b.check_out_date, '') != '' AND b.check_out_date >= date('now'))
         )`
    )
    .get(userId).c;
  const activeBookingsCount = database
    .prepare(
      `SELECT COUNT(*) as c
       FROM bookings b
       JOIN listings l ON l.id = b.listing_id
       WHERE l.owner_id = ?
         AND (
           b.status = 'CONFIRMED'
           OR (
             b.status != 'CANCELLED'
             AND (
               b.check_in_date >= date('now')
               OR (IFNULL(b.check_out_date, '') != '' AND b.check_out_date >= date('now'))
             )
           )
         )`
    )
    .get(userId).c;
  const shopsCount = database.prepare('SELECT COUNT(*) as c FROM shops WHERE owner_id = ?').get(userId).c;
  const productsCount = database
    .prepare(
      'SELECT COUNT(*) as c FROM products WHERE owner_id = ? OR shop_id IN (SELECT id FROM shops WHERE owner_id = ?)'
    )
    .get(userId, userId).c;
  const advertisementsCount = database
    .prepare('SELECT COUNT(*) as c FROM advertisements WHERE owner_id = ?')
    .get(userId).c;
  const uploadInfo = collectOwnerUploadCandidates(database, userId);

  return {
    ownerProfile: ownerProfile || null,
    listingsCount,
    bookingsCount,
    confirmedBookingsCount,
    upcomingBookingsCount,
    activeBookingsCount,
    shopsCount,
    productsCount,
    advertisementsCount,
    profilePhotosCount: uploadInfo.profilePhotosCount,
    uploadedFilesCount: uploadInfo.uploadedFilesCount,
    uploadInfo,
  };
}

app.get('/api/admin/users/:id/delete-preview', requireRole('admin'), (req, res) => {
  const userId = Number(req.params.id);
  if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(400).json({ error: 'Invalid user ID.' });
  }
  const targetUser = db
    .prepare('SELECT id, name, email, phone, role, status FROM users WHERE id = ?')
    .get(userId);
  if (!targetUser) {
    return res.status(404).json({ error: 'User not found.' });
  }
  if (targetUser.id === req.user.id || targetUser.role === 'admin') {
    return res.status(400).json({ error: 'Admin accounts cannot be permanently deleted.' });
  }
  if (targetUser.role !== 'business_owner') {
    return res.status(400).json({ error: 'Permanent delete is restricted to Business Owner accounts.' });
  }

  const fullSummary = getBusinessOwnerDeleteSummary(db, userId);
  const { uploadInfo: _uploadInfo, ownerProfile, ...summary } = fullSummary;
  res.json({
    user: targetUser,
    owner_profile: ownerProfile
      ? {
          id: ownerProfile.id,
          business_name: ownerProfile.business_name || '',
          business_type: ownerProfile.business_type || '',
          is_featured: Boolean(ownerProfile.is_featured),
          featured_order: Number(ownerProfile.featured_order || 0),
        }
      : null,
    summary,
    blockedByActiveBookings: summary.activeBookingsCount > 0,
  });
});

app.delete('/api/admin/users/:id/permanent', requireRole('admin'), (req, res) => {
  const userId = Number(req.params.id);
  if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(400).json({ error: 'Invalid user ID.' });
  }
  if (userId === req.user.id) {
    return res.status(400).json({ error: 'Cannot delete the currently logged-in Admin account.' });
  }

  const targetUser = db
    .prepare('SELECT id, name, email, phone, role, status FROM users WHERE id = ?')
    .get(userId);
  if (!targetUser) {
    return res.status(404).json({ error: 'User not found.' });
  }
  if (targetUser.role === 'admin') {
    return res.status(403).json({ error: 'Admin accounts cannot be deleted.' });
  }
  if (targetUser.role !== 'business_owner') {
    return res.status(400).json({ error: 'Only Business Owner accounts can be permanently deleted.' });
  }

  const remainingApprovedAdmins = db
    .prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin' AND status = 'APPROVED' AND id != ?")
    .get(userId).c;
  if (remainingApprovedAdmins < 1) {
    return res.status(400).json({ error: 'Cannot delete the last active Admin account.' });
  }

  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ error: 'Confirmation payload is required.' });
  }

  const confirmInput = String(body.confirm_email ?? body.confirm_identifier ?? '').trim();
  const confirmPhrase = String(body.confirm_phrase || '').trim();
  const targetEmail = String(targetUser.email || '').trim().toLowerCase();
  if (targetEmail) {
    if (!confirmInput || confirmInput.toLowerCase() !== targetEmail) {
      return res.status(400).json({ error: 'Confirmation email does not match the selected Business Owner account.' });
    }
  } else {
    const targetNormPhone = normalizeSriLankaPhone(targetUser.phone);
    const inputNormPhone = normalizeSriLankaPhone(confirmInput);
    const matchesPhone = Boolean(
      confirmInput &&
        ((targetNormPhone && inputNormPhone && inputNormPhone === targetNormPhone) ||
          confirmInput === String(targetUser.phone || '').trim())
    );
    if (!matchesPhone) {
      return res.status(400).json({ error: 'Confirmation phone number does not match the selected Business Owner account.' });
    }
  }
  if (confirmPhrase !== 'DELETE') {
    return res.status(400).json({ error: 'Confirmation phrase must be exactly DELETE.' });
  }

  let filesToUnlink = [];
  let unresolvedFileCount = 0;
  let auditCounts = null;

  try {
    db.exec('BEGIN IMMEDIATE');

    const txTarget = db
      .prepare('SELECT id, role, status FROM users WHERE id = ?')
      .get(userId);
    if (!txTarget) {
      db.exec('ROLLBACK');
      return res.status(404).json({ error: 'User not found.' });
    }
    if (txTarget.id === req.user.id || txTarget.role === 'admin') {
      db.exec('ROLLBACK');
      return res.status(403).json({ error: 'Admin accounts cannot be deleted.' });
    }
    if (txTarget.role !== 'business_owner') {
      db.exec('ROLLBACK');
      return res.status(400).json({ error: 'Only Business Owner accounts can be permanently deleted.' });
    }

    const summary = getBusinessOwnerDeleteSummary(db, userId);
    if (summary.activeBookingsCount > 0) {
      db.exec('ROLLBACK');
      const { uploadInfo: _u, ownerProfile: _op, ...safeSummary } = summary;
      return res.status(409).json({
        error: `Cannot permanently delete this Business Owner because ${summary.activeBookingsCount} CONFIRMED or upcoming customer booking(s) exist on their listings.`,
        summary: safeSummary,
      });
    }

    unresolvedFileCount = summary.uploadInfo.unresolvedUrls.length;

    // 1. Scrub personal identity / contact fields on cross-user activity created by this user on OTHER businesses
    db.prepare(
      "UPDATE reviews SET user_id = NULL, author_name = 'Former Member' WHERE user_id = ?"
    ).run(userId);
    db.prepare(
      "UPDATE enquiries SET customer_id = NULL, customer_name = 'Deleted Account', customer_email = '', customer_phone = '', customer_whatsapp = '', whatsapp_consent = 0 WHERE customer_id = ?"
    ).run(userId);
    db.prepare(
      "UPDATE product_enquiries SET customer_id = NULL, customer_name = 'Deleted Account', customer_email = '', customer_phone = '', customer_whatsapp = '', whatsapp_consent = 0 WHERE customer_id = ?"
    ).run(userId);

    // 2. Delete the Business Owner account (cascades owner_profiles, listings, shops, products, ads, favorites, notifications, password_reset_tokens, and listing/shop-scoped children)
    db.prepare('DELETE FROM users WHERE id = ?').run(userId);

    // 3. Determine which candidate /uploads/ files are now completely unreferenced
    const stillReferenced = getAllReferencedUploadUrls(db);
    for (const [canonicalUrl, diskPath] of summary.uploadInfo.safeCandidates.entries()) {
      if (!stillReferenced.has(canonicalUrl) && fs.existsSync(diskPath)) {
        filesToUnlink.push(diskPath);
      }
    }

    auditCounts = {
      listings: summary.listingsCount,
      shops: summary.shopsCount,
      products: summary.productsCount,
      advertisements: summary.advertisementsCount,
      bookings: summary.bookingsCount,
      unlinked_files: filesToUnlink.length,
      ...(unresolvedFileCount > 0 ? { unresolved_files_skipped: unresolvedFileCount } : {}),
    };

    // 4. Record non-PII admin audit log
    recordAdminAuditLog(db, {
      adminUserId: req.user.id,
      action: 'USER_PERMANENTLY_DELETED',
      targetEntityType: 'user',
      targetEntityId: userId,
      targetRole: 'business_owner',
      details: auditCounts,
    });

    db.exec('COMMIT');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {}
    filesToUnlink = [];
    return res.status(500).json({
      error: 'Unable to permanently delete Business Owner safely. No data or files were modified.',
    });
  }

  let actualUnlinkedCount = 0;
  for (const diskPath of filesToUnlink) {
    try {
      if (fs.existsSync(diskPath)) {
        fs.unlinkSync(diskPath);
        actualUnlinkedCount++;
      }
    } catch {}
  }

  res.json({
    ok: true,
    deletedUserId: userId,
    summary: {
      ...auditCounts,
      unlinked_files: actualUnlinkedCount,
    },
    message: 'Business Owner account and owned assets permanently deleted.',
  });
});

app.patch('/api/admin/listings/:id', requireRole('admin'), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid listing ID.' });
  }
  const existing = db.prepare('SELECT * FROM listings WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Listing not found.' });
  }

  const body = req.body || {};
  const category = body.category !== undefined ? String(body.category).trim() : existing.category;
  if (!ALLOWED_LISTING_CATEGORIES.has(category)) {
    return res.status(400).json({ error: 'Invalid main listing category.' });
  }

  const nextCountry = normalizeCountry(body.country, existing.country || DEFAULT_COUNTRY_CODE);
  if (!SUPPORTED_COUNTRY_CODES.has(nextCountry)) {
    return res.status(400).json({ error: 'Unsupported destination country.' });
  }
  const isAdminSriLanka = nextCountry === DEFAULT_COUNTRY_CODE;

  let subCatResolved = { sub_category_id: existing.sub_category_id ?? null, sub_category: existing.sub_category ?? null };
  let gnInfo = { provided: false, row: null };
  let languageIds = null;

  try {
    if (body.sub_category_id !== undefined || body.sub_category !== undefined || category !== existing.category) {
      subCatResolved = resolveSubCategoryInput(category, body, existing.sub_category_id);
    }
    if (isAdminSriLanka) {
      gnInfo = resolveGnDivisionInput(body);
    }
    languageIds = resolveLanguageIdsInput(body);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }

  const nextGnId = isAdminSriLanka
    ? (gnInfo.provided ? (gnInfo.row ? gnInfo.row.id : null) : (existing.gn_division_id ?? null))
    : null;
  const nextProvince = String(body.province ?? (isAdminSriLanka ? gnInfo.row?.province : undefined) ?? existing.province ?? '').trim();
  const nextDistrict = String(body.district ?? (isAdminSriLanka ? gnInfo.row?.district : undefined) ?? existing.district ?? '').trim();
  const nextDsDivision = String(body.ds_division ?? (isAdminSriLanka ? gnInfo.row?.ds_division : undefined) ?? existing.ds_division ?? '').trim();
  const nextTown = String(body.town ?? (isAdminSriLanka && gnInfo.row ? gnInfo.row.name : existing.town) ?? '').trim();
  const nextPriceLkr = body.price_lkr !== undefined ? Math.max(0, Number(body.price_lkr || 0)) : existing.price_lkr;
  const nextPriceUnit = body.price_unit !== undefined ? String(body.price_unit || '').trim() : existing.price_unit;
  const nextTransportType = category === 'transport'
    ? (body.transport_type !== undefined
        ? String(body.transport_type || '').trim() || null
        : subCatResolved.sub_category || existing.transport_type || null)
    : null;

  if (!Number.isFinite(nextPriceLkr)) {
    return res.status(400).json({ error: 'Invalid price value.' });
  }

  db.exec('BEGIN IMMEDIATE;');
  try {
    db.prepare(`
      UPDATE listings
      SET category = ?,
          sub_category_id = ?,
          sub_category = ?,
          transport_type = ?,
          country = ?,
          province = ?,
          district = ?,
          ds_division = ?,
          town = ?,
          gn_division_id = ?,
          price_lkr = ?,
          price_unit = ?,
          updated_at = datetime('now')
      WHERE id = ?
    `).run(
      category,
      subCatResolved.sub_category_id,
      subCatResolved.sub_category,
      nextTransportType,
      nextCountry,
      nextProvince,
      nextDistrict,
      nextDsDivision,
      nextTown,
      nextGnId,
      nextPriceLkr,
      nextPriceUnit,
      id
    );
    if (Array.isArray(languageIds)) {
      syncListingLanguages(id, languageIds);
    }
    recordAdminAuditLog(db, {
      adminUserId: req.user.id,
      action: 'LISTING_TAXONOMY_UPDATED',
      targetEntityType: 'listing',
      targetEntityId: id,
      details: {
        category,
        sub_category_id: subCatResolved.sub_category_id,
        gn_division_id: nextGnId,
        languages_count: Array.isArray(languageIds) ? languageIds.length : undefined,
      },
    });
    db.exec('COMMIT;');
  } catch (err) {
    try {
      db.exec('ROLLBACK;');
    } catch {}
    return res.status(500).json({ error: 'Unable to update listing metadata.' });
  }

  const updated = db
    .prepare(
      `SELECT l.*, sc.name as _sub_cat_name, gn.name as _gn_name, gn.gn_code as _gn_code, gn.gn_number as _gn_number
       FROM listings l
       LEFT JOIN sub_categories sc ON sc.id = l.sub_category_id
       LEFT JOIN gn_divisions gn ON gn.id = l.gn_division_id
       WHERE l.id = ?`
    )
    .get(id);
  res.json({ listing: hydrateListing(updated) });
});

app.get('/api/admin/taxonomy', requireRole('admin'), (_req, res) => {
  const subCategories = db
    .prepare(
      `SELECT sc.*,
              (SELECT COUNT(*) FROM listings l WHERE l.sub_category_id = sc.id) as listing_count
       FROM sub_categories sc
       ORDER BY sc.main_category ASC, sc.sort_order ASC, sc.id ASC`
    )
    .all()
    .map((r) => ({ ...r, is_active: Boolean(r.is_active) }));

  const languages = db
    .prepare(
      `SELECT lg.*,
              (SELECT COUNT(*) FROM listing_languages ll WHERE ll.language_id = lg.id) as listing_count
       FROM languages lg
       ORDER BY lg.sort_order ASC, lg.id ASC`
    )
    .all()
    .map((r) => ({ ...r, is_active: Boolean(r.is_active) }));

  res.json({
    main_categories: MAIN_CATEGORY_LIST,
    sub_categories: subCategories,
    languages,
  });
});

app.post('/api/admin/sub-categories', requireRole('admin'), (req, res) => {
  const body = req.body || {};
  const mainCategory = String(body.main_category || '').trim();
  const name = String(body.name || '').trim();
  const sortOrder = Number.isFinite(Number(body.sort_order)) ? Math.max(0, Math.floor(Number(body.sort_order))) : 0;
  const isActive = body.is_active === false ? 0 : 1;

  if (!ALLOWED_LISTING_CATEGORIES.has(mainCategory)) {
    return res.status(400).json({ error: 'Invalid Main Category.' });
  }
  if (!name || name.length < 2) {
    return res.status(400).json({ error: 'Sub-category name must be at least 2 characters.' });
  }
  const slug = slugifyTaxonomy(body.slug || name);
  if (!slug) {
    return res.status(400).json({ error: 'Sub-category name must contain letters or digits.' });
  }

  const dup = db
    .prepare('SELECT id FROM sub_categories WHERE main_category = ? AND slug = ?')
    .get(mainCategory, slug);
  if (dup) {
    return res.status(409).json({ error: 'A sub-category with this name already exists under that Main Category.' });
  }

  const info = db
    .prepare(
      `INSERT INTO sub_categories (main_category, name, slug, sort_order, is_active)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(mainCategory, name, slug, sortOrder, isActive);

  const created = db.prepare('SELECT * FROM sub_categories WHERE id = ?').get(info.lastInsertRowid);
  recordAdminAuditLog(db, {
    adminUserId: req.user.id,
    action: 'SUB_CATEGORY_CREATED',
    targetEntityType: 'sub_category',
    targetEntityId: created.id,
    details: { main_category: mainCategory, slug },
  });
  res.status(201).json({ sub_category: { ...created, is_active: Boolean(created.is_active), listing_count: 0 } });
});

app.patch('/api/admin/sub-categories/:id', requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid sub-category ID.' });
  }
  const existing = db.prepare('SELECT * FROM sub_categories WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Sub-category not found.' });
  }

  const body = req.body || {};
  const nextMainCat = body.main_category !== undefined ? String(body.main_category).trim() : existing.main_category;
  if (!ALLOWED_LISTING_CATEGORIES.has(nextMainCat)) {
    return res.status(400).json({ error: 'Invalid Main Category.' });
  }
  const nextName = body.name !== undefined ? String(body.name).trim() : existing.name;
  if (!nextName || nextName.length < 2) {
    return res.status(400).json({ error: 'Sub-category name must be at least 2 characters.' });
  }
  const nextSlug = body.name !== undefined || body.slug !== undefined ? slugifyTaxonomy(body.slug || nextName) : existing.slug;
  if (!nextSlug) {
    return res.status(400).json({ error: 'Invalid sub-category slug.' });
  }

  const conflict = db
    .prepare('SELECT id FROM sub_categories WHERE main_category = ? AND slug = ? AND id != ?')
    .get(nextMainCat, nextSlug, id);
  if (conflict) {
    return res.status(409).json({ error: 'Another sub-category with this name already exists under that Main Category.' });
  }

  const nextOrder = body.sort_order !== undefined && Number.isFinite(Number(body.sort_order))
    ? Math.max(0, Math.floor(Number(body.sort_order)))
    : existing.sort_order;
  const nextActive = typeof body.is_active === 'boolean' ? (body.is_active ? 1 : 0) : existing.is_active;

  db.exec('BEGIN IMMEDIATE;');
  try {
    db.prepare(
      `UPDATE sub_categories
       SET main_category = ?, name = ?, slug = ?, sort_order = ?, is_active = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(nextMainCat, nextName, nextSlug, nextOrder, nextActive, id);

    if (nextName !== existing.name) {
      db.prepare('UPDATE listings SET sub_category = ? WHERE sub_category_id = ?').run(nextName, id);
    }
    recordAdminAuditLog(db, {
      adminUserId: req.user.id,
      action: 'SUB_CATEGORY_UPDATED',
      targetEntityType: 'sub_category',
      targetEntityId: id,
      details: { main_category: nextMainCat, is_active: Boolean(nextActive), sort_order: nextOrder },
    });
    db.exec('COMMIT;');
  } catch (err) {
    try {
      db.exec('ROLLBACK;');
    } catch {}
    return res.status(500).json({ error: 'Failed to update sub-category.' });
  }

  const updated = db
    .prepare('SELECT sc.*, (SELECT COUNT(*) FROM listings l WHERE l.sub_category_id = sc.id) as listing_count FROM sub_categories sc WHERE sc.id = ?')
    .get(id);
  res.json({ sub_category: { ...updated, is_active: Boolean(updated.is_active) } });
});

app.delete('/api/admin/sub-categories/:id', requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid sub-category ID.' });
  }
  const existing = db.prepare('SELECT * FROM sub_categories WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Sub-category not found.' });
  }
  const mode = String(req.query?.mode || '').trim();
  const usageCount = db.prepare('SELECT COUNT(*) as c FROM listings WHERE sub_category_id = ?').get(id).c;

  if (usageCount > 0 && mode !== 'force') {
    db.prepare("UPDATE sub_categories SET is_active = 0, updated_at = datetime('now') WHERE id = ?").run(id);
    recordAdminAuditLog(db, {
      adminUserId: req.user.id,
      action: 'SUB_CATEGORY_DEACTIVATED',
      targetEntityType: 'sub_category',
      targetEntityId: id,
      details: { usage_count: usageCount },
    });
    return res.json({ ok: true, deactivated: true, deleted: false, usage_count: usageCount });
  }

  db.prepare('DELETE FROM sub_categories WHERE id = ?').run(id);
  recordAdminAuditLog(db, {
    adminUserId: req.user.id,
    action: 'SUB_CATEGORY_DELETED',
    targetEntityType: 'sub_category',
    targetEntityId: id,
    details: { main_category: existing.main_category },
  });
  res.json({ ok: true, deleted: true, deactivated: false });
});

app.post('/api/admin/languages', requireRole('admin'), (req, res) => {
  const body = req.body || {};
  const name = String(body.name || '').trim();
  const code = String(body.code || '').trim().toLowerCase();
  const sortOrder = Number.isFinite(Number(body.sort_order)) ? Math.max(0, Math.floor(Number(body.sort_order))) : 0;
  const isActive = body.is_active === false ? 0 : 1;

  if (!name || name.length < 2) {
    return res.status(400).json({ error: 'Language name must be at least 2 characters.' });
  }
  if (!/^[a-z]{2,10}(-[a-z]{2,8})?$/.test(code)) {
    return res.status(400).json({ error: 'Language code must be a valid short code (e.g., si, ta, zh, ar, fr, de).' });
  }

  const dup = db
    .prepare('SELECT id FROM languages WHERE LOWER(code) = LOWER(?) OR LOWER(name) = LOWER(?)')
    .get(code, name);
  if (dup) {
    return res.status(409).json({ error: 'Language code or name already exists.' });
  }

  const info = db
    .prepare('INSERT INTO languages (code, name, sort_order, is_active) VALUES (?, ?, ?, ?)')
    .run(code, name, sortOrder, isActive);
  const created = db.prepare('SELECT * FROM languages WHERE id = ?').get(info.lastInsertRowid);
  recordAdminAuditLog(db, {
    adminUserId: req.user.id,
    action: 'LANGUAGE_CREATED',
    targetEntityType: 'language',
    targetEntityId: created.id,
    details: { code },
  });
  res.status(201).json({ language: { ...created, is_active: Boolean(created.is_active), listing_count: 0 } });
});

app.patch('/api/admin/languages/:id', requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid language ID.' });
  }
  const existing = db.prepare('SELECT * FROM languages WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Language not found.' });
  }

  const body = req.body || {};
  const nextName = body.name !== undefined ? String(body.name).trim() : existing.name;
  const nextCode = body.code !== undefined ? String(body.code).trim().toLowerCase() : existing.code;
  const nextOrder = body.sort_order !== undefined && Number.isFinite(Number(body.sort_order))
    ? Math.max(0, Math.floor(Number(body.sort_order)))
    : existing.sort_order;
  const nextActive = typeof body.is_active === 'boolean' ? (body.is_active ? 1 : 0) : existing.is_active;

  if (!nextName || nextName.length < 2) {
    return res.status(400).json({ error: 'Language name must be at least 2 characters.' });
  }
  if (!/^[a-z]{2,10}(-[a-z]{2,8})?$/.test(nextCode)) {
    return res.status(400).json({ error: 'Invalid language code format.' });
  }
  const conflict = db
    .prepare('SELECT id FROM languages WHERE (LOWER(code) = LOWER(?) OR LOWER(name) = LOWER(?)) AND id != ?')
    .get(nextCode, nextName, id);
  if (conflict) {
    return res.status(409).json({ error: 'Another language already uses this code or name.' });
  }

  db.prepare(
    `UPDATE languages SET code = ?, name = ?, sort_order = ?, is_active = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(nextCode, nextName, nextOrder, nextActive, id);

  recordAdminAuditLog(db, {
    adminUserId: req.user.id,
    action: 'LANGUAGE_UPDATED',
    targetEntityType: 'language',
    targetEntityId: id,
    details: { code: nextCode, is_active: Boolean(nextActive), sort_order: nextOrder },
  });

  const updated = db
    .prepare('SELECT lg.*, (SELECT COUNT(*) FROM listing_languages ll WHERE ll.language_id = lg.id) as listing_count FROM languages lg WHERE lg.id = ?')
    .get(id);
  res.json({ language: { ...updated, is_active: Boolean(updated.is_active) } });
});

app.patch('/api/admin/listings/:id/status', requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  const { status, admin_notes, is_featured, is_deal, deal_title, deal_discount_percent } = req.body || {};
  const allowed = ['APPROVED', 'REJECTED', 'CHANGES_REQUESTED', 'PENDING'];
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: 'Invalid status.' });
  }
  const existing = db.prepare('SELECT * FROM listings WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Listing not found.' });

  db.prepare(`
    UPDATE listings
    SET status = ?,
        admin_notes = ?,
        is_featured = COALESCE(?, is_featured),
        is_deal = COALESCE(?, is_deal),
        deal_title = COALESCE(?, deal_title),
        deal_discount_percent = COALESCE(?, deal_discount_percent),
        updated_at = datetime('now')
    WHERE id = ?
  `).run(
    status,
    String(admin_notes ?? existing.admin_notes ?? '').trim(),
    typeof is_featured === 'boolean' ? (is_featured ? 1 : 0) : null,
    typeof is_deal === 'boolean' ? (is_deal ? 1 : 0) : null,
    deal_title !== undefined ? String(deal_title || '').trim() : null,
    deal_discount_percent !== undefined ? Math.max(0, Math.min(95, Number(deal_discount_percent || 0))) : null,
    id
  );

  const updated = db.prepare('SELECT * FROM listings WHERE id = ?').get(id);
  createNotification(db, {
    userId: existing.owner_id,
    type: 'LISTING_STATUS',
    title: `Listing "${existing.name}" — ${status}`,
    message: `Admin ${req.user.name} updated your listing status to ${status}.${updated.admin_notes ? ` Note: ${updated.admin_notes}` : ''}`,
    link: '/dashboard/owner',
  });
  res.json({ listing: hydrateListing(updated) });
});

app.patch('/api/admin/listings/:id/visibility', requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM listings WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Listing not found.' });
  }

  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ error: 'Visibility payload must be a valid JSON object.' });
  }

  let actualImages = [];
  try {
    actualImages = JSON.parse(existing.images_json || '[]');
    if (!Array.isArray(actualImages)) actualImages = [];
  } catch {
    actualImages = [];
  }

  const currentVis = parseVisibilityConfig(existing.listing_visibility_json);
  const nextVis = { ...currentVis };

  for (const field of ALLOWED_VISIBILITY_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(body, field)) {
      if (typeof body[field] !== 'boolean') {
        return res.status(400).json({ error: `Visibility flag "${field}" must be a boolean.` });
      }
      nextVis[field] = body[field];
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, 'photos')) {
    if (!body.photos || typeof body.photos !== 'object' || Array.isArray(body.photos)) {
      return res.status(400).json({ error: 'Visibility "photos" map must be a JSON object.' });
    }
    const nextPhotos = { ...(currentVis.photos || {}) };
    for (const [idxKey, val] of Object.entries(body.photos)) {
      if (!/^\d+$/.test(idxKey)) {
        return res.status(400).json({ error: `Invalid photo index "${idxKey}".` });
      }
      if (typeof val !== 'boolean') {
        return res.status(400).json({ error: `Visibility value for photo ${idxKey} must be a boolean.` });
      }
      const idxNum = Number(idxKey);
      if (idxNum >= 0 && idxNum < actualImages.length) {
        nextPhotos[idxKey] = val;
      }
    }
    if (Object.keys(nextPhotos).length > 0) {
      nextVis.photos = nextPhotos;
    }
  }

  try {
    db.exec('BEGIN IMMEDIATE');
    db.prepare("UPDATE listings SET listing_visibility_json = ?, updated_at = datetime('now') WHERE id = ?").run(
      JSON.stringify(nextVis),
      id
    );
    db.exec('COMMIT');
  } catch {
    try {
      db.exec('ROLLBACK');
    } catch {}
    return res.status(500).json({ error: 'Unable to update listing visibility settings safely.' });
  }

  const updated = db
    .prepare('SELECT l.*, u.name as owner_name, u.email as owner_email FROM listings l LEFT JOIN users u ON u.id = l.owner_id WHERE l.id = ?')
    .get(id);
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
  createNotification(db, {
    userId: existing.owner_id,
    type: 'AD_STATUS',
    title: `Advertisement "${existing.title}" — ${status}`,
    message: `Admin ${req.user.name} updated your advertisement status to ${status}.${updated.admin_notes ? ` Note: ${updated.admin_notes}` : ''}`,
    link: '/dashboard/owner?tab=ads',
  });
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
  res.json({ enquiry: maskWhatsAppByConsent(updated) });
});

app.patch('/api/admin/reviews/:id/visibility', requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM reviews WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Review not found.' });
  }
  const nextHidden = req.body?.is_hidden ? 1 : 0;
  db.prepare('UPDATE reviews SET is_hidden = ? WHERE id = ?').run(nextHidden, id);

  const stats = db
    .prepare('SELECT AVG(rating) as avg_r, COUNT(*) as cnt FROM reviews WHERE listing_id = ? AND IFNULL(is_hidden, 0) = 0')
    .get(existing.listing_id);
  db.prepare('UPDATE listings SET rating_avg = ?, review_count = ? WHERE id = ?').run(
    stats.cnt > 0 ? Number((stats.avg_r || 5).toFixed(1)) : 4.8,
    stats.cnt,
    existing.listing_id
  );

  const updated = db.prepare('SELECT * FROM reviews WHERE id = ?').get(id);
  res.json({ review: updated });
});

app.use('/api', createNotificationsRouter({ db, requireAuth }));

app.use(
  '/api',
  createMarketplaceRouter({
    db,
    hydrateShop,
    hydrateProduct,
    requireAuth,
    requireRole,
    normalizeWebsiteUrl,
    createNotification,
    notifyAdmins,
    maskWhatsAppByConsent,
    parseSafeJsonArray,
    classifyUploadCandidate,
    getAllReferencedUploadUrls,
    recordAdminAuditLog,
  })
);

app.use(
  '/api',
  createAdminCleanupRouter({
    db,
    UPLOADS_DIR,
    requireRole,
    classifyUploadCandidate,
    getAllReferencedUploadUrls,
    recordAdminAuditLog,
    maskWhatsAppByConsent,
  })
);

if (fs.existsSync(DIST_DIR)) {
  const staticDistOpts = {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.html')) {
        res.setHeader('Cache-Control', 'no-cache');
      }
    },
  };
  app.use('/Tripadvisor2u', express.static(DIST_DIR, staticDistOpts));
  app.use(express.static(DIST_DIR, staticDistOpts));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) return next();
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`A to Z Tour Guide server running at http://localhost:${PORT} (LAN: http://0.0.0.0:${PORT})`);
});
