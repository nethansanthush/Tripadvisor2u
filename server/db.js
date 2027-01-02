import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { normalizeSriLankaPhone } from './whatsapp.js';
import { getListingCoordinatesSync } from './geocoding.js';
import { getGnDivisionI18n } from './locations.js';
import { parseMapCoordinates, sanitizeGoogleMapsUrl } from '../shared/mapsLocation.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const GN_DIVISIONS_DATA_PATH = path.join(__dirname, 'gn-divisions-data.json');

export const DATA_DIR = process.env.DATA_DIR?.trim()
  ? path.resolve(process.env.DATA_DIR.trim())
  : path.resolve(process.cwd(), 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

export const DB_PATH = path.join(DATA_DIR, 'platform.db');
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('customer', 'business_owner', 'admin')),
      phone TEXT DEFAULT '',
      normalized_phone TEXT DEFAULT '',
      whatsapp TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
      approval_notes TEXT DEFAULT '',
      approved_by TEXT DEFAULT '',
      session_version INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS listings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      category TEXT NOT NULL CHECK (category IN ('hotels', 'restaurants', 'things-to-do', 'attractions', 'transport', 'tours')),
      transport_type TEXT DEFAULT NULL,
      short_description TEXT NOT NULL,
      description TEXT NOT NULL,
      country TEXT NOT NULL DEFAULT 'Sri Lanka',
      province TEXT NOT NULL,
      district TEXT NOT NULL,
      ds_division TEXT NOT NULL,
      town TEXT NOT NULL,
      address TEXT DEFAULT '',
      latitude REAL DEFAULT NULL,
      longitude REAL DEFAULT NULL,
      facilities_json TEXT NOT NULL DEFAULT '[]',
      price_lkr INTEGER DEFAULT 0,
      price_unit TEXT DEFAULT '',
      bookable INTEGER NOT NULL DEFAULT 1,
      availability TEXT NOT NULL DEFAULT 'Available Daily',
      contact_phone TEXT NOT NULL,
      contact_email TEXT DEFAULT '',
      whatsapp_number TEXT NOT NULL,
      website_url TEXT DEFAULT '',
      images_json TEXT NOT NULL DEFAULT '[]',
      vehicle_specs_json TEXT NOT NULL DEFAULT '{}',
      listing_visibility_json TEXT NOT NULL DEFAULT '{}',
      rating_avg REAL NOT NULL DEFAULT 4.8,
      review_count INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'CHANGES_REQUESTED')),
      admin_notes TEXT DEFAULT '',
      is_featured INTEGER NOT NULL DEFAULT 0,
      is_deal INTEGER NOT NULL DEFAULT 0,
      deal_title TEXT DEFAULT '',
      deal_discount_percent INTEGER DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      listing_id INTEGER NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      author_name TEXT NOT NULL,
      rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
      comment TEXT NOT NULL,
      is_hidden INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS enquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      listing_id INTEGER NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
      customer_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      customer_whatsapp TEXT DEFAULT '',
      whatsapp_consent INTEGER NOT NULL DEFAULT 0,
      subject TEXT DEFAULT 'General Enquiry',
      message TEXT NOT NULL,
      preferred_date TEXT DEFAULT '',
      guests INTEGER DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW', 'CONTACTED', 'RESOLVED')),
      admin_notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      listing_id INTEGER NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
      customer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      customer_whatsapp TEXT DEFAULT '',
      whatsapp_consent INTEGER NOT NULL DEFAULT 0,
      check_in_date TEXT NOT NULL,
      check_out_date TEXT DEFAULT '',
      guests INTEGER NOT NULL DEFAULT 1,
      total_price_lkr INTEGER NOT NULL DEFAULT 0,
      notes TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'CONFIRMED' CHECK (status IN ('CONFIRMED', 'PENDING', 'CANCELLED')),
      owner_notes TEXT DEFAULT '',
      admin_notes TEXT DEFAULT '',
      updated_at TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS advertisements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      listing_id INTEGER REFERENCES listings(id) ON DELETE SET NULL,
      ad_type TEXT NOT NULL CHECK (ad_type IN (
        'Featured Listing',
        'Sponsored Listing',
        'Homepage Advertisement',
        'Banner Advertisement',
        'Premium Business Profile',
        'Special Deal',
        'Seasonal Promotion',
        'Location-based Promotion',
        'Category-based Promotion'
      )),
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      target_province TEXT DEFAULT '',
      target_district TEXT DEFAULT '',
      target_category TEXT DEFAULT '',
      discount_text TEXT DEFAULT '',
      banner_image TEXT DEFAULT '',
      start_date TEXT DEFAULT '',
      end_date TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'CHANGES_REQUESTED')),
      admin_notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL CHECK (type IN (
        'BOOKING',
        'ENQUIRY',
        'LISTING_STATUS',
        'AD_STATUS',
        'ACCOUNT_STATUS',
        'REVIEW',
        'SHOP_STATUS',
        'PRODUCT_STATUS',
        'MARKETPLACE_ENQUIRY',
        'SYSTEM'
      )),
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      link TEXT DEFAULT '',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS shops (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      slug TEXT UNIQUE,
      tagline TEXT DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'General Marketplace',
      country TEXT NOT NULL DEFAULT 'Sri Lanka',
      province TEXT DEFAULT '',
      district TEXT DEFAULT '',
      ds_division TEXT DEFAULT '',
      town TEXT DEFAULT '',
      address TEXT DEFAULT '',
      contact_phone TEXT NOT NULL DEFAULT '',
      contact_email TEXT DEFAULT '',
      whatsapp_number TEXT NOT NULL,
      website_url TEXT DEFAULT '',
      logo_image TEXT DEFAULT '',
      banner_image TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'CHANGES_REQUESTED')),
      is_featured INTEGER NOT NULL DEFAULT 0,
      admin_notes TEXT DEFAULT '',
      approved_by TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shop_id INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
      owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      short_description TEXT DEFAULT '',
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      price_lkr INTEGER NOT NULL DEFAULT 0,
      price_unit TEXT DEFAULT 'per item',
      quantity INTEGER NOT NULL DEFAULT 1,
      availability TEXT NOT NULL DEFAULT 'In Stock' CHECK (availability IN ('In Stock', 'Limited Stock', 'Made to Order', 'Out of Stock')),
      images_json TEXT NOT NULL DEFAULT '[]',
      whatsapp_number TEXT NOT NULL,
      contact_phone TEXT DEFAULT '',
      pickup_or_delivery TEXT DEFAULT 'Islandwide Delivery & Shop Pickup',
      status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'CHANGES_REQUESTED')),
      is_featured INTEGER NOT NULL DEFAULT 0,
      admin_notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS product_enquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      shop_id INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
      customer_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      customer_whatsapp TEXT DEFAULT '',
      whatsapp_consent INTEGER NOT NULL DEFAULT 0,
      quantity_requested INTEGER NOT NULL DEFAULT 1,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW', 'CONTACTED', 'RESOLVED')),
      seller_notes TEXT DEFAULT '',
      admin_notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS favorites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      listing_id INTEGER REFERENCES listings(id) ON DELETE CASCADE,
      product_id INTEGER REFERENCES products(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      CHECK (listing_id IS NOT NULL OR product_id IS NOT NULL)
    );

    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used_at TEXT DEFAULT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS owner_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      business_name TEXT DEFAULT '',
      business_type TEXT DEFAULT '',
      registration_number TEXT DEFAULT '',
      business_description TEXT DEFAULT '',
      province TEXT DEFAULT '',
      district TEXT DEFAULT '',
      ds_division TEXT DEFAULT '',
      town TEXT DEFAULT '',
      gn_division_id INTEGER DEFAULT NULL REFERENCES gn_divisions(id) ON DELETE SET NULL,
      latitude REAL DEFAULT NULL,
      longitude REAL DEFAULT NULL,
      google_maps_url TEXT DEFAULT '',
      address TEXT DEFAULT '',
      verification_document TEXT DEFAULT '',
      profile_photo_1 TEXT DEFAULT '',
      profile_photo_2 TEXT DEFAULT '',
      profile_photo_3 TEXT DEFAULT '',
      profile_photos_visibility_json TEXT NOT NULL DEFAULT '{"photo_1":false,"photo_2":false,"photo_3":false}',
      is_featured INTEGER NOT NULL DEFAULT 0,
      featured_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS admin_audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      admin_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      action TEXT NOT NULL,
      target_entity_type TEXT NOT NULL,
      target_entity_id INTEGER NOT NULL,
      target_role TEXT DEFAULT '',
      details_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS gn_divisions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      gn_code TEXT NOT NULL UNIQUE,
      gn_number TEXT NOT NULL DEFAULT '',
      name TEXT NOT NULL,
      province TEXT NOT NULL,
      province_code TEXT NOT NULL DEFAULT '',
      district TEXT NOT NULL,
      district_code TEXT NOT NULL DEFAULT '',
      ds_division TEXT NOT NULL,
      ds_division_code TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sub_categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      main_category TEXT NOT NULL CHECK (main_category IN ('hotels', 'restaurants', 'things-to-do', 'attractions', 'transport', 'tours')),
      name TEXT NOT NULL,
      slug TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(main_category, slug)
    );

    CREATE TABLE IF NOT EXISTS languages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL UNIQUE,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS listing_languages (
      listing_id INTEGER NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
      language_id INTEGER NOT NULL REFERENCES languages(id) ON DELETE CASCADE,
      PRIMARY KEY (listing_id, language_id)
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_favorites_user_listing
      ON favorites(user_id, listing_id) WHERE listing_id IS NOT NULL;
    CREATE UNIQUE INDEX IF NOT EXISTS idx_favorites_user_product
      ON favorites(user_id, product_id) WHERE product_id IS NOT NULL;
    CREATE INDEX IF NOT EXISTS idx_notifications_user_read
      ON notifications(user_id, is_read, id DESC);
    CREATE INDEX IF NOT EXISTS idx_shops_status_owner
      ON shops(status, owner_id);
    CREATE INDEX IF NOT EXISTS idx_products_status_shop
      ON products(status, shop_id);
    CREATE INDEX IF NOT EXISTS idx_product_enquiries_shop_status
      ON product_enquiries(shop_id, status);
    CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_hash
      ON password_reset_tokens(token_hash);
    CREATE INDEX IF NOT EXISTS idx_owner_profiles_user_id
      ON owner_profiles(user_id);
    CREATE INDEX IF NOT EXISTS idx_gn_divisions_province
      ON gn_divisions(province);
    CREATE INDEX IF NOT EXISTS idx_gn_divisions_district
      ON gn_divisions(district);
    CREATE INDEX IF NOT EXISTS idx_gn_divisions_ds_division
      ON gn_divisions(ds_division);
    CREATE INDEX IF NOT EXISTS idx_gn_divisions_gn_code
      ON gn_divisions(gn_code);
    CREATE INDEX IF NOT EXISTS idx_gn_divisions_hierarchy
      ON gn_divisions(province, district, ds_division, is_active);
    CREATE INDEX IF NOT EXISTS idx_sub_categories_cat_active
      ON sub_categories(main_category, is_active, sort_order, id);
    CREATE INDEX IF NOT EXISTS idx_listing_languages_lang
      ON listing_languages(language_id, listing_id);

    CREATE TABLE IF NOT EXISTS whatsapp_notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      event_key TEXT NOT NULL,
      recipient_phone TEXT DEFAULT '',
      normalized_phone TEXT DEFAULT '',
      message_preview TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed')),
      provider TEXT DEFAULT 'whatsapp_cloud_api',
      provider_message_id TEXT DEFAULT '',
      error_reason TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, event_key)
    );
    CREATE INDEX IF NOT EXISTS idx_whatsapp_notifications_status
      ON whatsapp_notifications(status, created_at);
  `);
  db.exec(
    "UPDATE OR IGNORE whatsapp_notifications SET event_key = 'business_approved' WHERE event_key = 'business_owner_approval';"
  );

  const userCols = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
  if (!userCols.includes('status')) {
    db.exec("ALTER TABLE users ADD COLUMN status TEXT NOT NULL DEFAULT 'APPROVED';");
  }
  if (!userCols.includes('approval_notes')) {
    db.exec("ALTER TABLE users ADD COLUMN approval_notes TEXT DEFAULT '';");
  }
  if (!userCols.includes('approved_by')) {
    db.exec("ALTER TABLE users ADD COLUMN approved_by TEXT DEFAULT '';");
  }
  if (!userCols.includes('session_version')) {
    db.exec('ALTER TABLE users ADD COLUMN session_version INTEGER NOT NULL DEFAULT 1;');
  }

  // Safely migrate users table so email can be NULL when a user registers with Phone only,
  // and add normalized_phone without losing any existing user records, IDs, or foreign keys.
  const usersTableInfo = db.prepare('PRAGMA table_info(users)').all();
  const emailColInfo = usersTableInfo.find((c) => c.name === 'email');
  const hasNormalizedPhoneCol = usersTableInfo.some((c) => c.name === 'normalized_phone');
  if (emailColInfo && emailColInfo.notnull === 1) {
    db.exec('PRAGMA foreign_keys = OFF;');
    try {
      db.exec('BEGIN IMMEDIATE;');
      const existingCount = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
      db.exec(`
        CREATE TABLE users_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          email TEXT UNIQUE,
          password_hash TEXT NOT NULL,
          role TEXT NOT NULL CHECK (role IN ('customer', 'business_owner', 'admin')),
          phone TEXT DEFAULT '',
          normalized_phone TEXT DEFAULT '',
          whatsapp TEXT DEFAULT '',
          status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
          approval_notes TEXT DEFAULT '',
          approved_by TEXT DEFAULT '',
          session_version INTEGER NOT NULL DEFAULT 1,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
      `);
      const existingRows = db
        .prepare(
          'SELECT id, name, email, password_hash, role, phone, whatsapp, status, approval_notes, approved_by, session_version, created_at FROM users'
        )
        .all();
      const insertStmt = db.prepare(`
        INSERT INTO users_new (
          id, name, email, password_hash, role, phone, normalized_phone, whatsapp,
          status, approval_notes, approved_by, session_version, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const r of existingRows) {
        const cleanEmail = String(r.email || '').trim().toLowerCase();
        const normPhone = normalizeSriLankaPhone(r.phone);
        insertStmt.run(
          r.id,
          r.name,
          cleanEmail || null,
          r.password_hash,
          r.role,
          r.phone || '',
          normPhone || '',
          r.whatsapp || '',
          r.status,
          r.approval_notes || '',
          r.approved_by || '',
          Number(r.session_version ?? 1),
          r.created_at
        );
      }
      const migratedCount = db.prepare('SELECT COUNT(*) as c FROM users_new').get().c;
      if (migratedCount !== existingCount) {
        throw new Error('Users migration count mismatch.');
      }
      db.exec('DROP TABLE users;');
      db.exec('ALTER TABLE users_new RENAME TO users;');
      const fkErrors = db.prepare('PRAGMA foreign_key_check').all();
      if (fkErrors.length > 0) {
        throw new Error('Foreign key check failed after users migration.');
      }
      db.exec('COMMIT;');
    } catch (err) {
      try {
        db.exec('ROLLBACK;');
      } catch {}
      db.exec('PRAGMA foreign_keys = ON;');
      throw err;
    }
    db.exec('PRAGMA foreign_keys = ON;');
  } else if (!hasNormalizedPhoneCol) {
    db.exec("ALTER TABLE users ADD COLUMN normalized_phone TEXT DEFAULT '';");
  }

  const usersToBackfill = db
    .prepare("SELECT id, email, phone, normalized_phone FROM users WHERE IFNULL(phone, '') != '' AND IFNULL(normalized_phone, '') = ''")
    .all();
  if (usersToBackfill.length > 0) {
    const updPhoneStmt = db.prepare('UPDATE users SET normalized_phone = ? WHERE id = ?');
    for (const row of usersToBackfill) {
      const norm = normalizeSriLankaPhone(row.phone);
      if (norm) updPhoneStmt.run(norm, row.id);
    }
  }
  db.exec("UPDATE users SET email = NULL WHERE email IS NOT NULL AND TRIM(email) = '';");
  db.exec('CREATE INDEX IF NOT EXISTS idx_users_normalized_phone ON users(normalized_phone);');
  const dupPhoneRow = db
    .prepare(
      "SELECT normalized_phone FROM users WHERE IFNULL(normalized_phone, '') != '' GROUP BY normalized_phone HAVING COUNT(*) > 1 LIMIT 1"
    )
    .get();
  if (!dupPhoneRow) {
    db.exec(
      "CREATE UNIQUE INDEX IF NOT EXISTS idx_users_normalized_phone_unique ON users(normalized_phone) WHERE IFNULL(normalized_phone, '') != '';"
    );
  }

  const resetTokenCols = db.prepare('PRAGMA table_info(password_reset_tokens)').all().map((c) => c.name);
  if (!resetTokenCols.includes('attempts')) {
    db.exec('ALTER TABLE password_reset_tokens ADD COLUMN attempts INTEGER NOT NULL DEFAULT 0;');
  }

  const listingCols = db.prepare('PRAGMA table_info(listings)').all().map((c) => c.name);
  if (!listingCols.includes('website_url')) {
    db.exec("ALTER TABLE listings ADD COLUMN website_url TEXT DEFAULT '';");
  }
  if (!listingCols.includes('vehicle_specs_json')) {
    db.exec("ALTER TABLE listings ADD COLUMN vehicle_specs_json TEXT NOT NULL DEFAULT '{}';");
  }
  if (!listingCols.includes('listing_visibility_json')) {
    db.exec("ALTER TABLE listings ADD COLUMN listing_visibility_json TEXT NOT NULL DEFAULT '{}';");
  }
  if (!listingCols.includes('gn_division_id')) {
    db.exec('ALTER TABLE listings ADD COLUMN gn_division_id INTEGER DEFAULT NULL REFERENCES gn_divisions(id) ON DELETE SET NULL;');
  }
  if (!listingCols.includes('sub_category_id')) {
    db.exec('ALTER TABLE listings ADD COLUMN sub_category_id INTEGER DEFAULT NULL REFERENCES sub_categories(id) ON DELETE SET NULL;');
  }
  if (!listingCols.includes('sub_category')) {
    db.exec('ALTER TABLE listings ADD COLUMN sub_category TEXT DEFAULT NULL;');
  }
  db.exec('CREATE INDEX IF NOT EXISTS idx_listings_gn_division_id ON listings(gn_division_id);');
  db.exec('CREATE INDEX IF NOT EXISTS idx_listings_sub_category_id ON listings(sub_category_id);');
  db.exec('CREATE INDEX IF NOT EXISTS idx_listings_price_lkr ON listings(price_lkr);');

  const bookingCols = db.prepare('PRAGMA table_info(bookings)').all().map((c) => c.name);
  if (!bookingCols.includes('owner_notes')) {
    db.exec("ALTER TABLE bookings ADD COLUMN owner_notes TEXT DEFAULT '';");
  }
  if (!bookingCols.includes('admin_notes')) {
    db.exec("ALTER TABLE bookings ADD COLUMN admin_notes TEXT DEFAULT '';");
  }
  if (!bookingCols.includes('updated_at')) {
    db.exec("ALTER TABLE bookings ADD COLUMN updated_at TEXT DEFAULT '';");
  }

  const reviewCols = db.prepare('PRAGMA table_info(reviews)').all().map((c) => c.name);
  if (!reviewCols.includes('is_hidden')) {
    db.exec('ALTER TABLE reviews ADD COLUMN is_hidden INTEGER NOT NULL DEFAULT 0;');
  }

  const ownerProfileCols = db.prepare('PRAGMA table_info(owner_profiles)').all().map((c) => c.name);
  if (!ownerProfileCols.includes('profile_photo_1')) {
    db.exec("ALTER TABLE owner_profiles ADD COLUMN profile_photo_1 TEXT DEFAULT '';");
  }
  if (!ownerProfileCols.includes('profile_photo_2')) {
    db.exec("ALTER TABLE owner_profiles ADD COLUMN profile_photo_2 TEXT DEFAULT '';");
  }
  if (!ownerProfileCols.includes('profile_photo_3')) {
    db.exec("ALTER TABLE owner_profiles ADD COLUMN profile_photo_3 TEXT DEFAULT '';");
  }
  if (!ownerProfileCols.includes('profile_photos_visibility_json')) {
    db.exec(
      `ALTER TABLE owner_profiles ADD COLUMN profile_photos_visibility_json TEXT NOT NULL DEFAULT '{"photo_1":false,"photo_2":false,"photo_3":false}';`
    );
  }
  if (!ownerProfileCols.includes('is_featured')) {
    db.exec('ALTER TABLE owner_profiles ADD COLUMN is_featured INTEGER NOT NULL DEFAULT 0;');
  }
  if (!ownerProfileCols.includes('featured_order')) {
    db.exec('ALTER TABLE owner_profiles ADD COLUMN featured_order INTEGER NOT NULL DEFAULT 0;');
  }
  if (!ownerProfileCols.includes('gn_division_id')) {
    db.exec('ALTER TABLE owner_profiles ADD COLUMN gn_division_id INTEGER DEFAULT NULL REFERENCES gn_divisions(id) ON DELETE SET NULL;');
  }
  if (!ownerProfileCols.includes('latitude')) {
    db.exec('ALTER TABLE owner_profiles ADD COLUMN latitude REAL DEFAULT NULL;');
  }
  if (!ownerProfileCols.includes('longitude')) {
    db.exec('ALTER TABLE owner_profiles ADD COLUMN longitude REAL DEFAULT NULL;');
  }
  if (!ownerProfileCols.includes('google_maps_url')) {
    db.exec("ALTER TABLE owner_profiles ADD COLUMN google_maps_url TEXT DEFAULT '';");
  }
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_owner_profiles_featured
      ON owner_profiles(is_featured, featured_order);
    CREATE INDEX IF NOT EXISTS idx_owner_profiles_gn_division_id
      ON owner_profiles(gn_division_id);
  `);

  seedGnDivisionsIfEmpty(db);
  seedSubCategoriesIfEmpty(db);
  seedLanguagesIfEmpty(db);
}

export const MAIN_CATEGORY_LIST = [
  { key: 'hotels', label: 'Hotels' },
  { key: 'restaurants', label: 'Restaurants' },
  { key: 'things-to-do', label: 'Things to Do' },
  { key: 'attractions', label: 'Attractions' },
  { key: 'transport', label: 'Transport' },
  { key: 'tours', label: 'Tours' },
];

export function slugifyTaxonomy(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/\+/g, ' plus ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const DEFAULT_SUB_CATEGORIES = {
  hotels: [
    'Luxury Resorts & Villas',
    'Boutique Hotels',
    'Eco Lodges & Cabanas',
    'City & Business Hotels',
    'Guesthouses & Homestays',
  ],
  restaurants: [
    'Sri Lankan Rice & Curry',
    'Coastal Seafood',
    'Fine Dining & Roofbars',
    'Cafes & Bakeries',
    'Vegetarian & Wellness Dining',
  ],
  'things-to-do': [
    'Wildlife Safaris',
    'Whale & Dolphin Watching',
    'Tea Trail & Culinary Classes',
    'Water Sports & Diving',
    'Hiking & Nature Trails',
  ],
  attractions: [
    'UNESCO Heritage & Ancient Cities',
    'Sacred Temples & Shrines',
    'National Parks & Sanctuaries',
    'Waterfalls & Scenic Viewpoints',
    'Colonial Forts & Museums',
  ],
  tours: [
    '1 Day Tour',
    '2 Day Tour',
    '3 Day Tour',
    '7 Day Tour',
    '14 Day Tour',
    'Custom Tour',
  ],
  transport: [
    'Bike Rentals',
    'Car Rentals',
    'Van Rentals',
    'Driver Services',
    'Airport Transfers',
    'Tourist Transport',
    'Private Vehicles',
    'Vehicle Only',
    'Vehicle + Driver',
    'Driver Only',
    'Guide Only',
    'Vehicle + Driver + Guide',
  ],
};

const DEFAULT_LANGUAGES = [
  { code: 'si', name: 'Sinhala', sort_order: 1 },
  { code: 'ta', name: 'Tamil', sort_order: 2 },
  { code: 'zh', name: 'Chinese', sort_order: 3 },
  { code: 'ar', name: 'Arabic', sort_order: 4 },
];

export function seedSubCategoriesIfEmpty(targetDb = db) {
  const existing = targetDb.prepare('SELECT COUNT(*) AS c FROM sub_categories').get().c;
  if (existing > 0) {
    return { seeded: 0, alreadyPopulated: true, total: existing };
  }
  const stmt = targetDb.prepare(`
    INSERT OR IGNORE INTO sub_categories (main_category, name, slug, sort_order, is_active)
    VALUES (?, ?, ?, ?, 1)
  `);
  let inserted = 0;
  targetDb.exec('BEGIN IMMEDIATE;');
  try {
    for (const [mainCat, names] of Object.entries(DEFAULT_SUB_CATEGORIES)) {
      names.forEach((name, idx) => {
        const info = stmt.run(mainCat, name, slugifyTaxonomy(name), idx + 1);
        if (info.changes > 0) inserted++;
      });
    }
    targetDb.exec('COMMIT;');
  } catch (err) {
    try {
      targetDb.exec('ROLLBACK;');
    } catch {}
    throw err;
  }
  return { seeded: inserted, alreadyPopulated: false, total: inserted };
}

export function seedLanguagesIfEmpty(targetDb = db) {
  const existing = targetDb.prepare('SELECT COUNT(*) AS c FROM languages').get().c;
  if (existing > 0) {
    return { seeded: 0, alreadyPopulated: true, total: existing };
  }
  const stmt = targetDb.prepare(`
    INSERT OR IGNORE INTO languages (code, name, sort_order, is_active)
    VALUES (?, ?, ?, 1)
  `);
  let inserted = 0;
  targetDb.exec('BEGIN IMMEDIATE;');
  try {
    for (const lang of DEFAULT_LANGUAGES) {
      const info = stmt.run(lang.code, lang.name, lang.sort_order);
      if (info.changes > 0) inserted++;
    }
    targetDb.exec('COMMIT;');
  } catch (err) {
    try {
      targetDb.exec('ROLLBACK;');
    } catch {}
    throw err;
  }
  return { seeded: inserted, alreadyPopulated: false, total: inserted };
}

export function seedGnDivisionsIfEmpty(targetDb = db, dataPath = GN_DIVISIONS_DATA_PATH) {
  const existing = targetDb.prepare('SELECT COUNT(*) AS c FROM gn_divisions').get().c;
  if (existing > 0) {
    return { imported: 0, alreadyPopulated: true, total: existing };
  }
  if (!fs.existsSync(dataPath)) {
    return { imported: 0, alreadyPopulated: false, total: 0 };
  }
  const raw = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
  const records = Array.isArray(raw?.records) ? raw.records : [];
  if (records.length === 0) {
    return { imported: 0, alreadyPopulated: false, total: 0 };
  }

  const insertStmt = targetDb.prepare(`
    INSERT OR IGNORE INTO gn_divisions (
      gn_code, gn_number, name, province, province_code,
      district, district_code, ds_division, ds_division_code, is_active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);

  let inserted = 0;
  targetDb.exec('BEGIN IMMEDIATE;');
  try {
    for (const r of records) {
      const gnCode = String(r.gn_code || '').trim();
      const name = String(r.name || '').trim();
      const province = String(r.province || '').trim();
      const district = String(r.district || '').trim();
      const dsDivision = String(r.ds_division || '').trim();
      if (!gnCode || !name || !province || !district || !dsDivision) continue;
      const info = insertStmt.run(
        gnCode,
        String(r.gn_number || '').trim(),
        name,
        province,
        String(r.province_code || '').trim(),
        district,
        String(r.district_code || '').trim(),
        dsDivision,
        String(r.ds_division_code || '').trim()
      );
      if (info.changes > 0) inserted++;
    }
    targetDb.exec('COMMIT;');
  } catch (err) {
    try {
      targetDb.exec('ROLLBACK;');
    } catch {
      // ignore rollback errors
    }
    throw err;
  }

  const total = targetDb.prepare('SELECT COUNT(*) AS c FROM gn_divisions').get().c;
  return { imported: inserted, alreadyPopulated: false, total };
}

