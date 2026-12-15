const db = require('../config/db');
const { sendMail } = require('./mailer');
const { hashOtp } = require('./otp');

// Verification must follow the current account address in every environment.
// Legacy development inbox overrides must never reroute a user's OTP.
function resolveOtpRecipient(registeredEmail) {
  return typeof registeredEmail === 'string' ? registeredEmail.trim() || null : null;
}

// A generated challenge is not a delivered challenge. Failed delivery must not
// report success or leave a cooldown for a code the user never received.
async function deliverOtp({ estimateId, userId, purpose, code, mail }) {
  let delivered = false;
  try {
    if (mail.to) delivered = await sendMail(mail) === true;
  } catch (_) { /* Mail transport details must not be returned to clients. */ }
  if (delivered) return { ok: true };

  // Match this exact challenge so a concurrent successful resend is preserved.
  await db.query(
    `DELETE FROM "SignatureOTP"
     WHERE "EstimateID" = $1 AND "UserID" = $2 AND "Purpose" = $3
       AND "CodeHash" = $4 AND "Verified" = FALSE`,
    [estimateId, userId, purpose, hashOtp(code)]
  );
  return {
    ok: false,
    status: mail.to ? 503 : 400,
    error: mail.to
      ? 'Unable to deliver OTP email. Please retry or contact your administrator to check email delivery.'
      : 'No email address found for your account. Please contact an administrator.',
  };
}

module.exports = { deliverOtp, resolveOtpRecipient };
