export function normalizeSriLankaPhone(rawPhone) {
  let digits = String(rawPhone || '').replace(/[^0-9]/g, '');
  if (!digits || /^0+$/.test(digits)) return '';
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (!digits || /^0+$/.test(digits)) return '';
  if (digits.startsWith('0')) {
    digits = `94${digits.slice(1)}`;
  } else if (digits.length === 9 && /^[1-9]/.test(digits)) {
    digits = `94${digits}`;
  }
  if (/^940+$/.test(digits) || digits.length < 9 || digits.length > 15) return '';
  return digits;
}

export function buildWhatsAppDeepLink(phone, prefilledMessage = 'Hello, I found your listing on A to Z Tour Guide.') {
  const normalized = normalizeSriLankaPhone(phone);
  if (!normalized) return '';
  const text = encodeURIComponent(String(prefilledMessage || ''));
  return `https://wa.me/${normalized}?text=${text}`;
}

export function canContactViaWhatsApp(record) {
  const consent = Boolean(record?.whatsapp_consent);
  const raw = consent ? record?.customer_whatsapp || record?.customer_phone || '' : '';
  const normalized = consent ? normalizeSriLankaPhone(raw) : '';
  return {
    allowed: Boolean(consent && normalized),
    whatsappNumber: consent ? String(raw).trim() : '',
    normalizedNumber: normalized,
  };
}

export function maskWhatsAppByConsent(row) {
  if (!row) return row;
  const consent = Boolean(row.whatsapp_consent);
  return {
    ...row,
    customer_whatsapp: consent ? row.customer_whatsapp : '',
    whatsapp_allowed: consent && Boolean(normalizeSriLankaPhone(row.customer_whatsapp || row.customer_phone)),
  };
}

export function getWhatsAppConfigStatus() {
  const token = process.env.WHATSAPP_CLOUD_API_TOKEN?.trim();
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const configured = Boolean(token && phoneId);
  return {
    deepLinkFlow: 'connected (opens https://wa.me/<number>?text=<prefilled> without auto-sending)',
    cloudApiStatus: configured ? 'configured' : 'not_configured',
    requiredEnvVars: ['WHATSAPP_CLOUD_API_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID'],
    autoSendDisabled: true,
    ownerApprovalAutomation: configured ? 'enabled (Cloud API)' : 'standby (requires WHATSAPP_CLOUD_API_TOKEN and WHATSAPP_PHONE_NUMBER_ID)',
    note: 'Customer enquiries use consent-gated wa.me links; Business Owner registration approval notifies via WhatsApp Cloud API when configured.',
  };
}

export function buildBusinessApprovalWhatsAppMessage(businessName = '') {
  const cleanName = String(businessName || '').trim();
  const greeting = cleanName ? `🎉 Congratulations, ${cleanName}!` : '🎉 Congratulations!';
  return [
    greeting,
    '',
    'Your business registration on A to Z Tour Guide has been approved successfully.',
    '',
    'Your business is now available on A to Z Tour Guide and can be discovered by customers.',
    '',
    'Thank you for joining A to Z Tour Guide. 🇱🇰',
    '',
    '🌐 https://atoztourguide.com',
  ].join('\n');
}

export async function sendSystemWhatsAppCloudMessage({
  to,
  text,
  fetchImpl = globalThis.fetch,
  timeoutMs = 5000,
} = {}) {
  const normalized = normalizeSriLankaPhone(to);
  if (!normalized) {
    return {
      sent: false,
      status: 'failed',
      reason: 'invalid_phone_number',
      normalizedPhone: '',
      providerMessageId: '',
    };
  }

  const token = process.env.WHATSAPP_CLOUD_API_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const apiVersion = process.env.WHATSAPP_CLOUD_API_VERSION?.trim() || 'v20.0';

  if (!token || !phoneNumberId) {
    return {
      sent: false,
      status: 'pending',
      reason: 'cloud_api_not_configured',
      normalizedPhone: normalized,
      providerMessageId: '',
    };
  }

  const endpoint = `https://graph.facebook.com/${encodeURIComponent(apiVersion)}/${encodeURIComponent(phoneNumberId)}/messages`;
  try {
    const response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: normalized,
        type: 'text',
        text: { body: String(text || '').slice(0, 4096) },
      }),
      signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(timeoutMs) : undefined,
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      return {
        sent: false,
        status: 'failed',
        reason: `cloud_api_http_${response.status}`,
        normalizedPhone: normalized,
        providerMessageId: '',
      };
    }
    const providerMessageId = String(payload?.messages?.[0]?.id || '').trim();
    return {
      sent: true,
      status: 'sent',
      reason: 'delivered',
      normalizedPhone: normalized,
      providerMessageId,
    };
  } catch (err) {
    return {
      sent: false,
      status: 'failed',
      reason: err?.name === 'TimeoutError' ? 'cloud_api_timeout' : 'cloud_api_request_error',
      normalizedPhone: normalized,
      providerMessageId: '',
    };
  }
}