export const OWNER_PROFILE_PHOTO_SLOTS = ['photo_1', 'photo_2', 'photo_3'];

export function parseOwnerPhotosVisibility(raw) {
  let parsed = {};
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw || '{}');
    } catch {
      parsed = {};
    }
  } else if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    parsed = raw;
  }
  return {
    photo_1: parsed?.photo_1 === true,
    photo_2: parsed?.photo_2 === true,
    photo_3: parsed?.photo_3 === true,
  };
}

export function hydrateOwnerProfile(row) {
  if (!row) return null;
  const gnCode = row._gn_code || row.gn_division_code || '';
  const gnI18n = gnCode ? getGnDivisionI18n(gnCode) : { name_si: '', name_ta: '' };
  const gnDivision = row.gn_division_id && (row._gn_name || row.gn_division_name)
    ? {
        id: Number(row.gn_division_id),
        name: row._gn_name || row.gn_division_name,
        name_si: row._gn_name_si || row.gn_division_name_si || gnI18n.name_si || '',
        name_ta: row._gn_name_ta || row.gn_division_name_ta || gnI18n.name_ta || '',
        gn_code: gnCode,
        gn_number: row._gn_number || row.gn_division_number || '',
      }
    : null;
  return {
    id: row.id,
    user_id: row.user_id,
    business_name: row.business_name || '',
    business_type: row.business_type || '',
    registration_number: row.registration_number || '',
    business_description: row.business_description || '',
    province: row.province || '',
    district: row.district || '',
    ds_division: row.ds_division || '',
    town: row.town || '',
    gn_division_id: row.gn_division_id ? Number(row.gn_division_id) : null,
    gn_division: gnDivision,
    latitude: (() => {
      const coords = parseMapCoordinates(row.latitude, row.longitude);
      return coords.valid && !coords.empty ? coords.latitude : null;
    })(),
    longitude: (() => {
      const coords = parseMapCoordinates(row.latitude, row.longitude);
      return coords.valid && !coords.empty ? coords.longitude : null;
    })(),
    google_maps_url: sanitizeGoogleMapsUrl(row.google_maps_url),
    address: row.address || '',
    verification_document: row.verification_document || '',
    profile_photo_1: row.profile_photo_1 || '',
    profile_photo_2: row.profile_photo_2 || '',
    profile_photo_3: row.profile_photo_3 || '',
    profile_photos_visibility: parseOwnerPhotosVisibility(row.profile_photos_visibility_json),
    is_featured: Boolean(row.is_featured),
    featured_order: Number(row.featured_order || 0),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export function sanitizeOwnerProfileForPublic(profile, options = {}) {
  if (!profile) return null;
  const ownerStatus = options.ownerStatus ?? profile.owner_status ?? profile.status;
  if (ownerStatus !== 'APPROVED') return null;
  const ownerRole = options.ownerRole ?? profile.owner_role ?? profile.role;
  if (ownerRole !== undefined && ownerRole !== null && ownerRole !== 'business_owner') {
    return null;
  }

  const vis = parseOwnerPhotosVisibility(
    profile.profile_photos_visibility ?? profile.profile_photos_visibility_json
  );
  const fileExists = typeof options.fileExists === 'function' ? options.fileExists : null;
  const verifiedPhotos = [];

  for (const [slotKey, colKey] of [
    ['photo_1', 'profile_photo_1'],
    ['photo_2', 'profile_photo_2'],
    ['photo_3', 'profile_photo_3'],
  ]) {
    if (vis[slotKey] !== true) continue;
    const rawPath = String(profile[colKey] || '').trim();
    if (!rawPath || !rawPath.startsWith('/uploads/')) continue;
    if (fileExists && !fileExists(rawPath)) continue;
    verifiedPhotos.push(rawPath);
  }

  const businessName = String(profile.business_name || '').trim();
  const businessType = String(profile.business_type || '').trim();
  const businessDescription = String(profile.business_description || '').trim();
  const province = String(profile.province || '').trim();
  const district = String(profile.district || '').trim();
  const dsDivision = String(profile.ds_division || '').trim();
  const town = String(profile.town || '').trim();
  const gnDivisionId = profile.gn_division_id ? Number(profile.gn_division_id) : null;
  const coordsCheck = parseMapCoordinates(profile.latitude, profile.longitude);
  const latitude = coordsCheck.valid && !coordsCheck.empty ? coordsCheck.latitude : null;
  const longitude = coordsCheck.valid && !coordsCheck.empty ? coordsCheck.longitude : null;
  const googleMapsUrl = sanitizeGoogleMapsUrl(profile.google_maps_url);
  const gnCode = profile._gn_code || profile.gn_division_code || '';
  const gnI18n = gnCode ? getGnDivisionI18n(gnCode) : { name_si: '', name_ta: '' };
  const gnDivision = profile.gn_division && typeof profile.gn_division === 'object'
    ? profile.gn_division
    : gnDivisionId && (profile._gn_name || profile.gn_division_name)
      ? {
          id: gnDivisionId,
          name: profile._gn_name || profile.gn_division_name,
          name_si: profile._gn_name_si || profile.gn_division_name_si || gnI18n.name_si || '',
          name_ta: profile._gn_name_ta || profile.gn_division_name_ta || gnI18n.name_ta || '',
          gn_code: gnCode,
          gn_number: profile._gn_number || profile.gn_division_number || '',
        }
      : null;

  if (!businessName && verifiedPhotos.length === 0) {
    return null;
  }

  return {
    business_name: businessName,
    business_type: businessType,
    ...(businessDescription ? { business_description: businessDescription } : {}),
    ...(province ? { province } : {}),
    ...(district ? { district } : {}),
    ...(dsDivision ? { ds_division: dsDivision } : {}),
    ...(town ? { town } : {}),
    ...(gnDivisionId ? { gn_division_id: gnDivisionId } : {}),
    ...(gnDivision ? { gn_division: gnDivision } : {}),
    ...(latitude !== null && longitude !== null ? { latitude, longitude } : {}),
    ...(googleMapsUrl ? { google_maps_url: googleMapsUrl } : {}),
    verified_photos: verifiedPhotos,
    is_featured: Boolean(profile.is_featured),
    featured_order: Number(profile.featured_order || 0),
  };
}

export function recordAdminAuditLog(database, {
  adminUserId = null,
  action,
  targetEntityType,
  targetEntityId,
  targetRole = '',
  details = {},
}) {
  if (!database || !action || !targetEntityType || !Number.isInteger(Number(targetEntityId))) {
    return;
  }
  database
    .prepare(`
      INSERT INTO admin_audit_logs (admin_user_id, action, target_entity_type, target_entity_id, target_role, details_json)
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    .run(
      adminUserId ? Number(adminUserId) : null,
      String(action).trim(),
      String(targetEntityType).trim(),
      Number(targetEntityId),
      String(targetRole || '').trim(),
      JSON.stringify(details && typeof details === 'object' ? details : {})
    );
}

export const ALLOWED_VISIBILITY_FIELDS = [
  'business_name',
  'owner_name',
  'phone',
  'whatsapp',
  'email',
  'website',
  'description',
  'address',
  'province',
  'district',
  'ds_division',
  'town',
  'vehicle_info',
];

export function parseVisibilityConfig(raw) {
  let parsed = {};
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw || '{}');
    } catch {
      parsed = {};
    }
  } else if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    parsed = raw;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    parsed = {};
  }

  const clean = {};
  for (const field of ALLOWED_VISIBILITY_FIELDS) {
    if (typeof parsed[field] === 'boolean') {
      clean[field] = parsed[field];
    }
  }
  if (parsed.photos && typeof parsed.photos === 'object' && !Array.isArray(parsed.photos)) {
    const cleanPhotos = {};
    for (const [k, v] of Object.entries(parsed.photos)) {
      if (/^\d+$/.test(k) && typeof v === 'boolean') {
        cleanPhotos[k] = v;
      }
    }
    if (Object.keys(cleanPhotos).length > 0) {
      clean.photos = cleanPhotos;
    }
  }
  return clean;
}

export function hydrateListing(row) {
  if (!row) return null;
  let facilities = [];
  let images = [];
  let vehicleSpecs = {};
  let languages = [];
  try {
    facilities = JSON.parse(row.facilities_json || '[]');
  } catch {
    facilities = [];
  }
  try {
    images = JSON.parse(row.images_json || '[]');
  } catch {
    images = [];
  }
  try {
    const parsedSpecs = JSON.parse(row.vehicle_specs_json || '{}');
    vehicleSpecs = parsedSpecs && typeof parsedSpecs === 'object' && !Array.isArray(parsedSpecs) ? parsedSpecs : {};
  } catch {
    vehicleSpecs = {};
  }
  if (Array.isArray(row.languages)) {
    languages = row.languages;
  } else if (typeof row._languages_json === 'string') {
    try {
      const parsedLangs = JSON.parse(row._languages_json || '[]');
      languages = Array.isArray(parsedLangs) ? parsedLangs.filter((l) => l && l.code) : [];
    } catch {
      languages = [];
    }
  } else if (row.id) {
    try {
      languages = db
        .prepare(
          `SELECT lg.id, lg.code, lg.name
           FROM listing_languages ll
           JOIN languages lg ON lg.id = ll.language_id
           WHERE ll.listing_id = ? AND lg.is_active = 1
           ORDER BY lg.sort_order ASC, lg.id ASC`
        )
        .all(row.id);
    } catch {
      languages = [];
    }
  }

  const gnCode = row._gn_code || row.gn_division_code || '';
  const gnI18n = gnCode ? getGnDivisionI18n(gnCode) : { name_si: '', name_ta: '' };
  const gnDivision = row.gn_division_id && (row._gn_name || row.gn_division_name)
    ? {
        id: Number(row.gn_division_id),
        name: row._gn_name || row.gn_division_name,
        name_si: gnI18n.name_si,
        name_ta: gnI18n.name_ta,
        gn_code: gnCode,
        gn_number: row._gn_number || row.gn_division_number || '',
      }
    : null;

  const subCatName = row._sub_cat_name || row.sub_category || (row.category === 'transport' ? row.transport_type : null) || null;

  const cleaned = { ...row };
  delete cleaned._languages_json;
  delete cleaned._gn_name;
  delete cleaned._gn_code;
  delete cleaned._gn_number;
  delete cleaned._sub_cat_name;

  const safeCoords = getListingCoordinatesSync(row);
  return {
    ...cleaned,
    gn_division_id: row.gn_division_id ?? null,
    gn_division: gnDivision,
    sub_category_id: row.sub_category_id ?? null,
    sub_category: subCatName,
    languages,
    latitude: safeCoords.latitude,
    longitude: safeCoords.longitude,
    facilities,
    images,
    vehicle_specs: vehicleSpecs,
    visibility: parseVisibilityConfig(row.listing_visibility_json),
    bookable: Boolean(row.bookable),
    is_featured: Boolean(row.is_featured),
    is_deal: Boolean(row.is_deal),
  };
}

export function sanitizeListingForPublic(listing) {
  if (!listing) return null;
  const vis = parseVisibilityConfig(listing.visibility ?? listing.listing_visibility_json);
  const out = { ...listing };

  delete out.listing_visibility_json;
  delete out.visibility;
  delete out.admin_notes;
  delete out.images_json;
  delete out.vehicle_specs_json;

  const photoFlags = vis.photos || {};
  out.images = (Array.isArray(listing.images) ? listing.images : []).filter(
    (_img, idx) => photoFlags[String(idx)] !== false
  );

  if (vis.business_name === false) delete out.name;
  if (vis.owner_name === false) delete out.owner_name;
  if (vis.phone === false) delete out.contact_phone;
  if (vis.whatsapp === false) delete out.whatsapp_number;
  if (vis.email === false) delete out.contact_email;
  if (vis.website === false) delete out.website_url;
  if (vis.description === false) {
    delete out.short_description;
    delete out.description;
  }
  if (vis.address === false) delete out.address;
  if (vis.province === false) delete out.province;
  if (vis.district === false) delete out.district;
  if (vis.ds_division === false) delete out.ds_division;
  if (vis.town === false) {
    delete out.town;
    delete out.gn_division;
  }
  if (vis.vehicle_info === false) delete out.vehicle_specs;

  return out;
}

export function hydrateShop(row) {
  if (!row) return null;
  return {
    ...row,
    is_featured: Boolean(row.is_featured),
  };
}

export function hydrateProduct(row) {
  if (!row) return null;
  let images = [];
  try {
    images = JSON.parse(row.images_json || '[]');
  } catch {
    images = [];
  }
  return {
    ...row,
    images,
    is_featured: Boolean(row.is_featured),
  };
}
