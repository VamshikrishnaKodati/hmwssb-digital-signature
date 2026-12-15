// Minimal email sender.
// - If SMTP_* env vars are configured, delivers via SMTP (requires nodemailer).
// - Missing/failed delivery returns false; OTP endpoints must check the result.

const fs = require('fs');
const path = require('path');

// Masks the local part of an email so recipients are never exposed in the UI
// or in API responses. E.g. "kodativamsikrishna@gmail.com" ->
// "k***************a@gmail.com". Already-masked values are returned unchanged.
function maskEmail(email) {
  if (!email || !String(email).includes('@')) return email || '';
  const [local, domain] = String(email).split('@');
  if (local.includes('*')) return String(email);
  if (local.length <= 2) return `${local[0]}*@${domain}`;
  return `${local[0]}${'*'.repeat(Math.max(3, local.length - 2))}${local[local.length - 1]}@${domain}`;
}

// Official HMWSSB logo, attached as a CID so it renders in Gmail/Outlook etc.
// (Inline base64 data URIs are stripped by Gmail; CID attachments are not.)
function logoAttachment() {
  try {
    const logoPath = path.resolve(__dirname, '../../client/public/hmwssb-logo.jpg');
    if (!fs.existsSync(logoPath)) return null;
    return {
      filename: 'hmwssb-logo.jpg',
      path: logoPath,
      cid: 'hmwssb-logo',
    };
  } catch {
    return null;
  }
}

async function sendMail({ to, subject, text, html }) {
  if (!to) return false;

  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    let transporter;
    let deliveryTimer;
    try {
      // Lazy require so the server still boots without nodemailer installed
      // as long as no SMTP credentials are configured.
      const nodemailer = require('nodemailer');
      transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: process.env.SMTP_SECURE === 'true',
        requireTLS: process.env.NODE_ENV === 'production' && process.env.SMTP_SECURE !== 'true',
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
        connectionTimeout: 4000,
        dnsTimeout: 4000,
        greetingTimeout: 4000,
        socketTimeout: 5000,
      });
      const mail = {
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to,
        subject,
        text,
      };
      if (html) {
        mail.html = html;
        if (html.includes('cid:hmwssb-logo')) {
          const logo = logoAttachment();
          if (logo) mail.attachments = [logo];
        }
      }
      const info = await Promise.race([
        transporter.sendMail(mail),
        new Promise((_, reject) => {
          deliveryTimer = setTimeout(() => {
            const error = new Error('SMTP delivery timed out');
            error.code = 'ETIMEDOUT';
            reject(error);
          }, 15000);
        }),
      ]);
      if (!info.accepted?.length) return false;
      console.log(`[mailer] Email accepted for ${maskEmail(to)}`);
      return true;
    } catch (err) {
      console.error('[mailer] SMTP send failed:', err.code || 'DELIVERY_FAILED', err.responseCode || '');
      return false;
    } finally {
      clearTimeout(deliveryTimer);
      transporter?.close?.();
    }
  }

  console.error('[mailer] Email delivery unavailable: configure SMTP_HOST, SMTP_USER and SMTP_PASS.');
  return false;
}

// Resolves the OTP/notification recipient for a given user.
// Always returns the user's own registered email so every user receives
// OTPs for their own approvals/submissions/recommendations at their own
// inbox (never a shared override).
const db = require('../config/db');

async function resolveEmail(userId) {
  const userRes = await db.query('SELECT "Email" FROM "Users" WHERE "UserID" = $1', [userId]);
  return userRes.rows[0]?.Email || null;
}

module.exports = { sendMail, maskEmail, resolveEmail };
