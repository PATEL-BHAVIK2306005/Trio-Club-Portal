const VALID_CLUB_IDS = new Set(['DEFAULT', 'AWS_SBG', 'TECHNO_LAB', 'GDGOC']);
const ALLOWED_ROLES = new Set(['super_admin', 'admin']);

function applyCors(req, res) {
  const origin = req.headers.origin;
  if (origin && /^http:\/\/localhost:\d+$/.test(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
}

async function verifySuperAdminJwt(req) {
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
    headers: { Authorization: `Bearer ${token}`, apikey: supabaseAnonKey }
  });
  if (!userRes.ok) {
    return { ok: false, status: 401, error: 'Invalid or expired authentication token.' };
  }
  const user = await userRes.json();

  const profileRes = await fetch(
    `${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}&select=role,status&limit=1`,
    { headers: { Authorization: `Bearer ${token}`, apikey: supabaseAnonKey } }
  );
  if (!profileRes.ok) {
    return { ok: false, status: 403, error: 'Unable to verify Super Admin role.' };
  }
  const profiles = await profileRes.json();
  const profile = Array.isArray(profiles) ? profiles[0] : null;
  if (!profile || profile.status !== 'active' || !ALLOWED_ROLES.has(profile.role)) {
    return { ok: false, status: 403, error: 'Only active Super Admin / Admin can update SMTP secrets.' };
  }

  return { ok: true, user, profile };
}

module.exports = async (req, res) => {
  applyCors(req, res);

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  }

  const auth = await verifySuperAdminJwt(req);
  if (!auth.ok) {
    return res.status(auth.status).json({ ok: false, error: auth.error });
  }

  const supabaseUrl = process.env.SUPABASE_URL || process.env.REACT_APP_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return res.status(503).json({
      ok: false,
      error: 'SUPABASE_SERVICE_ROLE_KEY is not configured in Vercel Environment Variables.'
    });
  }

  const { clubId, smtpUser, smtpPass } = req.body || {};
  const normalizedClub = String(clubId || 'DEFAULT').trim().toUpperCase();
  const cleanUser = String(smtpUser || '').trim();
  const cleanPass = String(smtpPass || '').replace(/\s+/g, '');

  if (!VALID_CLUB_IDS.has(normalizedClub)) {
    return res.status(400).json({ ok: false, error: 'Invalid clubId.' });
  }
  if (!cleanUser || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanUser)) {
    return res.status(400).json({ ok: false, error: 'Valid sender email is required.' });
  }
  if (!cleanPass || cleanPass.length < 8) {
    return res.status(400).json({ ok: false, error: 'Valid 16-character Google App Password is required.' });
  }

  try {
    const upsertHeaders = {
      apikey: serviceKey,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal'
    };
    if (!serviceKey.startsWith('sb_secret_')) {
      upsertHeaders.Authorization = `Bearer ${serviceKey}`;
    }
    const upsertRes = await fetch(
      `${supabaseUrl}/rest/v1/server_smtp_secrets?on_conflict=club_id`,
      {
        method: 'POST',
        headers: upsertHeaders,
        body: JSON.stringify({
          club_id: normalizedClub,
          smtp_user: cleanUser,
          smtp_pass: cleanPass,
          updated_at: new Date().toISOString()
        })
      }
    );

    if (!upsertRes.ok) {
      const errText = await upsertRes.text().catch(() => '');
      return res.status(500).json({
        ok: false,
        error: `Supabase write failed (${upsertRes.status}): ${errText.slice(0, 140)}`
      });
    }

    // Write-only response: never echo the password back to the browser
    return res.status(200).json({
      ok: true,
      clubId: normalizedClub,
      smtpUser: cleanUser,
      hasPassword: true,
      updatedAt: new Date().toISOString()
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err?.message || 'Unable to save SMTP secret.'
    });
  }
};
