const captchaNew = require('../../api/captcha/new');
const captchaVerify = require('../../api/captcha/verify');
const captchaAudio = require('../../api/captcha/audio');
const sendOfferLetter = require('../../api/send-offer-letter');

function parseJsonBody(req) {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 1024 * 10) raw = raw.slice(0, 1024 * 1024 * 10);
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

/**
 * CRA Dev Server Middleware for local /api/* endpoints.
 * In production on Vercel, api/*.js serverless functions handle these routes.
 */
module.exports = function setupProxy(app) {
  app.get('/api/captcha/new', (req, res) => captchaNew(req, res));
  app.post('/api/captcha/verify', async (req, res) => {
    req.body = await parseJsonBody(req);
    return captchaVerify(req, res);
  });
  app.get('/api/captcha/audio', (req, res) => captchaAudio(req, res));
  app.post('/api/send-offer-letter', async (req, res) => {
    req.body = await parseJsonBody(req);
    return sendOfferLetter(req, res);
  });
};
