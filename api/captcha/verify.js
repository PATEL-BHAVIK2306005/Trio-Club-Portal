const { getClientIp, verifyCaptchaChallenge } = require('./_captchaCore');

module.exports = function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const ip = getClientIp(req);
  const { captchaId, code, theme } = req.body || {};
  const result = verifyCaptchaChallenge({ captchaId, code, ip, theme });

  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  return res.status(result.status).json(result);
};
