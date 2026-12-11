import express from 'express';

const ALLOWED_TYPES = new Set([
  'BOOKING',
  'ENQUIRY',
  'LISTING_STATUS',
  'AD_STATUS',
  'ACCOUNT_STATUS',
  'REVIEW',
  'SHOP_STATUS',
  'PRODUCT_STATUS',
  'MARKETPLACE_ENQUIRY',
  'SYSTEM',
]);

export function createNotification(db, { userId, type = 'SYSTEM', title, message, link = '' }) {
  const uid = Number(userId);
  if (!uid || !title || !message) return null;
  const safeType = ALLOWED_TYPES.has(type) ? type : 'SYSTEM';
  try {
    const info = db
      .prepare(`
        INSERT INTO notifications (user_id, type, title, message, link, is_read)
        VALUES (?, ?, ?, ?, ?, 0)
      `)
      .run(uid, safeType, String(title).trim(), String(message).trim(), String(link || '').trim());
    return db.prepare('SELECT * FROM notifications WHERE id = ?').get(info.lastInsertRowid);
  } catch (err) {
    console.error('[notifications] Failed to create notification:', err.message);
    return null;
  }
}

export function notifyAdmins(db, { type = 'SYSTEM', title, message, link = '' }) {
  try {
    const admins = db.prepare("SELECT id FROM users WHERE role = 'admin' AND status = 'APPROVED'").all();
    const created = [];
    for (const admin of admins) {
      const row = createNotification(db, { userId: admin.id, type, title, message, link });
      if (row) created.push(row);
    }
    return created;
  } catch (err) {
    console.error('[notifications] Failed to notify admins:', err.message);
    return [];
  }
}

export function createNotificationsRouter({ db, requireAuth }) {
  const router = express.Router();

  router.get('/notifications', requireAuth, (req, res) => {
    const notifications = db
      .prepare(`
        SELECT * FROM notifications
        WHERE user_id = ?
        ORDER BY is_read ASC, id DESC
        LIMIT 40
      `)
      .all(req.user.id);

    const unreadCount = db
      .prepare('SELECT COUNT(*) as c FROM notifications WHERE user_id = ? AND is_read = 0')
      .get(req.user.id).c;

    res.json({ notifications, unreadCount });
  });

  router.patch('/notifications/read-all', requireAuth, (req, res) => {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0').run(req.user.id);
    res.json({ ok: true, unreadCount: 0 });
  });

  router.patch('/notifications/:id/read', requireAuth, (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM notifications WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Notification not found.' });
    }
    if (existing.user_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only update your own notifications.' });
    }

    db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').run(id);
    const updated = db.prepare('SELECT * FROM notifications WHERE id = ?').get(id);
    const unreadCount = db
      .prepare('SELECT COUNT(*) as c FROM notifications WHERE user_id = ? AND is_read = 0')
      .get(req.user.id).c;

    res.json({ notification: updated, unreadCount });
  });

  return router;
}
