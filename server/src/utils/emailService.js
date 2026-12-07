import nodemailer from 'nodemailer';

let cachedTransporter = null;

export function isEmailConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function getTransporter() {
  if (!isEmailConfigured()) return null;
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: String(process.env.SMTP_SECURE || '').toLowerCase() === 'true' || Number(process.env.SMTP_PORT) === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });
  }
  return cachedTransporter;
}

/**
 * Send a transactional enterprise safety email (non-throwing when SMTP is not configured).
 */
export async function sendEnterpriseEmail({ to, subject, html, text }) {
  const recipients = Array.isArray(to) ? to.filter(Boolean).join(', ') : String(to || '').trim();
  if (!recipients) return { sent: false, reason: 'No recipient email address' };

  const transporter = getTransporter();
  if (!transporter) {
    return {
      sent: false,
      reason: 'SMTP not configured (set SMTP_HOST, SMTP_USER, SMTP_PASS in server/.env)'
    };
  }

  try {
    const from = process.env.SMTP_FROM || process.env.SMTP_USER;
    const info = await transporter.sendMail({
      from: `"SafetyDocs Enterprise" <${from}>`,
      to: recipients,
      subject,
      text: text || subject,
      html: html || `<p>${text || subject}</p>`
    });
    return { sent: true, messageId: info.messageId };
  } catch (err) {
    console.warn('[EmailService] Failed to send email:', err.message);
    return { sent: false, reason: err.message };
  }
}
