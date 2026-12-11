import nodemailer from 'nodemailer';

function getSmtpConfig() {
  const host = process.env.SMTP_HOST?.trim() || '';
  const port = Number(process.env.SMTP_PORT || 587);
  const secureEnv = process.env.SMTP_SECURE?.trim()?.toLowerCase();
  const secure = secureEnv === 'true' ? true : secureEnv === 'false' ? false : port === 465;
  const user = process.env.SMTP_USER?.trim() || '';
  const pass = process.env.SMTP_PASSWORD || '';
  const from = process.env.SMTP_FROM?.trim() || user || 'no-reply@atoztourguide.com';
  return { host, port, secure, user, pass, from };
}

export function isSmtpConfigured() {
  const cfg = getSmtpConfig();
  return Boolean(cfg.host && cfg.user && cfg.pass);
}

export function getEmailIntegrationStatus() {
  return {
    provider: 'SMTP (nodemailer)',
    status: isSmtpConfigured() ? 'configured' : 'not_configured',
    requiredEnvVars: ['SMTP_HOST', 'SMTP_PORT', 'SMTP_SECURE', 'SMTP_USER', 'SMTP_PASSWORD', 'SMTP_FROM'],
    note: 'Sends A to Z Tour Guide password-reset verification codes via configured SMTP credentials.',
  };
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function sendPasswordResetEmail({ toEmail, userName, code, expiresMinutes = 15 }) {
  if (!isSmtpConfigured()) {
    return { sent: false, reason: 'smtp_not_configured' };
  }

  const cfg = getSmtpConfig();
  const transporter = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: {
      user: cfg.user,
      pass: cfg.pass,
    },
  });

  const safeName = escapeHtml(userName || 'Traveler');
  const safeCode = escapeHtml(code);
  const subject = 'A to Z Tour Guide — Password Reset Verification Code';

  const text = [
    `Hello ${userName || 'Traveler'},`,
    '',
    'We received a request to reset your A to Z Tour Guide account password.',
    `Your verification code is: ${code}`,
    '',
    `This code expires in ${expiresMinutes} minutes and can only be used once.`,
    'Security Warning: Never share this verification code with anyone, including anyone claiming to be support.',
    '',
    'If you did not request a password reset, you can safely ignore this email and your password will remain unchanged.',
    '',
    '— A to Z Tour Guide Security Team',
  ].join('\n');

  const html = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 560px; margin: 0 auto; background: #040906; color: #f4f7f5; border: 1px solid #10b981; border-radius: 14px; padding: 28px;">
      <div style="font-size: 20px; font-weight: 800; color: #34d399; margin-bottom: 6px;">A to Z Tour Guide</div>
      <div style="font-size: 13px; color: #b6c9be; margin-bottom: 20px;">Sri Lanka Tourism & Marketplace Platform</div>
      <p style="margin: 0 0 14px; font-size: 15px;">Hello <strong>${safeName}</strong>,</p>
      <p style="margin: 0 0 18px; font-size: 14px; color: #d1e2d8; line-height: 1.6;">
        We received a request to reset your A to Z Tour Guide account password. Enter the verification code below on the Reset Password page:
      </p>
      <div style="background: #0b1c13; border: 1px solid #34d399; border-radius: 10px; padding: 16px; text-align: center; margin: 0 0 18px;">
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 1.5px; color: #7f998a; margin-bottom: 6px;">Verification Code</div>
        <div style="font-size: 30px; font-weight: 800; letter-spacing: 6px; color: #34d399;">${safeCode}</div>
      </div>
      <p style="margin: 0 0 12px; font-size: 13px; color: #d1e2d8;">
        This verification code will expire in <strong>${expiresMinutes} minutes</strong> and can only be used once.
      </p>
      <div style="background: rgba(245, 158, 11, 0.12); border: 1px solid rgba(245, 158, 11, 0.4); border-radius: 8px; padding: 12px; margin: 0 0 16px; font-size: 12.5px; color: #fde68a;">
        <strong>Security Warning:</strong> Do not share this code with anyone. A to Z Tour Guide staff will never ask you for your verification code.
      </div>
      <p style="margin: 0; font-size: 12.5px; color: #7f998a; line-height: 1.5;">
        If you did not request a password reset, you can safely ignore this email. Your account remains secure.
      </p>
    </div>
  `;

  try {
    const info = await transporter.sendMail({
      from: cfg.from,
      to: toEmail,
      subject,
      text,
      html,
    });
    return { sent: true, messageId: info.messageId };
  } catch (err) {
    console.error('[email] Password reset email delivery failed:', err.message);
    return { sent: false, reason: 'smtp_delivery_failed' };
  }
}
