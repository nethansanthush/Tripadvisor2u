import path from 'node:path';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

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
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('customer', 'business_owner', 'admin')),
      phone TEXT DEFAULT '',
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
      latitude REAL DEFAULT 6.9271,
      longitude REAL DEFAULT 79.8612,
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
  `);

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

  const resetTokenCols = db.prepare('PRAGMA table_info(password_reset_tokens)').all().map((c) => c.name);
  if (!resetTokenCols.includes('attempts')) {
    db.exec('ALTER TABLE password_reset_tokens ADD COLUMN attempts INTEGER NOT NULL DEFAULT 0;');
  }

  const listingCols = db.prepare('PRAGMA table_info(listings)').all().map((c) => c.name);
  if (!listingCols.includes('website_url')) {
    db.exec("ALTER TABLE listings ADD COLUMN website_url TEXT DEFAULT '';");
  }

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
}

export function hydrateListing(row) {
  if (!row) return null;
  let facilities = [];
  let images = [];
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
  return {
    ...row,
    facilities,
    images,
    bookable: Boolean(row.bookable),
    is_featured: Boolean(row.is_featured),
    is_deal: Boolean(row.is_deal),
  };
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
