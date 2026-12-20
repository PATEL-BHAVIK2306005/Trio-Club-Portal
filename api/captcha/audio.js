const { synthesizeCaptchaAudioWav } = require('./_captchaCore');

module.exports = function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const captchaId = req.query?.captchaId || '';
  const wavBuffer = synthesizeCaptchaAudioWav(captchaId);
  if (!wavBuffer) {
    return res.status(400).json({ error: 'Captcha challenge is invalid or expired.' });
  }

  res.setHeader('Content-Type', 'audio/wav');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  return res.status(200).send(wavBuffer);
};
