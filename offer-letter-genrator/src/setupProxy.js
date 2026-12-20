const captchaNew = require('../../api/captcha/new');
const captchaVerify = require('../../api/captcha/verify');
const captchaAudio = require('../../api/captcha/audio');

function parseJsonBody(req) {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 64) raw = raw.slice(0, 1024 * 64);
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
 * CRA Dev Server Middleware for local /api/captcha/* endpoints.
 * No external express import needed; works directly inside webpack-dev-server.
 */
module.exports = function setupProxy(app) {
  app.get('/api/captcha/new', (req, res) => captchaNew(req, res));
  app.post('/api/captcha/verify', async (req, res) => {
    req.body = await parseJsonBody(req);
    return captchaVerify(req, res);
  });
  app.get('/api/captcha/audio', (req, res) => captchaAudio(req, res));
};
