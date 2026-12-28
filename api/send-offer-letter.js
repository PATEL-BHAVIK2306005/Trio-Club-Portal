const nodemailer = require('nodemailer');

const ALLOWED_ROLES = new Set(['admin', 'super_admin', 'co_lead', 'legal_doc', 'faculty_advisor']);
const RATE_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX = 20;
const rateBuckets = new Map();

function applyCors(req, res) {
  const allowedRaw = process.env.ALLOWED_ORIGINS || '';
  const allowedOrigins = allowedRaw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const origin = req.headers.origin;

  if (origin && allowedOrigins.length > 0 && allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  } else if (allowedOrigins.length === 0 && origin && /^http:\/\/localhost:\d+$/.test(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }

  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
}

function isRateLimited(key) {
  const now = Date.now();
  const bucket = rateBuckets.get(key) || { count: 0, resetAt: now + RATE_WINDOW_MS };
  if (now > bucket.resetAt) {
    bucket.count = 0;
    bucket.resetAt = now + RATE_WINDOW_MS;
  }
  bucket.count += 1;
  rateBuckets.set(key, bucket);
  return bucket.count > RATE_LIMIT_MAX;
}

function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeEmailHtml(html) {
  if (!html) return '';
  return String(html)
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript\s*:/gi, '');
}

async function verifySupabaseJwt(req) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return { ok: false, status: 401, error: 'Missing Authorization Bearer token.' };
  }
  const token = authHeader.slice(7).trim();
  const supabaseUrl = process.env.SUPABASE_URL || process.env.REACT_APP_SUPABASE_URL;
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.REACT_APP_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return { ok: false, status: 500, error: 'Server Supabase configuration is missing.' };
  }

  const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: {
      Authorization: `Bearer ${token}`,
      apikey: supabaseAnonKey
    }
  });

  if (!userRes.ok) {
    return { ok: false, status: 401, error: 'Invalid or expired authentication token.' };
  }
  const user = await userRes.json();

  const profileRes = await fetch(
    `${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}&select=role,status,chapter_code&limit=1`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: supabaseAnonKey
      }
    }
  );

  if (!profileRes.ok) {
    return { ok: false, status: 403, error: 'Unable to verify user profile and role.' };
  }
  const profiles = await profileRes.json();
  const profile = Array.isArray(profiles) ? profiles[0] : null;

  if (!profile || profile.status !== 'active') {
    return { ok: false, status: 403, error: 'Account is not active or pending admin approval.' };
  }
  if (!ALLOWED_ROLES.has(profile.role)) {
    return { ok: false, status: 403, error: 'Insufficient role permissions to dispatch emails.' };
  }

  return { ok: true, user, profile };
}

async function fetchSmtpSecretsFromSupabase(clubId) {
  const supabaseUrl = process.env.SUPABASE_URL || process.env.REACT_APP_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) return [];

  try {
    const targetId = clubId || 'DEFAULT';
    const url = `${supabaseUrl}/rest/v1/server_smtp_secrets?club_id=in.(${encodeURIComponent(targetId)},DEFAULT)&select=club_id,smtp_user,smtp_pass`;
    // Support both legacy JWT service_role keys and new sb_secret_... keys
    const headers = { apikey: serviceKey };
    if (!serviceKey.startsWith('sb_secret_')) {
      headers.Authorization = `Bearer ${serviceKey}`;
    }
    const r = await fetch(url, { headers });
    if (!r.ok) return [];
    const rows = await r.json();
    if (!Array.isArray(rows)) return [];
    const exact = rows.filter((row) => row.club_id === targetId && row.smtp_user && row.smtp_pass);
    const fallback = rows.filter((row) => row.club_id === 'DEFAULT' && row.smtp_user && row.smtp_pass);
    return [...exact, ...fallback].map((row) => ({
      source: `supabase:${row.club_id}`,
      user: String(row.smtp_user).trim(),
      pass: String(row.smtp_pass).replace(/\s+/g, '')
    }));
  } catch {
    return [];
  }
}

