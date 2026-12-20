const crypto = require('crypto');

const usedOtpNonces = new Map();
const PROCESS_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

function getSecret() {
  return process.env.CAPTCHA_SECRET || process.env.OTP_SECRET || PROCESS_FALLBACK_SECRET;
}

function verifySignedToken(token) {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const [b64, sig] = token.split('.');
  if (!b64 || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', getSecret()).update(b64).digest('hex');
  const sigBuf = Buffer.from(sig, 'hex');
  const expBuf = Buffer.from(expectedSig, 'hex');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    return JSON.parse(Buffer.from(b64, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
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
  if (!user) {
    return res.status(401).json({ ok: false, error: 'Valid authenticated session required.' });
  }

  const { otpToken, code } = req.body || {};
  const parsed = verifySignedToken(otpToken);
  const now = Date.now();

  for (const [k, exp] of usedOtpNonces.entries()) {
    if (exp < now) usedOtpNonces.delete(k);
  }

  if (!parsed || !parsed.s || !parsed.u || !parsed.h || !parsed.e || !parsed.n) {
    return res.status(400).json({ ok: false, error: 'Invalid OTP session. Please request a new code.' });
  }
  if (parsed.u !== user.id) {
    return res.status(403).json({ ok: false, error: 'OTP token does not match current account.' });
  }
  if (now > parsed.e) {
    return res.status(400).json({ ok: false, error: '6-digit OTP expired. Please request a new code.' });
  }
  if (usedOtpNonces.has(parsed.n)) {
    return res.status(400).json({ ok: false, error: 'This 6-digit OTP has already been used.' });
  }

  const cleanCode = String(code || '').replace(/\s+/g, '');
  const candHmac = crypto
    .createHmac('sha256', getSecret())
    .update(`${parsed.s}:${parsed.u}:${cleanCode}:${parsed.e}:${parsed.n}`)
    .digest('hex');

  const candBuf = Buffer.from(candHmac, 'hex');
  const expBuf = Buffer.from(parsed.h, 'hex');
  const isMatch = candBuf.length === expBuf.length && crypto.timingSafeEqual(candBuf, expBuf);

  if (!isMatch) {
    return res.status(400).json({ ok: false, error: 'Incorrect 6-digit OTP. Please try again.' });
  }

  usedOtpNonces.set(parsed.n, parsed.e);
  return res.status(200).json({ ok: true });
};
