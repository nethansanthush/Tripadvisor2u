import path from 'node:path';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const DATA_DIR = path.resolve(process.cwd(), 'data');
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

  const listingCols = db.prepare('PRAGMA table_info(listings)').all().map((c) => c.name);
  if (!listingCols.includes('website_url')) {
    db.exec("ALTER TABLE listings ADD COLUMN website_url TEXT DEFAULT '';");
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