module.exports = async (req, res) => {
  applyCors(req, res);

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  }

  const auth = await verifySupabaseJwt(req);
  if (!auth.ok) {
    return res.status(auth.status).json({ success: false, error: auth.error });
  }

  const rateKey = `${auth.user.id}:${req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'local'}`;
  if (isRateLimited(rateKey)) {
    return res.status(429).json({ success: false, error: 'Too many email requests. Please wait a minute.' });
  }

  try {
    const {
      recipientEmail,
      recipientName,
      clubId,
      clubName,
      senderName,
      letterRefId,
      subject,
      htmlBody,
      plainText,
      pdfBase64
    } = req.body || {};

    if (!recipientEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(recipientEmail))) {
      return res.status(400).json({ success: false, error: 'Valid recipient email is required.' });
    }

    const universalUser = (process.env.EMAIL_USER || process.env.SMTP_USER || '').trim();
    const universalPass = String(process.env.EMAIL_PASS || process.env.SMTP_PASS || '').replace(/\s+/g, '');
    const fromDisplayName = String(senderName || clubName || 'ITMBU Trio Club Portal (No-Reply)').replace(/["\r\n]/g, '');

    // Build ordered, deduplicated list of SMTP credential candidates:
    // 1. Supabase server_smtp_secrets[clubId] -> [DEFAULT]
    // 2. Chapter-specific env vars (AWS_*, TECHNO_*, GDGOC_*)
    // 3. Universal env vars (EMAIL_* / SMTP_*)
    const rawCandidates = [
      ...(await fetchSmtpSecretsFromSupabase(clubId))
    ];
    if (clubId === 'AWS_SBG') {
      rawCandidates.push({
        source: 'env:AWS_EMAIL',
        user: (process.env.AWS_EMAIL_USER || universalUser).trim(),
        pass: String(process.env.AWS_EMAIL_PASS || universalPass).replace(/\s+/g, '')
      });
    } else if (clubId === 'TECHNO_LAB') {
      rawCandidates.push({
        source: 'env:TECHNO_EMAIL',
        user: (process.env.TECHNO_EMAIL_USER || universalUser).trim(),
        pass: String(process.env.TECHNO_EMAIL_PASS || universalPass).replace(/\s+/g, '')
      });
    } else if (clubId === 'GDGOC') {
      rawCandidates.push({
        source: 'env:GDGOC_EMAIL',
        user: (process.env.GDGOC_EMAIL_USER || universalUser).trim(),
        pass: String(process.env.GDGOC_EMAIL_PASS || universalPass).replace(/\s+/g, '')
      });
    }
    if (universalUser && universalPass) {
      rawCandidates.push({
        source: 'env:EMAIL',
        user: universalUser,
        pass: universalPass
      });
    }

    const seenPairs = new Set();
    const candidates = rawCandidates.filter((c) => {
      if (!c.user || !c.pass) return false;
      const key = `${c.user}:${c.pass}`;
      if (seenPairs.has(key)) return false;
      seenPairs.add(key);
      return true;
    });

    if (candidates.length === 0) {
      return res.status(503).json({
        success: false,
        dispatched: false,
        error: 'No SMTP credentials configured in Supabase server_smtp_secrets or Vercel Environment Variables.'
      });
    }

    const emailSubject = String(
      subject || `Official Correspondence | ${clubName || 'ITMBU Student Chapter'} [${letterRefId || '2026'}]`
    ).slice(0, 200);

    const attachments = [];
    if (pdfBase64) {
      const cleanBase64 = String(pdfBase64)
        .replace(/^data:application\/pdf;.*?base64,/, '')
        .replace(/^data:.*?;base64,/, '');
      const pdfBuffer = Buffer.from(cleanBase64, 'base64');
      if (pdfBuffer.length > 10 * 1024 * 1024) {
        return res.status(413).json({ success: false, error: 'PDF attachment exceeds 10 MB limit.' });
      }
      const safeName = String(recipientName || 'Candidate').replace(/[^a-zA-Z0-9_-]/g, '_');
      const safeRef = String(letterRefId || '2026').replace(/[^a-zA-Z0-9_-]/g, '_');
      attachments.push({
        filename: `Official_Document_${safeName}_${safeRef}.pdf`,
        content: pdfBuffer,
        contentType: 'application/pdf'
      });
    }

    const safeHtml = sanitizeEmailHtml(htmlBody || `<p>Official document attached for ${escapeHtml(recipientName || recipientEmail)}.</p>`);

    let info = null;
    let usedCandidate = null;
    const attemptErrors = [];

    for (const candidate of candidates) {
      try {
        const transporter = nodemailer.createTransport({
          service: 'gmail',
          host: 'smtp.gmail.com',
          port: 465,
          secure: true,
          auth: {
            user: candidate.user,
            pass: candidate.pass
          }
        });

        info = await transporter.sendMail({
          from: `"${fromDisplayName}" <${candidate.user}>`,
          to: String(recipientEmail).trim(),
          subject: emailSubject,
          text: plainText ? String(plainText) : undefined,
          html: safeHtml,
          attachments
        });
        usedCandidate = candidate;
        break;
      } catch (smtpErr) {
        const code = smtpErr?.code || '';
        const rc = smtpErr?.responseCode ? `(${smtpErr.responseCode})` : '';
        attemptErrors.push(`${candidate.source} <${candidate.user}>: ${code}${rc} ${String(smtpErr?.message || '').slice(0, 90)}`);
      }
    }

    if (!info || !usedCandidate) {
      return res.status(500).json({
        success: false,
        dispatched: false,
        error: `All SMTP candidates failed -> ${attemptErrors.join(' | ')}`
      });
    }

    return res.status(200).json({
      success: true,
      dispatched: true,
      message: `Email delivered to ${recipientEmail}.`,
      messageId: info.messageId,
      sender: usedCandidate.user,
      source: usedCandidate.source,
      recipient: recipientEmail,
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    console.error('[send-offer-letter] SMTP dispatch error:', err.message);
    const code = err?.code || '';
    const responseCode = err?.responseCode ? ` (${err.responseCode})` : '';
    const rawMsg = String(err?.message || 'Unknown SMTP error').slice(0, 180);
    return res.status(500).json({
      success: false,
      dispatched: false,
      error: `Failed to dispatch email${code ? ` [${code}${responseCode}]` : ''}: ${rawMsg}`,
      hint: code === 'EAUTH'
        ? 'Check EMAIL_USER / EMAIL_PASS (and AWS_EMAIL_USER / AWS_EMAIL_PASS) in Vercel Environment Variables and redeploy.'
        : undefined
    });
  }
};
