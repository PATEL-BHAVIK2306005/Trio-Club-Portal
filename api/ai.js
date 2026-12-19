const RATE_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX = 15;
const rateBuckets = new Map();

function applyCors(req, res) {
  const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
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

async function verifyAuth(req) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const supabaseUrl = process.env.SUPABASE_URL || process.env.REACT_APP_SUPABASE_URL;
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.REACT_APP_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) return null;

  const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { Authorization: `Bearer ${token}`, apikey: supabaseAnonKey }
  });
  if (!userRes.ok) return null;
  return await userRes.json();
}

module.exports = async (req, res) => {
  applyCors(req, res);

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'Method Not Allowed' });

  const user = await verifyAuth(req);
  if (!user) {
    return res.status(401).json({ success: false, error: 'Authentication required.' });
  }

  if (isRateLimited(user.id)) {
    return res.status(429).json({ success: false, error: 'AI rate limit exceeded. Please try again shortly.' });
  }

  try {
    const { prompt, provider, model, systemPrompt } = req.body || {};
    if (!prompt || typeof prompt !== 'string' || prompt.length > 4000) {
      return res.status(400).json({ success: false, error: 'A valid prompt (max 4000 chars) is required.' });
    }

    const activeProvider = provider || process.env.AI_PROVIDER || 'openai';
    let endpoint = '';
    let apiKey = '';
    let defaultModel = '';

    if (activeProvider === 'groq') {
      endpoint = 'https://api.groq.com/openai/v1/chat/completions';
      apiKey = process.env.GROQ_API_KEY || '';
      defaultModel = model || 'llama-3.3-70b-versatile';
    } else if (activeProvider === 'openrouter') {
      endpoint = 'https://openrouter.ai/api/v1/chat/completions';
      apiKey = process.env.OPENROUTER_API_KEY || '';
      defaultModel = model || 'openai/gpt-4o-mini';
    } else {
      endpoint = 'https://api.openai.com/v1/chat/completions';
      apiKey = process.env.OPENAI_API_KEY || '';
      defaultModel = model || 'gpt-4o-mini';
    }

    if (!apiKey) {
      return res.status(503).json({
        success: false,
        error: `No server-side API key configured for provider "${activeProvider}".`
      });
    }

    const aiRes = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: defaultModel,
        messages: [
          {
            role: 'system',
            content: systemPrompt || 'You are an expert university tech club event strategist. Return concise JSON.'
          },
          { role: 'user', content: prompt }
        ],
        temperature: 0.8
      })
    });

    if (!aiRes.ok) {
      return res.status(502).json({ success: false, error: 'Upstream AI provider returned an error.' });
    }

    const data = await aiRes.json();
    const content = data?.choices?.[0]?.message?.content || '';
    return res.status(200).json({ success: true, content, provider: activeProvider, model: defaultModel });
  } catch (err) {
    console.error('[api/ai] Error:', err.message);
    return res.status(500).json({ success: false, error: 'Internal AI proxy error.' });
  }
};
