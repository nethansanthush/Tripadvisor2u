import fs from 'node:fs';
import path from 'node:path';
import express from 'express';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

function formatAgeHours(ageMs) {
  const hrs = Math.max(0, ageMs / (60 * 60 * 1000));
  return Number(hrs.toFixed(1));
}

function getNotificationWhereClause(mode = 'read_or_old') {
  if (mode === 'read') {
    return {
      mode: 'read',
      clause: 'n.is_read = 1',
      label: 'Read notifications only',
    };
  }
  if (mode === 'old') {
    return {
      mode: 'old',
      clause: "n.created_at < datetime('now', '-30 days')",
      label: 'Notifications older than 30 days',
    };
  }
  return {
    mode: 'read_or_old',
    clause: "(n.is_read = 1 OR n.created_at < datetime('now', '-30 days'))",
    label: 'Read notifications or older than 30 days',
  };
}

export function createAdminCleanupRouter({
  db,
  UPLOADS_DIR,
  requireRole,
  classifyUploadCandidate,
  getAllReferencedUploadUrls,
  recordAdminAuditLog,
  maskWhatsAppByConsent = (row) => row,
}) {
  const router = express.Router();

  function scanOrphanedUploads() {
    const referenced = getAllReferencedUploadUrls(db);
    const uploadsRoot = path.resolve(UPLOADS_DIR);
    if (!fs.existsSync(uploadsRoot)) {
      return {
        removable: [],
        recentUnreferencedCount: 0,
        totalBytes: 0,
      };
    }

    const now = Date.now();
    const entries = fs.readdirSync(uploadsRoot, { withFileTypes: true });
    const removable = [];
    let recentUnreferencedCount = 0;
    let totalBytes = 0;

    for (const entry of entries) {
      if (!entry.isFile()) continue;
      const filename = entry.name;
      const url = `/uploads/${filename}`;
      const classified = classifyUploadCandidate(url);
      if (!classified.isUploadUrl || !classified.safe) continue;
      if (referenced.has(classified.canonicalUrl)) continue;

      let stat;
      try {
        stat = fs.statSync(classified.diskPath);
      } catch {
        continue;
      }
      if (!stat.isFile()) continue;

      const ageMs = Math.max(0, now - stat.mtimeMs);
      if (ageMs <= ONE_DAY_MS) {
        recentUnreferencedCount += 1;
        continue;
      }

      totalBytes += stat.size;
      removable.push({
        filename,
        url: classified.canonicalUrl,
        diskPath: classified.diskPath,
        size_bytes: stat.size,
        modified_at: new Date(stat.mtimeMs).toISOString(),
        age_hours: formatAgeHours(ageMs),
        reason: 'Not referenced by any database record and older than 24 hours',
      });
    }

    removable.sort((a, b) => b.age_hours - a.age_hours);
    return { removable, recentUnreferencedCount, totalBytes };
  }

  function validateConfirmPhrase(req, res) {
    const phrase = String(req.body?.confirm_phrase || '').trim();
    if (phrase !== 'DELETE') {
      res.status(400).json({ error: 'Confirmation phrase must be exactly DELETE.' });
      return false;
    }
    return true;
  }

  function validateIdParam(req, res, label = 'record') {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: `Invalid ${label} ID.` });
      return null;
    }
    return id;
  }

  // 1. Read-only Cleanup Summary
  router.get('/admin/cleanup/summary', requireRole('admin'), (_req, res) => {
    const orphanScan = scanOrphanedUploads();

    const resetTokensExpiredOrUsed = db
      .prepare("SELECT COUNT(*) as c FROM password_reset_tokens WHERE expires_at < datetime('now') OR used_at IS NOT NULL")
      .get().c;
    const resetTokensActive = db
      .prepare("SELECT COUNT(*) as c FROM password_reset_tokens WHERE expires_at >= datetime('now') AND used_at IS NULL")
      .get().c;

    const readNotifications = db.prepare('SELECT COUNT(*) as c FROM notifications WHERE is_read = 1').get().c;
    const oldNotifications30d = db
      .prepare("SELECT COUNT(*) as c FROM notifications WHERE created_at < datetime('now', '-30 days')")
      .get().c;
    const prunableNotifications = db
      .prepare("SELECT COUNT(*) as c FROM notifications WHERE is_read = 1 OR created_at < datetime('now', '-30 days')")
      .get().c;

    const expiredAdvertisements = db
      .prepare("SELECT COUNT(*) as c FROM advertisements WHERE IFNULL(end_date, '') != '' AND end_date < date('now')")
      .get().c;

    const rejectedCustomers = db
      .prepare("SELECT COUNT(*) as c FROM users WHERE role = 'customer' AND status = 'REJECTED'")
      .get().c;
    const rejectedBusinessOwners = db
      .prepare("SELECT COUNT(*) as c FROM users WHERE role = 'business_owner' AND status = 'REJECTED'")
      .get().c;

    const pendingListings = db.prepare("SELECT COUNT(*) as c FROM listings WHERE status = 'PENDING'").get().c;
    const rejectedListings = db.prepare("SELECT COUNT(*) as c FROM listings WHERE status = 'REJECTED'").get().c;
    const pendingShops = db.prepare("SELECT COUNT(*) as c FROM shops WHERE status = 'PENDING'").get().c;
    const rejectedShops = db.prepare("SELECT COUNT(*) as c FROM shops WHERE status = 'REJECTED'").get().c;
    const pendingProducts = db.prepare("SELECT COUNT(*) as c FROM products WHERE status = 'PENDING'").get().c;
    const rejectedProducts = db.prepare("SELECT COUNT(*) as c FROM products WHERE status = 'REJECTED'").get().c;

    const enquiriesUnresolved = db
      .prepare("SELECT COUNT(*) as c FROM enquiries WHERE status IN ('NEW', 'CONTACTED')")
      .get().c;
    const enquiriesResolved = db.prepare("SELECT COUNT(*) as c FROM enquiries WHERE status = 'RESOLVED'").get().c;

    const productEnquiriesUnresolved = db
      .prepare("SELECT COUNT(*) as c FROM product_enquiries WHERE status IN ('NEW', 'CONTACTED')")
      .get().c;
    const productEnquiriesResolved = db
      .prepare("SELECT COUNT(*) as c FROM product_enquiries WHERE status = 'RESOLVED'")
      .get().c;

    res.json({
      summary: {
        orphaned_uploads: orphanScan.removable.length,
        orphaned_uploads_bytes: orphanScan.totalBytes,
        recent_unreferenced_uploads_under_24h: orphanScan.recentUnreferencedCount,
        expired_or_used_reset_tokens: resetTokensExpiredOrUsed,
        active_reset_tokens_retained: resetTokensActive,
        read_notifications: readNotifications,
        notifications_older_than_30d: oldNotifications30d,
        prunable_notifications: prunableNotifications,
        expired_advertisements: expiredAdvertisements,
        rejected_customers: rejectedCustomers,
        rejected_business_owners: rejectedBusinessOwners,
        pending_or_rejected_listings: pendingListings + rejectedListings,
        pending_listings: pendingListings,
        rejected_listings: rejectedListings,
        pending_or_rejected_shops: pendingShops + rejectedShops,
        pending_shops: pendingShops,
        rejected_shops: rejectedShops,
        pending_or_rejected_products: pendingProducts + rejectedProducts,
        pending_products: pendingProducts,
        rejected_products: rejectedProducts,
        unresolved_enquiries: enquiriesUnresolved,
        resolved_enquiries: enquiriesResolved,
        unresolved_product_enquiries: productEnquiriesUnresolved,
        resolved_product_enquiries: productEnquiriesResolved,
      },
    });
  });

  // 2. Orphaned Upload Preview + Purge
  router.get('/admin/cleanup/orphaned-uploads/preview', requireRole('admin'), (_req, res) => {
    const scan = scanOrphanedUploads();
    res.json({
      count: scan.removable.length,
      total_size_bytes: scan.totalBytes,
      recent_unreferenced_under_24h: scan.recentUnreferencedCount,
      files: scan.removable.map(({ diskPath: _dp, ...rest }) => rest),
    });
  });

  router.delete('/admin/cleanup/orphaned-uploads', requireRole('admin'), (req, res) => {
    if (!validateConfirmPhrase(req, res)) return;

    const preScan = scanOrphanedUploads();
    const previewCount = preScan.removable.length;
    const previewTotalBytes = preScan.totalBytes;

    let verifiedToDelete = [];
    let actualTotalBytes = 0;

    try {
      db.exec('BEGIN IMMEDIATE');
      const stillReferenced = getAllReferencedUploadUrls(db);
      const now = Date.now();

      for (const item of preScan.removable) {
        if (stillReferenced.has(item.url)) continue;
        const info = classifyUploadCandidate(item.url);
        if (!info.isUploadUrl || !info.safe) continue;
        if (!fs.existsSync(info.diskPath)) continue;
        const st = fs.statSync(info.diskPath);
        if (!st.isFile() || now - st.mtimeMs <= ONE_DAY_MS) continue;
        actualTotalBytes += st.size;
        verifiedToDelete.push({
          filename: item.filename,
          url: info.canonicalUrl,
          diskPath: info.diskPath,
          size_bytes: st.size,
        });
      }

      if (process.env.ALLOW_TEST_ROLLBACK === 'true' && req.body?.__forceRollbackForTest === true) {
        throw new Error('Forced test rollback before COMMIT');
      }

      recordAdminAuditLog(db, {
        adminUserId: req.user.id,
        action: 'CLEANUP_ORPHANED_UPLOADS',
        targetEntityType: 'upload_directory',
        targetEntityId: 0,
        targetRole: 'system',
        details: {
          preview_count: previewCount,
          preview_total_bytes: previewTotalBytes,
          verified_count: verifiedToDelete.length,
          verified_total_bytes: actualTotalBytes,
        },
      });
      db.exec('COMMIT');
    } catch {
      try {
        db.exec('ROLLBACK');
      } catch {}
      verifiedToDelete = [];
      return res.status(500).json({
        error: 'Unable to complete orphaned upload cleanup safely. No files were deleted.',
      });
    }

    const deletedFiles = [];
    let unlinkedBytes = 0;
    for (const fileItem of verifiedToDelete) {
      try {
        if (fs.existsSync(fileItem.diskPath)) {
          fs.unlinkSync(fileItem.diskPath);
          deletedFiles.push(fileItem.filename);
          unlinkedBytes += fileItem.size_bytes;
        }
      } catch {}
    }

    res.json({
      ok: true,
      summary: {
        deleted_count: deletedFiles.length,
        total_size_bytes: unlinkedBytes,
        deleted_files: deletedFiles,
      },
    });
  });

  // 3. Expired/Used Password Reset Token Preview + Purge
  router.get('/admin/cleanup/password-reset-tokens/preview', requireRole('admin'), (_req, res) => {
    const tokens = db
      .prepare(`
        SELECT prt.id, prt.user_id, prt.expires_at, prt.used_at, prt.attempts, prt.created_at,
               u.name as user_name, u.role as user_role, u.status as user_status,
               CASE
                 WHEN prt.used_at IS NOT NULL THEN 'Used'
                 ELSE 'Expired'
               END as reason
        FROM password_reset_tokens prt
        LEFT JOIN users u ON u.id = prt.user_id
        WHERE prt.expires_at < datetime('now') OR prt.used_at IS NOT NULL
        ORDER BY prt.id DESC
      `)
      .all();

    const activeRetainedCount = db
      .prepare("SELECT COUNT(*) as c FROM password_reset_tokens WHERE expires_at >= datetime('now') AND used_at IS NULL")
      .get().c;

    const expiredCount = tokens.filter((t) => !t.used_at).length;
    const usedCount = tokens.filter((t) => Boolean(t.used_at)).length;

    res.json({
      count: tokens.length,
      expired_count: expiredCount,
      used_count: usedCount,
      active_retained_count: activeRetainedCount,
      tokens,
    });
  });

  router.delete('/admin/cleanup/password-reset-tokens', requireRole('admin'), (req, res) => {
    if (!validateConfirmPhrase(req, res)) return;

    let deletedCount = 0;
    let expiredCount = 0;
    let usedCount = 0;

    try {
      db.exec('BEGIN IMMEDIATE');
      const targetRows = db
        .prepare("SELECT id, used_at FROM password_reset_tokens WHERE expires_at < datetime('now') OR used_at IS NOT NULL")
        .all();

      if (targetRows.length > 0) {
        const placeholders = targetRows.map(() => '?').join(', ');
        const info = db
          .prepare(`DELETE FROM password_reset_tokens WHERE id IN (${placeholders})`)
          .run(...targetRows.map((r) => r.id));
        deletedCount = Number(info.changes || 0);
        usedCount = targetRows.filter((r) => Boolean(r.used_at)).length;
        expiredCount = targetRows.length - usedCount;
      }

      if (process.env.ALLOW_TEST_ROLLBACK === 'true' && req.body?.__forceRollbackForTest === true) {
        throw new Error('Forced test rollback before COMMIT');
      }

      recordAdminAuditLog(db, {
        adminUserId: req.user.id,
        action: 'CLEANUP_PASSWORD_RESET_TOKENS',
        targetEntityType: 'password_reset_token',
        targetEntityId: 0,
        targetRole: 'system',
        details: {
          deleted_count: deletedCount,
          expired_count: expiredCount,
          used_count: usedCount,
        },
      });
      db.exec('COMMIT');
    } catch {
      try {
        db.exec('ROLLBACK');
      } catch {}
      return res.status(500).json({
        error: 'Unable to purge expired/used reset tokens safely. No database changes were saved.',
      });
    }

    res.json({
      ok: true,
      summary: {
        deleted_count: deletedCount,
        expired_count: expiredCount,
        used_count: usedCount,
      },
    });
  });

  // 4. Read/Old Notification Preview + Prune
  router.get('/admin/cleanup/notifications/preview', requireRole('admin'), (req, res) => {
    const { mode, clause, label } = getNotificationWhereClause(req.query.mode);

    const rows = db
      .prepare(`
        SELECT n.id, n.user_id, n.type, n.title, n.is_read, n.created_at,
               u.name as user_name, u.role as user_role
        FROM notifications n
        LEFT JOIN users u ON u.id = n.user_id
        WHERE ${clause}
        ORDER BY n.id DESC
      `)
      .all();

    const byUserMap = new Map();
    let minCreated = null;
    let maxCreated = null;
    for (const r of rows) {
      if (!minCreated || r.created_at < minCreated) minCreated = r.created_at;
      if (!maxCreated || r.created_at > maxCreated) maxCreated = r.created_at;
      const existing = byUserMap.get(r.user_id) || {
        user_id: r.user_id,
        user_name: r.user_name || `User #${r.user_id}`,
        user_role: r.user_role || '',
        count: 0,
      };
      existing.count += 1;
      byUserMap.set(r.user_id, existing);
    }

    const recentUnreadRetained = db
      .prepare("SELECT COUNT(*) as c FROM notifications WHERE is_read = 0 AND created_at >= datetime('now', '-30 days')")
      .get().c;

    res.json({
      mode,
      label,
      total_count: rows.length,
      unread_recent_retained_count: recentUnreadRetained,
      by_user: [...byUserMap.values()].sort((a, b) => b.count - a.count),
      date_range: {
        oldest_created_at: minCreated,
        newest_created_at: maxCreated,
      },
      notifications: rows,
    });
  });

  router.delete('/admin/cleanup/notifications', requireRole('admin'), (req, res) => {
    if (!validateConfirmPhrase(req, res)) return;
    const { mode, clause } = getNotificationWhereClause(req.body?.mode);

    let deletedCount = 0;
    let affectedUsersCount = 0;

    try {
      db.exec('BEGIN IMMEDIATE');
      const targetRows = db
        .prepare(`SELECT n.id, n.user_id FROM notifications n WHERE ${clause}`)
        .all();

      if (targetRows.length > 0) {
        const userIds = new Set(targetRows.map((r) => r.user_id));
        affectedUsersCount = userIds.size;
        const placeholders = targetRows.map(() => '?').join(', ');
        const info = db
          .prepare(`DELETE FROM notifications WHERE id IN (${placeholders})`)
          .run(...targetRows.map((r) => r.id));
        deletedCount = Number(info.changes || 0);
      }

      if (process.env.ALLOW_TEST_ROLLBACK === 'true' && req.body?.__forceRollbackForTest === true) {
        throw new Error('Forced test rollback before COMMIT');
      }

      recordAdminAuditLog(db, {
        adminUserId: req.user.id,
        action: 'CLEANUP_NOTIFICATIONS',
        targetEntityType: 'notification',
        targetEntityId: 0,
        targetRole: 'system',
        details: {
          mode,
          deleted_count: deletedCount,
          affected_users_count: affectedUsersCount,
        },
      });
      db.exec('COMMIT');
    } catch {
      try {
        db.exec('ROLLBACK');
      } catch {}
      return res.status(500).json({
        error: 'Unable to prune notifications safely. No database changes were saved.',
      });
    }

    res.json({
      ok: true,
      summary: {
        mode,
        deleted_count: deletedCount,
        affected_users_count: affectedUsersCount,
      },
    });
  });

  // 5. Enquiry Delete (Explicit single-record Preview -> DELETE)
  router.get('/admin/cleanup/enquiries/:id/preview', requireRole('admin'), (req, res) => {
    const id = validateIdParam(req, res, 'enquiry');
    if (!id) return;

    const row = db
      .prepare(`
        SELECT e.*, l.name as listing_name, l.category as listing_category
        FROM enquiries e
        LEFT JOIN listings l ON l.id = e.listing_id
        WHERE e.id = ?
      `)
      .get(id);
    if (!row) {
      return res.status(404).json({ error: 'Enquiry not found.' });
    }

    res.json({ enquiry: maskWhatsAppByConsent(row) });
  });

  router.delete('/admin/cleanup/enquiries/:id', requireRole('admin'), (req, res) => {
    const id = validateIdParam(req, res, 'enquiry');
    if (!id) return;
    if (!validateConfirmPhrase(req, res)) return;

    let auditDetails = {};
    try {
      db.exec('BEGIN IMMEDIATE');
      const existing = db.prepare('SELECT id, listing_id, customer_id, status FROM enquiries WHERE id = ?').get(id);
      if (!existing) {
        db.exec('ROLLBACK');
        return res.status(404).json({ error: 'Enquiry not found.' });
      }

      db.prepare('DELETE FROM enquiries WHERE id = ?').run(id);

      auditDetails = {
        listing_id: Number(existing.listing_id),
        status: existing.status,
        had_customer_user: Boolean(existing.customer_id),
      };

      if (process.env.ALLOW_TEST_ROLLBACK === 'true' && req.body?.__forceRollbackForTest === true) {
        throw new Error('Forced test rollback before COMMIT');
      }

      recordAdminAuditLog(db, {
        adminUserId: req.user.id,
        action: 'ENQUIRY_DELETED',
        targetEntityType: 'enquiry',
        targetEntityId: id,
        targetRole: 'enquiry',
        details: auditDetails,
      });
      db.exec('COMMIT');
    } catch {
      try {
        db.exec('ROLLBACK');
      } catch {}
      return res.status(500).json({ error: 'Unable to delete enquiry safely.' });
    }

    res.json({ ok: true, id, summary: auditDetails });
  });

  // 6. Product Enquiry Delete (Explicit single-record Preview -> DELETE)
  router.get('/admin/cleanup/product-enquiries/:id/preview', requireRole('admin'), (req, res) => {
    const id = validateIdParam(req, res, 'product enquiry');
    if (!id) return;

    const row = db
      .prepare(`
        SELECT pe.*, p.name as product_name, s.name as shop_name
        FROM product_enquiries pe
        LEFT JOIN products p ON p.id = pe.product_id
        LEFT JOIN shops s ON s.id = pe.shop_id
        WHERE pe.id = ?
      `)
      .get(id);
    if (!row) {
      return res.status(404).json({ error: 'Product enquiry not found.' });
    }

    res.json({ productEnquiry: maskWhatsAppByConsent(row) });
  });

  router.delete('/admin/cleanup/product-enquiries/:id', requireRole('admin'), (req, res) => {
    const id = validateIdParam(req, res, 'product enquiry');
    if (!id) return;
    if (!validateConfirmPhrase(req, res)) return;

    let auditDetails = {};
    try {
      db.exec('BEGIN IMMEDIATE');
      const existing = db
        .prepare('SELECT id, product_id, shop_id, customer_id, status FROM product_enquiries WHERE id = ?')
        .get(id);
      if (!existing) {
        db.exec('ROLLBACK');
        return res.status(404).json({ error: 'Product enquiry not found.' });
      }

      db.prepare('DELETE FROM product_enquiries WHERE id = ?').run(id);

      auditDetails = {
        product_id: Number(existing.product_id),
        shop_id: Number(existing.shop_id),
        status: existing.status,
        had_customer_user: Boolean(existing.customer_id),
      };

      if (process.env.ALLOW_TEST_ROLLBACK === 'true' && req.body?.__forceRollbackForTest === true) {
        throw new Error('Forced test rollback before COMMIT');
      }

      recordAdminAuditLog(db, {
        adminUserId: req.user.id,
        action: 'PRODUCT_ENQUIRY_DELETED',
        targetEntityType: 'product_enquiry',
        targetEntityId: id,
        targetRole: 'product_enquiry',
        details: auditDetails,
      });
      db.exec('COMMIT');
    } catch {
      try {
        db.exec('ROLLBACK');
      } catch {}
      return res.status(500).json({ error: 'Unable to delete product enquiry safely.' });
    }

    res.json({ ok: true, id, summary: auditDetails });
  });

  // 7. Advertisement Delete (Preview -> DELETE + Safe Flag Retention + Post-Commit Upload Cleanup)
  function buildListingFlagSafetyReport(adRow) {
    if (!adRow?.listing_id) {
      return {
        has_listing: false,
        listing_is_featured: false,
        listing_is_deal: false,
        flags_reverted: false,
        note: 'This advertisement is not linked to a listing.',
      };
    }
    const listing = db
      .prepare('SELECT id, name, is_featured, is_deal FROM listings WHERE id = ?')
      .get(adRow.listing_id);
    if (!listing) {
      return {
        has_listing: false,
        listing_is_featured: false,
        listing_is_deal: false,
        flags_reverted: false,
        note: 'Linked listing record no longer exists.',
      };
    }

    const isFeaturedAdType = [
      'Featured Listing',
      'Sponsored Listing',
      'Homepage Advertisement',
      'Premium Business Profile',
    ].includes(adRow.ad_type);
    const isDealAdType = ['Special Deal', 'Seasonal Promotion'].includes(adRow.ad_type);

    const otherFeaturedAdsCount = db
      .prepare(
        "SELECT COUNT(*) as c FROM advertisements WHERE listing_id = ? AND id != ? AND status = 'APPROVED' AND ad_type IN ('Featured Listing', 'Sponsored Listing', 'Homepage Advertisement', 'Premium Business Profile')"
      )
      .get(listing.id, adRow.id).c;
    const otherDealAdsCount = db
      .prepare(
        "SELECT COUNT(*) as c FROM advertisements WHERE listing_id = ? AND id != ? AND status = 'APPROVED' AND ad_type IN ('Special Deal', 'Seasonal Promotion')"
      )
      .get(listing.id, adRow.id).c;

    const reasons = [];
    if (listing.is_featured) {
      if (otherFeaturedAdsCount > 0) {
        reasons.push(`${otherFeaturedAdsCount} other approved promotional ad(s) target this listing`);
      } else if (isFeaturedAdType) {
        reasons.push('listing.is_featured may also have been set directly by Admin curation');
      }
    }
    if (listing.is_deal) {
      if (otherDealAdsCount > 0) {
        reasons.push(`${otherDealAdsCount} other approved deal ad(s) target this listing`);
      } else if (isDealAdType) {
        reasons.push('listing.is_deal / deal_title may also have been curated directly by Admin');
      }
    }

    const note =
      listing.is_featured || listing.is_deal
        ? `Linked listing flags (is_featured=${Boolean(listing.is_featured)}, is_deal=${Boolean(listing.is_deal)}) will be left UNCHANGED because it cannot be safely determined whether they are still needed${reasons.length ? ` (${reasons.join('; ')})` : ''}. Manage listing Feature/Deal flags manually in All Listings if needed.`
        : 'Linked listing has neither is_featured nor is_deal set.';

    return {
      has_listing: true,
      listing_id: listing.id,
      listing_name: listing.name,
      listing_is_featured: Boolean(listing.is_featured),
      listing_is_deal: Boolean(listing.is_deal),
      other_approved_featured_ads_count: otherFeaturedAdsCount,
      other_approved_deal_ads_count: otherDealAdsCount,
      flags_reverted: false,
      note,
    };
  }

  router.get('/admin/cleanup/advertisements/:id/preview', requireRole('admin'), (req, res) => {
    const id = validateIdParam(req, res, 'advertisement');
    if (!id) return;

    const ad = db
      .prepare(`
        SELECT a.*, u.name as owner_name, u.email as owner_email, u.phone as owner_phone, l.name as listing_name
        FROM advertisements a
        LEFT JOIN users u ON u.id = a.owner_id
        LEFT JOIN listings l ON l.id = a.listing_id
        WHERE a.id = ?
      `)
      .get(id);
    if (!ad) {
      return res.status(404).json({ error: 'Advertisement not found.' });
    }

    const bannerInfo = classifyUploadCandidate(ad.banner_image);
    const listingFlagReport = buildListingFlagSafetyReport(ad);

    res.json({
      advertisement: ad,
      banner_analysis: {
        banner_image: ad.banner_image || '',
        is_upload: bannerInfo.isUploadUrl && bannerInfo.safe,
        is_seed_image: String(ad.banner_image || '').startsWith('/seed-images/'),
      },
      listing_flag_report: listingFlagReport,
    });
  });

  router.delete('/admin/cleanup/advertisements/:id', requireRole('admin'), (req, res) => {
    const id = validateIdParam(req, res, 'advertisement');
    if (!id) return;
    if (!validateConfirmPhrase(req, res)) return;

    let filesToUnlink = [];
    let auditDetails = {};
    let listingFlagReport = null;

    try {
      db.exec('BEGIN IMMEDIATE');
      const existing = db.prepare('SELECT * FROM advertisements WHERE id = ?').get(id);
      if (!existing) {
        db.exec('ROLLBACK');
        return res.status(404).json({ error: 'Advertisement not found.' });
      }

      listingFlagReport = buildListingFlagSafetyReport(existing);
      const bannerInfo = classifyUploadCandidate(existing.banner_image);

      db.prepare('DELETE FROM advertisements WHERE id = ?').run(id);

      let unresolvedSkipped = 0;
      if (bannerInfo.isUploadUrl) {
        if (!bannerInfo.safe) {
          unresolvedSkipped = 1;
        } else {
          const stillReferenced = getAllReferencedUploadUrls(db);
          if (!stillReferenced.has(bannerInfo.canonicalUrl) && fs.existsSync(bannerInfo.diskPath)) {
            filesToUnlink.push(bannerInfo.diskPath);
          }
        }
      }

      if (process.env.ALLOW_TEST_ROLLBACK === 'true' && req.body?.__forceRollbackForTest === true) {
        throw new Error('Forced test rollback before COMMIT');
      }

      auditDetails = {
        owner_id: Number(existing.owner_id),
        listing_id: existing.listing_id ? Number(existing.listing_id) : null,
        ad_type: existing.ad_type,
        status: existing.status,
        unlinked_files: filesToUnlink.length,
        listing_flags_reverted: false,
        ...(unresolvedSkipped > 0 ? { unresolved_files_skipped: unresolvedSkipped } : {}),
      };

      recordAdminAuditLog(db, {
        adminUserId: req.user.id,
        action: 'ADVERTISEMENT_DELETED',
        targetEntityType: 'advertisement',
        targetEntityId: id,
        targetRole: 'advertisement',
        details: auditDetails,
      });

      db.exec('COMMIT');
    } catch {
      try {
        db.exec('ROLLBACK');
      } catch {}
      filesToUnlink = [];
      return res.status(500).json({ error: 'Unable to delete advertisement safely.' });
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
      listing_flag_report: listingFlagReport,
    });
  });

  // 8. Rejected Customer Cleanup (Dedicated REJECTED role='customer' only, zero protected deps)
  function getRejectedCustomerSummary(database, userId) {
    const bookingCount = database.prepare('SELECT COUNT(*) as c FROM bookings WHERE customer_id = ?').get(userId).c;
    const reviewCount = database.prepare('SELECT COUNT(*) as c FROM reviews WHERE user_id = ?').get(userId).c;
    const enquiryCount = database.prepare('SELECT COUNT(*) as c FROM enquiries WHERE customer_id = ?').get(userId).c;
    const productEnquiryCount = database
      .prepare('SELECT COUNT(*) as c FROM product_enquiries WHERE customer_id = ?')
      .get(userId).c;
    const favoriteCount = database.prepare('SELECT COUNT(*) as c FROM favorites WHERE user_id = ?').get(userId).c;
    const notificationCount = database
      .prepare('SELECT COUNT(*) as c FROM notifications WHERE user_id = ?')
      .get(userId).c;
    const passwordResetTokenCount = database
      .prepare('SELECT COUNT(*) as c FROM password_reset_tokens WHERE user_id = ?')
      .get(userId).c;

    const blockingReasons = [];
    if (bookingCount > 0) blockingReasons.push(`${bookingCount} booking(s)`);
    if (reviewCount > 0) blockingReasons.push(`${reviewCount} review(s)`);
    if (enquiryCount > 0) blockingReasons.push(`${enquiryCount} listing enquiry/enquiries`);
    if (productEnquiryCount > 0) blockingReasons.push(`${productEnquiryCount} product enquiry/enquiries`);

    return {
      booking_count: bookingCount,
      review_count: reviewCount,
      enquiry_count: enquiryCount,
      product_enquiry_count: productEnquiryCount,
      favorite_count: favoriteCount,
      notification_count: notificationCount,
      password_reset_token_count: passwordResetTokenCount,
      safe_to_delete: blockingReasons.length === 0,
      blocking_reasons: blockingReasons,
    };
  }

  router.get('/admin/cleanup/rejected-customers', requireRole('admin'), (_req, res) => {
    const rows = db
      .prepare(`
        SELECT id, name, email, phone, whatsapp, status, created_at
        FROM users
        WHERE role = 'customer' AND status = 'REJECTED'
        ORDER BY id DESC
      `)
      .all();

    const customers = rows.map((row) => ({
      ...row,
      ...getRejectedCustomerSummary(db, row.id),
    }));

    res.json({ customers });
  });

  router.get('/admin/cleanup/customers/:id/delete-preview', requireRole('admin'), (req, res) => {
    const id = validateIdParam(req, res, 'customer');
    if (!id) return;

    const target = db
      .prepare('SELECT id, name, email, phone, whatsapp, role, status, created_at FROM users WHERE id = ?')
      .get(id);
    if (!target) {
      return res.status(404).json({ error: 'Customer account not found.' });
    }
    if (target.role !== 'customer') {
      return res.status(403).json({ error: 'Only Customer accounts are eligible for Rejected Customer Cleanup.' });
    }
    if (target.status !== 'REJECTED') {
      return res.status(403).json({ error: 'Only REJECTED Customer accounts can be deleted. Approved and pending accounts are protected.' });
    }

    const summary = getRejectedCustomerSummary(db, id);
    res.json({
      customer: target,
      summary,
      safe_to_delete: summary.safe_to_delete,
      status_label: summary.safe_to_delete ? 'SAFE TO DELETE' : 'BLOCKED — HAS DEPENDENCIES',
      blocking_reasons: summary.blocking_reasons,
    });
  });

  router.delete('/admin/cleanup/customers/:id', requireRole('admin'), (req, res) => {
    const id = validateIdParam(req, res, 'customer');
    if (!id) return;
    if (!validateConfirmPhrase(req, res)) return;

    let deletedSummary = null;
    try {
      db.exec('BEGIN IMMEDIATE');
      const txTarget = db.prepare('SELECT id, role, status FROM users WHERE id = ?').get(id);
      if (!txTarget) {
        db.exec('ROLLBACK');
        return res.status(404).json({ error: 'Customer account not found.' });
      }
      if (txTarget.role !== 'customer') {
        db.exec('ROLLBACK');
        return res.status(403).json({ error: 'Only Customer accounts can be deleted via Rejected Customer Cleanup.' });
      }
      if (txTarget.status !== 'REJECTED') {
        db.exec('ROLLBACK');
        return res.status(403).json({ error: 'Only REJECTED Customer accounts can be deleted. Approved and pending accounts are protected.' });
      }

      const summary = getRejectedCustomerSummary(db, id);
      if (!summary.safe_to_delete) {
        db.exec('ROLLBACK');
        return res.status(409).json({
          error: `Blocked: Customer #${id} has protected dependencies (${summary.blocking_reasons.join(', ')}).`,
          summary,
          blocking_reasons: summary.blocking_reasons,
        });
      }

      if (process.env.ALLOW_TEST_ROLLBACK === 'true' && req.body?.__forceRollbackForTest === true) {
        throw new Error('Forced test rollback before COMMIT');
      }

      const info = db
        .prepare("DELETE FROM users WHERE id = ? AND role = 'customer' AND status = 'REJECTED'")
        .run(id);
      if (info.changes !== 1) {
        throw new Error('Rejected customer delete count mismatch.');
      }

      deletedSummary = summary;
      recordAdminAuditLog(db, {
        adminUserId: req.user.id,
        action: 'REJECTED_CUSTOMER_DELETED',
        targetEntityType: 'user',
        targetEntityId: id,
        targetRole: 'customer',
        details: {
          favorites_cascaded: summary.favorite_count,
          notifications_cascaded: summary.notification_count,
          password_reset_tokens_cascaded: summary.password_reset_token_count,
        },
      });
      db.exec('COMMIT');
    } catch {
      try {
        db.exec('ROLLBACK');
      } catch {}
      return res.status(500).json({ error: 'Unable to permanently delete rejected customer safely.' });
    }

    res.json({
      ok: true,
      deletedCustomerId: id,
      summary: deletedSummary,
    });
  });

  return router;
}
