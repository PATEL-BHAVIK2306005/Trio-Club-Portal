const crypto = require('crypto');
const nodemailer = require('nodemailer');

const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const PROCESS_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

function getSecret() {
  return process.env.CAPTCHA_SECRET || process.env.OTP_SECRET || PROCESS_FALLBACK_SECRET;
}

function signPayload(payloadObj) {
  const b64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSecret()).update(b64).digest('hex');
  return `${b64}.${sig}`;
}

async function getVerifiedUserFromBearer(req) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const supabaseUrl = process.env.SUPABASE_URL || process.env.REACT_APP_SUPABASE_URL;
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.REACT_APP_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) return null;

  const res = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { Authorization: `Bearer ${token}`, apikey: supabaseAnonKey }
  });
  if (!res.ok) return null;
  return res.json();
}

module.exports = async (req, res) => {
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  }

  const user = await getVerifiedUserFromBearer(req);
  if (!user || !user.email) {
    return res.status(401).json({ ok: false, error: 'Valid authenticated session required.' });
  }

  const smtpUser = (process.env.SMTP_USER || process.env.EMAIL_USER || 'bhavik.itmbu@gmail.com').trim();
  const smtpPass = String(process.env.SMTP_PASS || process.env.EMAIL_PASS || process.env.AWS_EMAIL_PASS || '').replace(/\s+/g, '');

  if (!smtpUser || !smtpPass) {
    return res.status(503).json({
      ok: false,
      error: 'Universal SMTP password (SMTP_PASS) is not configured in server environment variables.'
    });
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const salt = crypto.randomBytes(12).toString('hex');
  const nonce = crypto.randomBytes(12).toString('hex');
  const exp = Date.now() + OTP_TTL_MS;
  const hmac = crypto
    .createHmac('sha256', getSecret())
    .update(`${salt}:${user.id}:${code}:${exp}:${nonce}`)
    .digest('hex');

  const otpToken = signPayload({ s: salt, u: user.id, h: hmac, e: exp, n: nonce });

  try {
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: smtpUser, pass: smtpPass }
    });

    await transporter.sendMail({
      from: `"Quad Campus Club Security" <${smtpUser}>`,
      to: user.email,
      subject: `${code} is your Quad Campus Club verification code`,
      text: `Your 6-digit Quad Campus Club verification code is: ${code}\n\nThis code expires in 5 minutes. Do not share it with anyone.`,
      html: `
        <div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:14px;background:#ffffff;color:#0f172a;">
          <div style="font-size:12px;font-weight:700;color:#c2410c;letter-spacing:0.6px;text-transform:uppercase;">Quad Campus Club · Two-Factor Verification</div>
          <h2 style="margin:8px 0 12px;font-size:20px;">Your 6-digit verification code</h2>
          <div style="font-size:32px;font-weight:800;letter-spacing:8px;font-family:monospace;background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:14px 20px;text-align:center;color:#0f172a;">
            ${code}
          </div>
          <p style="margin:14px 0 0;font-size:13px;color:#475569;line-height:1.5;">
            Enter this code in the portal to complete sign-in. This code expires in <strong>5 minutes</strong>.
          </p>
        </div>
      `
    });

    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ ok: true, otpToken });
  } catch (err) {
    console.error('[SMTP OTP Error]:', err);
    return res.status(502).json({ ok: false, error: 'Failed to send 6-digit OTP via SMTP.' });
  }
};
