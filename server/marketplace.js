import fs from 'node:fs';
import express from 'express';
import {
  getProvinceVariants,
  getDistrictVariants,
  DEFAULT_COUNTRY_CODE,
  SUPPORTED_COUNTRY_CODES,
  normalizeCountry,
} from './locations.js';

const ALLOWED_MODERATION_STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'CHANGES_REQUESTED'];
const ALLOWED_AVAILABILITY = ['In Stock', 'Limited Stock', 'Made to Order', 'Out of Stock'];
const ALLOWED_ENQUIRY_STATUSES = ['NEW', 'CONTACTED', 'RESOLVED'];

function slugifyShopName(name) {
  const base = String(name || 'shop')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return base || 'shop';
}

function buildUniqueShopSlug(db, name, excludeId = null) {
  const base = slugifyShopName(name);
  let candidate = base;
  let counter = 1;
  while (true) {
    const existing = excludeId
      ? db.prepare('SELECT id FROM shops WHERE slug = ? AND id != ?').get(candidate, excludeId)
      : db.prepare('SELECT id FROM shops WHERE slug = ?').get(candidate);
    if (!existing) return candidate;
    counter += 1;
    candidate = `${base}-${counter}`;
  }
}

function parseImagesInput(rawImages, fallback = []) {
  if (Array.isArray(rawImages)) {
    const cleaned = rawImages.map((item) => String(item || '').trim()).filter(Boolean);
    return cleaned.length > 0 ? cleaned : fallback;
  }
  return fallback;
}

