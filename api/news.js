const RATE_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX = 30;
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

  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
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

module.exports = async (req, res) => {
  applyCors(req, res);

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return res.status(405).json({ success: false, error: 'Method Not Allowed' });

  const ip = req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'local';
  if (isRateLimited(String(ip))) {
    return res.status(429).json({ success: false, error: 'Rate limit exceeded.' });
  }

  const newsApiKey = process.env.NEWS_API_KEY || '';
  if (!newsApiKey) {
    return res.status(200).json({ success: true, articles: [], configured: false });
  }

  try {
    const query = String(req.query?.q || 'AWS cloud OR Google developer OR open source AI').slice(0, 160);
    const newsRes = await fetch(
      `https://newsapi.org/v2/everything?q=${encodeURIComponent(query)}&language=en&sortBy=publishedAt&pageSize=12`,
      { headers: { 'X-Api-Key': newsApiKey } }
    );

    if (!newsRes.ok) {
      return res.status(502).json({ success: false, articles: [], error: 'News upstream failed.' });
    }

    const data = await newsRes.json();
    return res.status(200).json({
      success: true,
      configured: true,
      articles: Array.isArray(data.articles) ? data.articles : []
    });
  } catch (err) {
    console.error('[api/news] Error:', err.message);
    return res.status(500).json({ success: false, articles: [], error: 'Internal news proxy error.' });
  }
};
