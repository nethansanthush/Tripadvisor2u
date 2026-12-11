export function normalizeSriLankaPhone(rawPhone) {
  let digits = String(rawPhone || '').replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (digits.startsWith('0')) {
    digits = `94${digits.slice(1)}`;
  } else if (digits.length === 9 && /^[1-9]/.test(digits)) {
    digits = `94${digits}`;
  }
  if (digits.length < 9 || digits.length > 15) return '';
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
  return {
    deepLinkFlow: 'connected (opens https://wa.me/<number>?text=<prefilled> without auto-sending)',
    cloudApiStatus: token && phoneId ? 'configured' : 'not_configured',
    requiredEnvVars: ['WHATSAPP_CLOUD_API_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID'],
    autoSendDisabled: true,
    note: 'WhatsApp messages are never auto-sent without explicit user action and whatsapp_consent. Interactive wa.me deep links work natively.',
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