export function createMarketplaceRouter({
  db,
  hydrateShop,
  hydrateProduct,
  requireAuth,
  requireRole,
  normalizeWebsiteUrl,
  createNotification = () => null,
  notifyAdmins = () => [],
  maskWhatsAppByConsent = (row) => (row ? { ...row, customer_whatsapp: row.whatsapp_consent ? row.customer_whatsapp : '' } : row),
  parseSafeJsonArray = (raw) => {
    if (Array.isArray(raw)) return raw;
    try {
      const parsed = JSON.parse(raw || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },
  classifyUploadCandidate = () => ({ isUploadUrl: false, safe: false, canonicalUrl: '', diskPath: '' }),
  getAllReferencedUploadUrls = () => new Set(),
  recordAdminAuditLog = () => {},
}) {
  const router = express.Router();

  // =========================================================================
  // PUBLIC MARKETPLACE ENDPOINTS (STRICTLY APPROVED SHOPS + APPROVED PRODUCTS)
  // =========================================================================

  router.get('/marketplace/products', (req, res) => {
    const {
      q = '',
      category = '',
      shop_id = '',
      country = '',
      province = '',
      district = '',
      availability = '',
      featured = '',
      sort = 'featured',
    } = req.query;

    const clauses = ["p.status = 'APPROVED'", "s.status = 'APPROVED'"];
    const params = [];

    if (country && country !== 'all') {
      const cleanCountry = normalizeCountry(country);
      clauses.push("LOWER(IFNULL(NULLIF(TRIM(s.country), ''), 'Sri Lanka')) = LOWER(?)");
      params.push(cleanCountry);
    }

    if (category && category !== 'all') {
      clauses.push('p.category = ?');
      params.push(String(category).trim());
    }
    if (shop_id) {
      clauses.push('p.shop_id = ?');
      params.push(Number(shop_id));
    }
    if (province) {
      const pVars = getProvinceVariants(province);
      clauses.push(`s.province IN (${pVars.map(() => '?').join(', ')})`);
      params.push(...pVars);
    }
    if (district) {
      const dVars = getDistrictVariants(district);
      clauses.push(`s.district IN (${dVars.map(() => '?').join(', ')})`);
      params.push(...dVars);
    }
    if (availability && availability !== 'all') {
      clauses.push('p.availability = ?');
      params.push(String(availability).trim());
    }
    if (featured === '1' || featured === 'true') {
      clauses.push('p.is_featured = 1');
    }
    if (String(q).trim()) {
      const like = `%${String(q).trim()}%`;
      clauses.push(`(
        p.name LIKE ? OR p.short_description LIKE ? OR p.description LIKE ? OR
        p.category LIKE ? OR s.name LIKE ? OR s.town LIKE ? OR s.district LIKE ? OR s.province LIKE ?
      )`);
      for (let i = 0; i < 8; i++) params.push(like);
    }

    let orderBy = 'p.is_featured DESC, p.id DESC';
    if (sort === 'price_asc') orderBy = 'p.price_lkr ASC, p.id DESC';
    else if (sort === 'price_desc') orderBy = 'p.price_lkr DESC, p.id DESC';
    else if (sort === 'newest') orderBy = 'p.id DESC';

    const rows = db
      .prepare(`
        SELECT p.*,
               s.name as shop_name,
               s.slug as shop_slug,
               s.province as shop_province,
               s.district as shop_district,
               s.town as shop_town,
               s.whatsapp_number as shop_whatsapp,
               s.logo_image as shop_logo
        FROM products p
        JOIN shops s ON s.id = p.shop_id
        WHERE ${clauses.join(' AND ')}
        ORDER BY ${orderBy}
      `)
      .all(...params);

    res.json({ products: rows.map(hydrateProduct) });
  });

  router.get('/marketplace/products/:id', (req, res) => {
    const id = Number(req.params.id);
    const row = db
      .prepare(`
        SELECT p.*,
               s.name as shop_name,
               s.slug as shop_slug,
               s.tagline as shop_tagline,
               s.description as shop_description,
               s.category as shop_category,
               s.province as shop_province,
               s.district as shop_district,
               s.ds_division as shop_ds_division,
               s.town as shop_town,
               s.address as shop_address,
               s.contact_phone as shop_phone,
               s.contact_email as shop_email,
               s.whatsapp_number as shop_whatsapp,
               s.website_url as shop_website_url,
               s.logo_image as shop_logo,
               s.banner_image as shop_banner,
               s.status as shop_status
        FROM products p
        JOIN shops s ON s.id = p.shop_id
        WHERE p.id = ?
      `)
      .get(id);

    if (!row) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    const isPrivileged = req.user && (req.user.role === 'admin' || req.user.id === row.owner_id);
    const isPubliclyVisible = row.status === 'APPROVED' && row.shop_status === 'APPROVED';
    if (!isPubliclyVisible && !isPrivileged) {
      return res.status(404).json({ error: 'Product is not publicly available.' });
    }

    const relatedRows =
      row.shop_status === 'APPROVED'
        ? db
            .prepare(`
              SELECT p.*, s.name as shop_name, s.town as shop_town, s.district as shop_district
              FROM products p
              JOIN shops s ON s.id = p.shop_id
              WHERE p.shop_id = ? AND p.id != ? AND p.status = 'APPROVED' AND s.status = 'APPROVED'
              ORDER BY p.is_featured DESC, p.id DESC
              LIMIT 4
            `)
            .all(row.shop_id, id)
        : [];

    const shop = hydrateShop({
      id: row.shop_id,
      owner_id: row.owner_id,
      name: row.shop_name,
      slug: row.shop_slug,
      tagline: row.shop_tagline,
      description: row.shop_description,
      category: row.shop_category,
      province: row.shop_province,
      district: row.shop_district,
      ds_division: row.shop_ds_division,
      town: row.shop_town,
      address: row.shop_address,
      contact_phone: row.shop_phone,
      contact_email: row.shop_email,
      whatsapp_number: row.shop_whatsapp,
      website_url: row.shop_website_url,
      logo_image: row.shop_logo,
      banner_image: row.shop_banner,
      status: row.shop_status,
    });

    res.json({
      product: hydrateProduct(row),
      shop,
      relatedProducts: relatedRows.map(hydrateProduct),
    });
  });

  router.get('/marketplace/shops', (req, res) => {
    const { q = '', category = '', country = '', province = '', district = '', featured = '' } = req.query;
    const clauses = ["s.status = 'APPROVED'"];
    const params = [];

    if (country && country !== 'all') {
      const cleanCountry = normalizeCountry(country);
      clauses.push("LOWER(IFNULL(NULLIF(TRIM(s.country), ''), 'Sri Lanka')) = LOWER(?)");
      params.push(cleanCountry);
    }

    if (category && category !== 'all') {
      clauses.push('s.category = ?');
      params.push(String(category).trim());
    }
    if (province) {
      const pVars = getProvinceVariants(province);
      clauses.push(`s.province IN (${pVars.map(() => '?').join(', ')})`);
      params.push(...pVars);
    }
    if (district) {
      const dVars = getDistrictVariants(district);
      clauses.push(`s.district IN (${dVars.map(() => '?').join(', ')})`);
      params.push(...dVars);
    }
    if (featured === '1' || featured === 'true') {
      clauses.push('s.is_featured = 1');
    }
    if (String(q).trim()) {
      const like = `%${String(q).trim()}%`;
      clauses.push('(s.name LIKE ? OR s.tagline LIKE ? OR s.description LIKE ? OR s.town LIKE ? OR s.district LIKE ?)');
      for (let i = 0; i < 5; i++) params.push(like);
    }

    const rows = db
      .prepare(`
        SELECT s.*,
               (SELECT COUNT(*) FROM products p WHERE p.shop_id = s.id AND p.status = 'APPROVED') as approved_product_count
        FROM shops s
        WHERE ${clauses.join(' AND ')}
        ORDER BY s.is_featured DESC, s.id DESC
      `)
      .all(...params);

    res.json({ shops: rows.map(hydrateShop) });
  });

  router.get('/marketplace/shops/:id', (req, res) => {
    const id = Number(req.params.id);
    const shop = db.prepare('SELECT * FROM shops WHERE id = ?').get(id);
    if (!shop) {
      return res.status(404).json({ error: 'Shop not found.' });
    }

    const isPrivileged = req.user && (req.user.role === 'admin' || req.user.id === shop.owner_id);
    if (shop.status !== 'APPROVED' && !isPrivileged) {
      return res.status(404).json({ error: 'Shop is not publicly available.' });
    }

    const productSql = isPrivileged
      ? 'SELECT * FROM products WHERE shop_id = ? ORDER BY id DESC'
      : "SELECT * FROM products WHERE shop_id = ? AND status = 'APPROVED' ORDER BY is_featured DESC, id DESC";
    const products = db.prepare(productSql).all(id).map(hydrateProduct);

    res.json({ shop: hydrateShop(shop), products });
  });

  router.post('/marketplace/enquiries', (req, res) => {
    const {
      product_id,
      customer_name,
      customer_email,
      customer_phone,
      customer_whatsapp,
      whatsapp_consent,
      quantity_requested,
      message,
    } = req.body || {};

    const product = db
      .prepare(`
        SELECT p.*, s.id as verified_shop_id, s.status as shop_status
        FROM products p
        JOIN shops s ON s.id = p.shop_id
        WHERE p.id = ? AND p.status = 'APPROVED' AND s.status = 'APPROVED'
      `)
      .get(Number(product_id));

    if (!product) {
      return res.status(404).json({ error: 'Approved product not found for enquiry.' });
    }

    const name = String(customer_name || req.user?.name || '').trim();
    const email = String(customer_email || req.user?.email || '').trim();
    const phone = String(customer_phone || req.user?.phone || '').trim();
    const consent = whatsapp_consent ? 1 : 0;
    const whatsapp = consent ? String(customer_whatsapp || req.user?.whatsapp || phone).trim() : '';
    const qty = Math.max(1, Number(quantity_requested || 1));

    if (!name || !email || !phone || !String(message || '').trim()) {
      return res.status(400).json({ error: 'Name, email, phone, and enquiry message are required.' });
    }

    const info = db
      .prepare(`
        INSERT INTO product_enquiries (
          product_id, shop_id, customer_id, customer_name, customer_email,
          customer_phone, customer_whatsapp, whatsapp_consent, quantity_requested, message
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        product.id,
        product.verified_shop_id,
        req.user?.id || null,
        name,
        email,
        phone,
        whatsapp,
        consent,
        qty,
        String(message).trim()
      );

    const saved = db.prepare('SELECT * FROM product_enquiries WHERE id = ?').get(info.lastInsertRowid);
    createNotification(db, {
      userId: product.owner_id,
      type: 'MARKETPLACE_ENQUIRY',
      title: `New Product Enquiry — ${product.name}`,
      message: `${name} requested ${qty} unit(s): "${String(message).trim().slice(0, 90)}"`,
      link: '/dashboard/owner?tab=marketplace-enquiries',
    });
    notifyAdmins(db, {
      type: 'MARKETPLACE_ENQUIRY',
      title: `New Marketplace Enquiry (#${saved.id})`,
      message: `${name} enquired about "${product.name}".`,
      link: '/admin?tab=marketplace-enquiries',
    });
    res.status(201).json({ enquiry: saved });
  });

  // =========================================================================
  // SELLER / BUSINESS OWNER MARKETPLACE ENDPOINTS
  // =========================================================================

  router.get('/owner/shop', requireRole('business_owner', 'admin'), (req, res) => {
    const shops = db
      .prepare('SELECT * FROM shops WHERE owner_id = ? ORDER BY id DESC')
      .all(req.user.id)
      .map(hydrateShop);
    res.json({ shop: shops[0] || null, shops });
  });

  router.post('/owner/shop', requireRole('business_owner', 'admin'), (req, res) => {
    const existing = db.prepare('SELECT id FROM shops WHERE owner_id = ?').get(req.user.id);
    if (existing) {
      return res.status(409).json({ error: 'You already have a shop profile. Please update your existing shop.' });
    }

    const body = req.body || {};
    if (!String(body.name || '').trim() || !String(body.description || '').trim() || !String(body.whatsapp_number || '').trim()) {
      return res.status(400).json({ error: 'Shop name, description, and WhatsApp number are required.' });
    }

    let websiteUrl = '';
    try {
      websiteUrl = normalizeWebsiteUrl(body.website_url);
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }

    const shopCountry = normalizeCountry(body.country, DEFAULT_COUNTRY_CODE);
    if (!SUPPORTED_COUNTRY_CODES.has(shopCountry)) {
      return res.status(400).json({ error: 'Unsupported destination country.' });
    }

    const slug = buildUniqueShopSlug(db, body.name);
    const info = db
      .prepare(`
        INSERT INTO shops (
          owner_id, name, slug, tagline, description, category,
          country, province, district, ds_division, town, address,
          contact_phone, contact_email, whatsapp_number, website_url,
          logo_image, banner_image, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')
      `)
      .run(
        req.user.id,
        String(body.name).trim(),
        slug,
        String(body.tagline || '').trim(),
        String(body.description).trim(),
        String(body.category || 'General Marketplace').trim(),
        shopCountry,
        String(body.province || '').trim(),
        String(body.district || '').trim(),
        String(body.ds_division || '').trim(),
        String(body.town || '').trim(),
        String(body.address || '').trim(),
        String(body.contact_phone || req.user.phone || '').trim(),
        String(body.contact_email || req.user.email || '').trim(),
        String(body.whatsapp_number).trim(),
        websiteUrl,
        String(body.logo_image || '').trim(),
        String(body.banner_image || '').trim()
      );

    const created = db.prepare('SELECT * FROM shops WHERE id = ?').get(info.lastInsertRowid);
    notifyAdmins(db, {
      type: 'SHOP_STATUS',
      title: 'New Marketplace Shop Submitted',
      message: `Shop "${created.name}" is awaiting Admin approval.`,
      link: '/admin?tab=shops',
    });
    res.status(201).json({ shop: hydrateShop(created) });
  });

  router.patch('/owner/shop', requireRole('business_owner', 'admin'), (req, res) => {
    const body = req.body || {};
    const targetId = body.id ? Number(body.id) : null;
    const existing = targetId
      ? db.prepare('SELECT * FROM shops WHERE id = ?').get(targetId)
      : db.prepare('SELECT * FROM shops WHERE owner_id = ? ORDER BY id DESC LIMIT 1').get(req.user.id);

    if (!existing) {
      return res.status(404).json({ error: 'Shop profile not found.' });
    }
    if (req.user.role !== 'admin' && existing.owner_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only update your own shop profile.' });
    }

    const nextName = String(body.name ?? existing.name).trim();
    const nextDescription = String(body.description ?? existing.description).trim();
    const nextWhatsapp = String(body.whatsapp_number ?? existing.whatsapp_number).trim();
    if (!nextName || !nextDescription || !nextWhatsapp) {
      return res.status(400).json({ error: 'Shop name, description, and WhatsApp number are required.' });
    }

    let websiteUrl = existing.website_url || '';
    if (body.website_url !== undefined) {
      try {
        websiteUrl = normalizeWebsiteUrl(body.website_url);
      } catch (err) {
        return res.status(400).json({ error: err.message });
      }
    }

    const nextCountry = normalizeCountry(body.country, existing.country || DEFAULT_COUNTRY_CODE);
    if (!SUPPORTED_COUNTRY_CODES.has(nextCountry)) {
      return res.status(400).json({ error: 'Unsupported destination country.' });
    }

    const slug = nextName !== existing.name ? buildUniqueShopSlug(db, nextName, existing.id) : existing.slug;
    db.prepare(`
      UPDATE shops
      SET name = ?, slug = ?, tagline = ?, description = ?, category = ?,
          country = ?, province = ?, district = ?, ds_division = ?, town = ?, address = ?,
          contact_phone = ?, contact_email = ?, whatsapp_number = ?, website_url = ?,
          logo_image = ?, banner_image = ?, status = 'PENDING', updated_at = datetime('now')
      WHERE id = ?
    `).run(
      nextName,
      slug,
      String(body.tagline ?? existing.tagline ?? '').trim(),
      nextDescription,
      String(body.category ?? existing.category ?? 'General Marketplace').trim(),
      nextCountry,
      String(body.category ?? existing.category ?? 'General Marketplace').trim(),
      String(body.province ?? existing.province ?? '').trim(),
      String(body.district ?? existing.district ?? '').trim(),
      String(body.ds_division ?? existing.ds_division ?? '').trim(),
      String(body.town ?? existing.town ?? '').trim(),
      String(body.address ?? existing.address ?? '').trim(),
      String(body.contact_phone ?? existing.contact_phone ?? '').trim(),
      String(body.contact_email ?? existing.contact_email ?? '').trim(),
      nextWhatsapp,
      websiteUrl,
      String(body.logo_image ?? existing.logo_image ?? '').trim(),
      String(body.banner_image ?? existing.banner_image ?? '').trim(),
      existing.id
    );

    const updated = db.prepare('SELECT * FROM shops WHERE id = ?').get(existing.id);
    notifyAdmins(db, {
      type: 'SHOP_STATUS',
      title: 'Marketplace Shop Updated for Review',
      message: `Shop "${updated.name}" was updated and requires re-approval.`,
      link: '/admin?tab=shops',
    });
    res.json({ shop: hydrateShop(updated) });
  });

  router.get('/owner/products', requireRole('business_owner', 'admin'), (req, res) => {
    const rows = db
      .prepare(`
        SELECT p.*, s.name as shop_name, s.status as shop_status
        FROM products p
        JOIN shops s ON s.id = p.shop_id
        WHERE p.owner_id = ?
        ORDER BY p.id DESC
      `)
      .all(req.user.id);
    res.json({ products: rows.map(hydrateProduct) });
  });

  router.post('/owner/products', requireRole('business_owner', 'admin'), (req, res) => {
    const body = req.body || {};
    const shop = body.shop_id
      ? db.prepare('SELECT * FROM shops WHERE id = ?').get(Number(body.shop_id))
      : db.prepare('SELECT * FROM shops WHERE owner_id = ? ORDER BY id DESC LIMIT 1').get(req.user.id);

    if (!shop) {
      return res.status(400).json({ error: 'Please create your shop profile before adding products.' });
    }
    if (req.user.role !== 'admin' && shop.owner_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only add products to your own shop.' });
    }

    const name = String(body.name || '').trim();
    const description = String(body.description || '').trim();
    const category = String(body.category || '').trim();
    const whatsapp = String(body.whatsapp_number || shop.whatsapp_number || '').trim();
    const availability = ALLOWED_AVAILABILITY.includes(body.availability) ? body.availability : 'In Stock';

    if (!name || !description || !category || !whatsapp) {
      return res.status(400).json({ error: 'Product name, description, category, and WhatsApp contact are required.' });
    }

    const priceLkr = Math.max(0, Math.round(Number(body.price_lkr || 0)));
    const quantity = Math.max(0, Math.round(Number(body.quantity ?? 1)));
    const images = parseImagesInput(body.images, ['/seed-images/ad-banner.svg']);

    const info = db
      .prepare(`
        INSERT INTO products (
          shop_id, owner_id, name, short_description, description, category,
          price_lkr, price_unit, quantity, availability, images_json,
          whatsapp_number, contact_phone, pickup_or_delivery, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')
      `)
      .run(
        shop.id,
        shop.owner_id,
        name,
        String(body.short_description || description.slice(0, 140)).trim(),
        description,
        category,
        priceLkr,
        String(body.price_unit || 'per item').trim(),
        quantity,
        availability,
        JSON.stringify(images),
        whatsapp,
        String(body.contact_phone || shop.contact_phone || req.user.phone || '').trim(),
        String(body.pickup_or_delivery || 'Islandwide Delivery & Shop Pickup').trim()
      );

    const created = db
      .prepare('SELECT p.*, s.name as shop_name, s.status as shop_status FROM products p JOIN shops s ON s.id = p.shop_id WHERE p.id = ?')
      .get(info.lastInsertRowid);
    notifyAdmins(db, {
      type: 'PRODUCT_STATUS',
      title: 'New Marketplace Product Submitted',
      message: `"${created.name}" in "${created.shop_name}" is awaiting Admin approval.`,
      link: '/admin?tab=products',
    });
    res.status(201).json({ product: hydrateProduct(created) });
  });

  router.patch('/owner/products/:id', requireRole('business_owner', 'admin'), (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    if (req.user.role !== 'admin' && existing.owner_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only edit your own products.' });
    }

    const body = req.body || {};
    const name = String(body.name ?? existing.name).trim();
    const description = String(body.description ?? existing.description).trim();
    const category = String(body.category ?? existing.category).trim();
    const whatsapp = String(body.whatsapp_number ?? existing.whatsapp_number).trim();
    if (!name || !description || !category || !whatsapp) {
      return res.status(400).json({ error: 'Product name, description, category, and WhatsApp contact are required.' });
    }

    let existingImages = [];
    try {
      existingImages = JSON.parse(existing.images_json || '[]');
    } catch {
      existingImages = [];
    }
    const images = body.images !== undefined ? parseImagesInput(body.images, existingImages) : existingImages;
    const availability =
      body.availability && ALLOWED_AVAILABILITY.includes(body.availability)
        ? body.availability
        : existing.availability;

    db.prepare(`
      UPDATE products
      SET name = ?, short_description = ?, description = ?, category = ?,
          price_lkr = ?, price_unit = ?, quantity = ?, availability = ?,
          images_json = ?, whatsapp_number = ?, contact_phone = ?, pickup_or_delivery = ?,
          status = 'PENDING', updated_at = datetime('now')
      WHERE id = ?
    `).run(
      name,
      String(body.short_description ?? existing.short_description ?? '').trim(),
      description,
      category,
      Math.max(0, Math.round(Number(body.price_lkr ?? existing.price_lkr ?? 0))),
      String(body.price_unit ?? existing.price_unit ?? 'per item').trim(),
      Math.max(0, Math.round(Number(body.quantity ?? existing.quantity ?? 1))),
      availability,
      JSON.stringify(images.length ? images : ['/seed-images/ad-banner.svg']),
      whatsapp,
      String(body.contact_phone ?? existing.contact_phone ?? '').trim(),
      String(body.pickup_or_delivery ?? existing.pickup_or_delivery ?? 'Islandwide Delivery & Shop Pickup').trim(),
      id
    );

    const updated = db
      .prepare('SELECT p.*, s.name as shop_name, s.status as shop_status FROM products p JOIN shops s ON s.id = p.shop_id WHERE p.id = ?')
      .get(id);
    notifyAdmins(db, {
      type: 'PRODUCT_STATUS',
      title: 'Marketplace Product Updated for Review',
      message: `"${updated.name}" in "${updated.shop_name}" was updated and requires re-approval.`,
      link: '/admin?tab=products',
    });
    res.json({ product: hydrateProduct(updated) });
  });

  router.delete('/owner/products/:id', requireRole('business_owner', 'admin'), (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    if (req.user.role !== 'admin' && existing.owner_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only delete your own products.' });
    }

    db.prepare('DELETE FROM products WHERE id = ?').run(id);
    res.json({ ok: true, id });
  });

  router.get('/owner/marketplace-enquiries', requireRole('business_owner', 'admin'), (req, res) => {
    const rows = db
      .prepare(`
        SELECT pe.*,
               p.name as product_name,
               p.price_lkr,
               s.name as shop_name
        FROM product_enquiries pe
        JOIN products p ON p.id = pe.product_id
        JOIN shops s ON s.id = pe.shop_id
        WHERE s.owner_id = ?
        ORDER BY pe.id DESC
      `)
      .all(req.user.id)
      .map(maskWhatsAppByConsent);

    res.json({ enquiries: rows });
  });

  router.patch('/owner/marketplace-enquiries/:id/status', requireRole('business_owner', 'admin'), (req, res) => {
    const id = Number(req.params.id);
    const { status, seller_notes } = req.body || {};
    if (!ALLOWED_ENQUIRY_STATUSES.includes(status)) {
      return res.status(400).json({ error: 'Invalid enquiry status.' });
    }

    const existing = db
      .prepare(`
        SELECT pe.*, s.owner_id as shop_owner_id
        FROM product_enquiries pe
        JOIN shops s ON s.id = pe.shop_id
        WHERE pe.id = ?
      `)
      .get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Product enquiry not found.' });
    }
    if (req.user.role !== 'admin' && existing.shop_owner_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only manage enquiries for your own shop.' });
    }

    db.prepare('UPDATE product_enquiries SET status = ?, seller_notes = ? WHERE id = ?').run(
      status,
      String(seller_notes ?? existing.seller_notes ?? '').trim(),
      id
    );

    const updated = db.prepare('SELECT * FROM product_enquiries WHERE id = ?').get(id);
    res.json({ enquiry: maskWhatsAppByConsent(updated) });
  });

  // =========================================================================
  // ADMIN MARKETPLACE APPROVAL & MANAGEMENT ENDPOINTS
  // =========================================================================

  router.get('/admin/marketplace', requireRole('admin'), (req, res) => {
    const { q = '', status = '', category = '', province = '' } = req.query;

    const shopClauses = [];
    const shopParams = [];
    if (status && status !== 'all') {
      shopClauses.push('s.status = ?');
      shopParams.push(String(status).trim());
    }
    if (province) {
      const pVars = getProvinceVariants(province);
      shopClauses.push(`s.province IN (${pVars.map(() => '?').join(', ')})`);
      shopParams.push(...pVars);
    }
    if (String(q).trim()) {
      const like = `%${String(q).trim()}%`;
      shopClauses.push('(s.name LIKE ? OR s.description LIKE ? OR u.name LIKE ? OR u.email LIKE ?)');
      for (let i = 0; i < 4; i++) shopParams.push(like);
    }

    const shopWhere = shopClauses.length ? `WHERE ${shopClauses.join(' AND ')}` : '';
    const shops = db
      .prepare(`
        SELECT s.*, u.name as owner_name, u.email as owner_email,
               (SELECT COUNT(*) FROM products p WHERE p.shop_id = s.id) as product_count
        FROM shops s
        JOIN users u ON u.id = s.owner_id
        ${shopWhere}
        ORDER BY CASE WHEN s.status = 'PENDING' THEN 0 ELSE 1 END, s.id DESC
      `)
      .all(...shopParams)
      .map(hydrateShop);

    const prodClauses = [];
    const prodParams = [];
    if (status && status !== 'all') {
      prodClauses.push('p.status = ?');
      prodParams.push(String(status).trim());
    }
    if (category && category !== 'all') {
      prodClauses.push('p.category = ?');
      prodParams.push(String(category).trim());
    }
    if (String(q).trim()) {
      const like = `%${String(q).trim()}%`;
      prodClauses.push('(p.name LIKE ? OR p.description LIKE ? OR s.name LIKE ? OR u.name LIKE ?)');
      for (let i = 0; i < 4; i++) prodParams.push(like);
    }

    const prodWhere = prodClauses.length ? `WHERE ${prodClauses.join(' AND ')}` : '';
    const products = db
      .prepare(`
        SELECT p.*, s.name as shop_name, s.status as shop_status, u.name as owner_name, u.email as owner_email
        FROM products p
        JOIN shops s ON s.id = p.shop_id
        JOIN users u ON u.id = p.owner_id
        ${prodWhere}
        ORDER BY CASE WHEN p.status = 'PENDING' THEN 0 ELSE 1 END, p.id DESC
      `)
      .all(...prodParams)
      .map(hydrateProduct);

    const enquiries = db
      .prepare(`
        SELECT pe.*, p.name as product_name, s.name as shop_name
        FROM product_enquiries pe
        JOIN products p ON p.id = pe.product_id
        JOIN shops s ON s.id = pe.shop_id
        ORDER BY pe.id DESC
      `)
      .all()
      .map(maskWhatsAppByConsent);

    res.json({ shops, products, enquiries });
  });

  router.patch('/admin/shops/:id/status', requireRole('admin'), (req, res) => {
    const id = Number(req.params.id);
    const { status, admin_notes, is_featured } = req.body || {};
    if (!ALLOWED_MODERATION_STATUSES.includes(status)) {
      return res.status(400).json({ error: 'Invalid shop status.' });
    }
    const existing = db.prepare('SELECT * FROM shops WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Shop not found.' });
    }

    db.prepare(`
      UPDATE shops
      SET status = ?, admin_notes = ?, is_featured = COALESCE(?, is_featured), approved_by = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(
      status,
      String(admin_notes ?? existing.admin_notes ?? '').trim(),
      typeof is_featured === 'boolean' ? (is_featured ? 1 : 0) : null,
      req.user.name,
      id
    );

    const updated = db.prepare('SELECT * FROM shops WHERE id = ?').get(id);
    createNotification(db, {
      userId: existing.owner_id,
      type: 'SHOP_STATUS',
      title: `Shop "${updated.name}" — ${status}`,
      message: `Admin ${req.user.name} updated your shop status to ${status}.${updated.admin_notes ? ` Note: ${updated.admin_notes}` : ''}`,
      link: '/dashboard/owner?tab=shop',
    });
    res.json({ shop: hydrateShop(updated) });
  });

  router.patch('/admin/shops/:id', requireRole('admin'), (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM shops WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Shop not found.' });
    }

    const body = req.body || {};
    const nextName = String(body.name ?? existing.name).trim();
    const nextDescription = String(body.description ?? existing.description).trim();
    const nextWhatsapp = String(body.whatsapp_number ?? existing.whatsapp_number).trim();
    if (!nextName || !nextDescription || !nextWhatsapp) {
      return res.status(400).json({ error: 'Shop name, description, and WhatsApp number are required.' });
    }

    const nextStatus = body.status ?? existing.status;
    if (!ALLOWED_MODERATION_STATUSES.includes(nextStatus)) {
      return res.status(400).json({ error: 'Invalid shop status.' });
    }

    let websiteUrl = existing.website_url || '';
    if (body.website_url !== undefined) {
      try {
        websiteUrl = normalizeWebsiteUrl(body.website_url);
      } catch (err) {
        return res.status(400).json({ error: err.message });
      }
    }

    const slug = nextName !== existing.name ? buildUniqueShopSlug(db, nextName, id) : existing.slug;
    db.prepare(`
      UPDATE shops
      SET name = ?, slug = ?, tagline = ?, description = ?, category = ?,
          province = ?, district = ?, ds_division = ?, town = ?, address = ?,
          contact_phone = ?, contact_email = ?, whatsapp_number = ?, website_url = ?,
          logo_image = ?, banner_image = ?, status = ?, is_featured = ?,
          admin_notes = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(
      nextName,
      slug,
      String(body.tagline ?? existing.tagline ?? '').trim(),
      nextDescription,
      String(body.category ?? existing.category ?? 'General Marketplace').trim(),
      String(body.province ?? existing.province ?? '').trim(),
      String(body.district ?? existing.district ?? '').trim(),
      String(body.ds_division ?? existing.ds_division ?? '').trim(),
      String(body.town ?? existing.town ?? '').trim(),
      String(body.address ?? existing.address ?? '').trim(),
      String(body.contact_phone ?? existing.contact_phone ?? '').trim(),
      String(body.contact_email ?? existing.contact_email ?? '').trim(),
      nextWhatsapp,
      websiteUrl,
      String(body.logo_image ?? existing.logo_image ?? '').trim(),
      String(body.banner_image ?? existing.banner_image ?? '').trim(),
      nextStatus,
      typeof body.is_featured === 'boolean' ? (body.is_featured ? 1 : 0) : existing.is_featured,
      String(body.admin_notes ?? existing.admin_notes ?? '').trim(),
      id
    );

    const updated = db.prepare('SELECT * FROM shops WHERE id = ?').get(id);
    if (nextStatus !== existing.status) {
      createNotification(db, {
        userId: existing.owner_id,
        type: 'SHOP_STATUS',
        title: `Shop "${updated.name}" — ${nextStatus}`,
        message: `Admin ${req.user.name} updated your shop status to ${nextStatus}.${updated.admin_notes ? ` Note: ${updated.admin_notes}` : ''}`,
        link: '/dashboard/owner?tab=shop',
      });
    }
    res.json({ shop: hydrateShop(updated) });
  });

  router.patch('/admin/products/:id/status', requireRole('admin'), (req, res) => {
    const id = Number(req.params.id);
    const { status, admin_notes, is_featured } = req.body || {};
    if (!ALLOWED_MODERATION_STATUSES.includes(status)) {
      return res.status(400).json({ error: 'Invalid product status.' });
    }
    const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    db.prepare(`
      UPDATE products
      SET status = ?, admin_notes = ?, is_featured = COALESCE(?, is_featured), updated_at = datetime('now')
      WHERE id = ?
    `).run(
      status,
      String(admin_notes ?? existing.admin_notes ?? '').trim(),
      typeof is_featured === 'boolean' ? (is_featured ? 1 : 0) : null,
      id
    );

    const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
    createNotification(db, {
      userId: existing.owner_id,
      type: 'PRODUCT_STATUS',
      title: `Product "${updated.name}" — ${status}`,
      message: `Admin ${req.user.name} updated your product status to ${status}.${updated.admin_notes ? ` Note: ${updated.admin_notes}` : ''}`,
      link: '/dashboard/owner?tab=products',
    });
    res.json({ product: hydrateProduct(updated) });
  });

  router.patch('/admin/products/:id', requireRole('admin'), (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    const body = req.body || {};
    const name = String(body.name ?? existing.name).trim();
    const description = String(body.description ?? existing.description).trim();
    const category = String(body.category ?? existing.category).trim();
    const whatsapp = String(body.whatsapp_number ?? existing.whatsapp_number).trim();
    if (!name || !description || !category || !whatsapp) {
      return res.status(400).json({ error: 'Product name, description, category, and WhatsApp contact are required.' });
    }

    const nextStatus = body.status ?? existing.status;
    if (!ALLOWED_MODERATION_STATUSES.includes(nextStatus)) {
      return res.status(400).json({ error: 'Invalid product status.' });
    }

    const availability =
      body.availability && ALLOWED_AVAILABILITY.includes(body.availability)
        ? body.availability
        : existing.availability;

    let existingImages = [];
    try {
      existingImages = JSON.parse(existing.images_json || '[]');
    } catch {
      existingImages = [];
    }
    const images = body.images !== undefined ? parseImagesInput(body.images, existingImages) : existingImages;

    db.prepare(`
      UPDATE products
      SET name = ?, short_description = ?, description = ?, category = ?,
          price_lkr = ?, price_unit = ?, quantity = ?, availability = ?,
          images_json = ?, whatsapp_number = ?, contact_phone = ?, pickup_or_delivery = ?,
          status = ?, is_featured = ?, admin_notes = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(
      name,
      String(body.short_description ?? existing.short_description ?? '').trim(),
      description,
      category,
      Math.max(0, Math.round(Number(body.price_lkr ?? existing.price_lkr ?? 0))),
      String(body.price_unit ?? existing.price_unit ?? 'per item').trim(),
      Math.max(0, Math.round(Number(body.quantity ?? existing.quantity ?? 1))),
      availability,
      JSON.stringify(images.length ? images : ['/seed-images/ad-banner.svg']),
      whatsapp,
      String(body.contact_phone ?? existing.contact_phone ?? '').trim(),
      String(body.pickup_or_delivery ?? existing.pickup_or_delivery ?? 'Islandwide Delivery & Shop Pickup').trim(),
      nextStatus,
      typeof body.is_featured === 'boolean' ? (body.is_featured ? 1 : 0) : existing.is_featured,
      String(body.admin_notes ?? existing.admin_notes ?? '').trim(),
      id
    );

    const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
    if (nextStatus !== existing.status) {
      createNotification(db, {
        userId: existing.owner_id,
        type: 'PRODUCT_STATUS',
        title: `Product "${updated.name}" — ${nextStatus}`,
        message: `Admin ${req.user.name} updated your product status to ${nextStatus}.${updated.admin_notes ? ` Note: ${updated.admin_notes}` : ''}`,
        link: '/dashboard/owner?tab=products',
      });
    }
    res.json({ product: hydrateProduct(updated) });
  });

  router.delete('/admin/products/:id', requireRole('admin'), (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid product ID.' });
    }

    const body = req.body;
    if (body && typeof body === 'object' && Object.prototype.hasOwnProperty.call(body, 'confirm_phrase')) {
      if (String(body.confirm_phrase || '').trim() !== 'DELETE') {
        return res.status(400).json({ error: 'Confirmation phrase must be exactly DELETE.' });
      }
    }

    const existing = db.prepare('SELECT id, shop_id, owner_id, name, images_json FROM products WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    let filesToUnlink = [];
    let auditDetails = {};

    try {
      db.exec('BEGIN IMMEDIATE');
      const txProduct = db.prepare('SELECT id, shop_id, owner_id, images_json FROM products WHERE id = ?').get(id);
      if (!txProduct) {
        db.exec('ROLLBACK');
        return res.status(404).json({ error: 'Product not found.' });
      }

      const enquiriesCount = db
        .prepare('SELECT COUNT(*) as c FROM product_enquiries WHERE product_id = ?')
        .get(id).c;
      const favoritesCount = db
        .prepare('SELECT COUNT(*) as c FROM favorites WHERE product_id = ?')
        .get(id).c;

      const safeCandidates = new Map();
      let unresolvedCount = 0;
      for (const rawUrl of parseSafeJsonArray(txProduct.images_json)) {
        const info = classifyUploadCandidate(rawUrl);
        if (!info.isUploadUrl) continue;
        if (!info.safe) {
          unresolvedCount += 1;
          continue;
        }
        safeCandidates.set(info.canonicalUrl, info.diskPath);
      }

      db.prepare('DELETE FROM products WHERE id = ?').run(id);

      const stillReferenced = getAllReferencedUploadUrls(db);
      for (const [canonicalUrl, diskPath] of safeCandidates.entries()) {
        if (!stillReferenced.has(canonicalUrl) && fs.existsSync(diskPath)) {
          filesToUnlink.push(diskPath);
        }
      }

      auditDetails = {
        shop_id: Number(txProduct.shop_id),
        owner_id: Number(txProduct.owner_id),
        enquiries_cascaded: enquiriesCount,
        favorites_cascaded: favoritesCount,
        unlinked_files: filesToUnlink.length,
        ...(unresolvedCount > 0 ? { unresolved_files_skipped: unresolvedCount } : {}),
      };

      recordAdminAuditLog(db, {
        adminUserId: req.user.id,
        action: 'PRODUCT_DELETED',
        targetEntityType: 'product',
        targetEntityId: id,
        targetRole: 'product',
        details: auditDetails,
      });

      db.exec('COMMIT');
    } catch {
      try {
        db.exec('ROLLBACK');
      } catch {}
      filesToUnlink = [];
      return res.status(500).json({
        error: 'Unable to delete product safely. No data or files were modified.',
      });
    }

    let actualUnlinkedCount = 0;
    for (const diskPath of filesToUnlink) {
      try {
        if (fs.existsSync(diskPath)) {
          fs.unlinkSync(diskPath);
          actualUnlinkedCount += 1;
        }
      } catch {}
    }

    res.json({
      ok: true,
      id,
      summary: {
        ...auditDetails,
        unlinked_files: actualUnlinkedCount,
      },
    });
  });

  router.patch('/admin/marketplace-enquiries/:id/status', requireRole('admin'), (req, res) => {
    const id = Number(req.params.id);
    const { status, admin_notes } = req.body || {};
    if (!ALLOWED_ENQUIRY_STATUSES.includes(status)) {
      return res.status(400).json({ error: 'Invalid enquiry status.' });
    }
    const existing = db.prepare('SELECT * FROM product_enquiries WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Product enquiry not found.' });
    }

    db.prepare('UPDATE product_enquiries SET status = ?, admin_notes = ? WHERE id = ?').run(
      status,
      String(admin_notes ?? existing.admin_notes ?? '').trim(),
      id
    );

    const updated = db.prepare('SELECT * FROM product_enquiries WHERE id = ?').get(id);
    res.json({ enquiry: maskWhatsAppByConsent(updated) });
  });

  return router;
}
