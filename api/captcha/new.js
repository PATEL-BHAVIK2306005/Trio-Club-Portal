const { getClientIp, createCaptchaChallenge } = require('./_captchaCore');

module.exports = function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const ip = getClientIp(req);
  const theme = req.query?.theme === 'dark' ? 'dark' : 'light';
  const result = createCaptchaChallenge({ ip, theme });

  if (!result.ok) {
    return res.status(result.status || 429).json({
      error: result.error,
      retryAfterSeconds: result.retryAfterSeconds
    });
  }

  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  return res.status(200).json({
    captchaId: result.captchaId,
    image: result.image,
    audioUrl: `/api/captcha/audio?captchaId=${encodeURIComponent(result.captchaId)}`,
    expiresAt: result.expiresAt
  });
};