export async function dispatchBusinessApprovalWhatsApp({
  db,
  user,
  ownerProfile = null,
  wasAlreadyApproved = false,
  allowManualRetry = false,
  sendFn = sendSystemWhatsAppCloudMessage,
} = {}) {
  const eventKey = 'business_approved';
  if (!db || !user || !user.id) {
    return { attempted: false, skipped: true, status: 'failed', reason: 'missing_user_context' };
  }
  if (user.role !== 'business_owner' || user.status !== 'APPROVED') {
    return { attempted: false, skipped: true, status: 'failed', reason: 'not_approved_business_owner' };
  }

  const existingLog = db
    .prepare('SELECT id, status, error_reason FROM whatsapp_notifications WHERE user_id = ? AND event_key = ?')
    .get(user.id, eventKey);

  if ((wasAlreadyApproved && !allowManualRetry) || existingLog?.status === 'sent') {
    return {
      attempted: false,
      skipped: true,
      status: existingLog?.status || 'sent',
      reason: 'duplicate_approval_prevented',
    };
  }

  const rawPhone = String(user.whatsapp || user.phone || '').trim();
  const normalizedPhone = normalizeSriLankaPhone(rawPhone);
  const messageText = buildBusinessApprovalWhatsAppMessage(ownerProfile?.business_name || '');
  const messagePreview = messageText.slice(0, 1000);

  const upsertLog = db.prepare(`
    INSERT INTO whatsapp_notifications (
      user_id, event_key, recipient_phone, normalized_phone, message_preview, status, provider, provider_message_id, error_reason
    ) VALUES (?, ?, ?, ?, ?, ?, 'whatsapp_cloud_api', ?, ?)
    ON CONFLICT(user_id, event_key) DO UPDATE SET
      recipient_phone = excluded.recipient_phone,
      normalized_phone = excluded.normalized_phone,
      message_preview = excluded.message_preview,
      status = excluded.status,
      provider_message_id = excluded.provider_message_id,
      error_reason = excluded.error_reason,
      updated_at = datetime('now')
  `);

  upsertLog.run(user.id, eventKey, rawPhone, normalizedPhone, messagePreview, 'pending', '', '');

  let deliveryResult;
  try {
    deliveryResult = await sendFn({ to: rawPhone, text: messageText });
  } catch {
    deliveryResult = {
      sent: false,
      status: 'failed',
      reason: 'unexpected_delivery_error',
      normalizedPhone,
      providerMessageId: '',
    };
  }

  const finalStatus = ['pending', 'sent', 'failed'].includes(deliveryResult?.status)
    ? deliveryResult.status
    : deliveryResult?.sent
      ? 'sent'
      : 'failed';
  const safeReason = String(deliveryResult?.reason || (finalStatus === 'sent' ? 'delivered' : 'delivery_not_completed')).slice(0, 160);
  const safeProviderMsgId = String(deliveryResult?.providerMessageId || '').slice(0, 160);
  const finalNormalized = deliveryResult?.normalizedPhone || normalizedPhone;

  upsertLog.run(
    user.id,
    eventKey,
    rawPhone,
    finalNormalized,
    messagePreview,
    finalStatus,
    safeProviderMsgId,
    safeReason
  );

  console.info(
    `[whatsapp] event=${eventKey} user_id=${user.id} status=${finalStatus} reason=${safeReason}`
  );

  return {
    attempted: true,
    skipped: false,
    sent: finalStatus === 'sent',
    status: finalStatus,
    reason: safeReason,
    waDeepLink: finalStatus !== 'sent' && finalNormalized ? buildWhatsAppDeepLink(finalNormalized, messageText) : '',
  };
}

export async function sendWhatsAppCloudMessage({ to, text, whatsappConsent = false, explicitUserAction = false }) {
  if (!explicitUserAction) {
    return { sent: false, reason: 'explicit_user_action_required' };
  }
  if (!whatsappConsent) {
    return { sent: false, reason: 'whatsapp_consent_required' };
  }
  const normalized = normalizeSriLankaPhone(to);
  if (!normalized) {
    return { sent: false, reason: 'invalid_phone_number' };
  }

  const token = process.env.WHATSAPP_CLOUD_API_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  if (!token || !phoneNumberId) {
    return {
      sent: false,
      mode: 'deep_link_only',
      deepLink: buildWhatsAppDeepLink(normalized, text),
      reason: 'cloud_api_not_configured',
    };
  }

  const endpoint = `https://graph.facebook.com/v20.0/${encodeURIComponent(phoneNumberId)}/messages`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: normalized,
      type: 'text',
      text: { body: String(text || '').slice(0, 4096) },
    }),
  });
  const payload = await response.json().catch(() => ({}));
  return {
    sent: response.ok,
    status: response.status,
    mode: 'cloud_api',
    payload,
  };
}
