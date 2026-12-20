const crypto = require('crypto');
const path = require('path');

let svgCaptcha;
try {
  svgCaptcha = require('svg-captcha');
} catch {
  svgCaptcha = require(path.resolve(__dirname, '../../offer-letter-genrator/node_modules/svg-captcha'));
}

const CAPTCHA_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const CAPTCHA_LENGTH = 4;
const CAPTCHA_TTL_MS = 2 * 60 * 1000; // 2 minutes
const PASSED_TOKEN_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_GENERATIONS_PER_MIN = 10;
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

// Ephemeral fallback secret for local dev only; production should set CAPTCHA_SECRET
const PROCESS_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

function getSecret() {
  return process.env.CAPTCHA_SECRET || PROCESS_FALLBACK_SECRET;
}

// In-memory single-use nonce store & per-IP rate limits (with TTL cleanup)
const usedNonces = new Map(); // nonce -> expiresAt
const genRateByIp = new Map(); // ip -> { count, windowStart }
const failRateByIp = new Map(); // ip -> { count, firstFailAt }

function cleanupExpired() {
  const now = Date.now();
  for (const [k, exp] of usedNonces.entries()) {
    if (exp < now) usedNonces.delete(k);
  }
  for (const [ip, rec] of genRateByIp.entries()) {
    if (now - rec.windowStart > 60 * 1000) genRateByIp.delete(ip);
  }
  for (const [ip, rec] of failRateByIp.entries()) {
    if (now - rec.firstFailAt > LOCKOUT_MS) failRateByIp.delete(ip);
  }
}

function getClientIp(req) {
  const fwd = req?.headers?.['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req?.socket?.remoteAddress || '127.0.0.1';
}

function generateCode() {
  let out = '';
  for (let i = 0; i < CAPTCHA_LENGTH; i += 1) {
    const idx = crypto.randomInt(0, CAPTCHA_ALPHABET.length);
    out += CAPTCHA_ALPHABET[idx];
  }
  return out;
}

function computeSaltedHmac(salt, code, exp, nonce) {
  const msg = `${salt}:${code.toUpperCase()}:${exp}:${nonce}`;
  return crypto.createHmac('sha256', getSecret()).update(msg).digest('hex');
}

function signPayload(payloadObj) {
  const json = JSON.stringify(payloadObj);
  const b64 = Buffer.from(json, 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSecret()).update(b64).digest('hex');
  return `${b64}.${sig}`;
}

function verifySignedToken(token) {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const [b64, sig] = token.split('.');
  if (!b64 || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', getSecret()).update(b64).digest('hex');
  const sigBuf = Buffer.from(sig, 'hex');
  const expBuf = Buffer.from(expectedSig, 'hex');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(b64, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

function renderCaptchaSvg(code, theme = 'light') {
  const isDark = theme === 'dark';
  const bg = isDark ? '#111827' : '#f8fafc';
  const fgPalette = isDark
    ? ['#f8fafc', '#fbbf24', '#38bdf8', '#4ade80']
    : ['#0f172a', '#b45309', '#1d4ed8', '#15803d'];
  const noiseColor = isDark ? '#334155' : '#cbd5e1';

  let noiseLines = '';
  for (let i = 0; i < 6; i += 1) {
    const x1 = crypto.randomInt(0, 180);
    const y1 = crypto.randomInt(0, 56);
    const x2 = crypto.randomInt(0, 180);
    const y2 = crypto.randomInt(0, 56);
    noiseLines += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${noiseColor}" stroke-width="1.4" opacity="0.75"/>`;
  }

  let noiseDots = '';
  for (let i = 0; i < 24; i += 1) {
    const cx = crypto.randomInt(4, 176);
    const cy = crypto.randomInt(4, 52);
    const r = (crypto.randomInt(10, 22) / 10).toFixed(1);
    noiseDots += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${noiseColor}" opacity="0.8"/>`;
  }

  let charsSvg = '';
  for (let i = 0; i < code.length; i += 1) {
    const ch = code[i];
    const x = 24 + i * 38 + crypto.randomInt(-3, 4);
    const y = 37 + crypto.randomInt(-4, 5);
    const rot = crypto.randomInt(-18, 19);
    const color = fgPalette[i % fgPalette.length];
    charsSvg += `<text x="${x}" y="${y}" fill="${color}" font-family="monospace" font-size="28" font-weight="800" transform="rotate(${rot} ${x} ${y})">${ch}</text>`;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="56" viewBox="0 0 180 56" role="img"><rect width="180" height="56" rx="8" fill="${bg}"/>${noiseLines}${noiseDots}${charsSvg}</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
}

function createCaptchaChallenge({ ip = '127.0.0.1', theme = 'light', bypassGenLimit = false } = {}) {
  cleanupExpired();
  const now = Date.now();

  if (!bypassGenLimit) {
    const rec = genRateByIp.get(ip);
    if (!rec || now - rec.windowStart > 60 * 1000) {
      genRateByIp.set(ip, { count: 1, windowStart: now });
    } else {
      if (rec.count >= MAX_GENERATIONS_PER_MIN) {
        return {
          ok: false,
          status: 429,
          error: 'Too many captcha requests. Please wait a minute before refreshing.',
          retryAfterSeconds: Math.max(1, Math.ceil((60 * 1000 - (now - rec.windowStart)) / 1000))
        };
      }
      rec.count += 1;
      genRateByIp.set(ip, rec);
    }
  }

  const isDark = theme === 'dark';
  const generated = svgCaptcha.create({
    size: CAPTCHA_LENGTH,
    charPreset: CAPTCHA_ALPHABET,
    ignoreChars: '0o1ilO',
    noise: 4,
    color: true,
    background: isDark ? '#111827' : '#f8fafc',
    width: 180,
    height: 56,
    fontSize: 44
  });

  const code = String(generated.text || generateCode()).toUpperCase();
  const salt = crypto.randomBytes(12).toString('hex');
  const nonce = crypto.randomBytes(12).toString('hex');
  const exp = now + CAPTCHA_TTL_MS;
  const answerHmac = computeSaltedHmac(salt, code, exp, nonce);

  const captchaId = signPayload({
    s: salt,
    h: answerHmac,
    e: exp,
    n: nonce
  });

  const image = `data:image/svg+xml;base64,${Buffer.from(generated.data, 'utf8').toString('base64')}`;

  return {
    ok: true,
    status: 200,
    captchaId,
    image,
    expiresAt: exp
  };
}

function getFailLockout(ip) {
  const now = Date.now();
  const rec = failRateByIp.get(ip);
  if (!rec) return { locked: false, remainingAttempts: MAX_FAILED_ATTEMPTS, lockoutSeconds: 0 };
  if (now - rec.firstFailAt > LOCKOUT_MS) {
    failRateByIp.delete(ip);
    return { locked: false, remainingAttempts: MAX_FAILED_ATTEMPTS, lockoutSeconds: 0 };
  }
  if (rec.count >= MAX_FAILED_ATTEMPTS) {
    return {
      locked: true,
      remainingAttempts: 0,
      lockoutSeconds: Math.max(1, Math.ceil((LOCKOUT_MS - (now - rec.firstFailAt)) / 1000))
    };
  }
  return {
    locked: false,
    remainingAttempts: Math.max(0, MAX_FAILED_ATTEMPTS - rec.count),
    lockoutSeconds: 0
  };
}

function recordFail(ip) {
  const now = Date.now();
  const rec = failRateByIp.get(ip);
  if (!rec || now - rec.firstFailAt > LOCKOUT_MS) {
    failRateByIp.set(ip, { count: 1, firstFailAt: now });
  } else {
    rec.count += 1;
    failRateByIp.set(ip, rec);
  }
  return getFailLockout(ip);
}

function verifyCaptchaChallenge({ captchaId, code, ip = '127.0.0.1', theme = 'light' } = {}) {
  cleanupExpired();
  const lock = getFailLockout(ip);
  if (lock.locked) {
    return {
      ok: false,
      status: 429,
      error: 'Too many failed verification attempts. Please wait before trying again.',
      lockoutSeconds: lock.lockoutSeconds,
      remainingAttempts: 0
    };
  }

  const parsed = verifySignedToken(captchaId);
  const now = Date.now();

  if (!parsed || !parsed.s || !parsed.h || !parsed.e || !parsed.n) {
    const failState = recordFail(ip);
    const next = createCaptchaChallenge({ ip, theme, bypassGenLimit: true });
    return {
      ok: false,
      status: 400,
      error: 'Invalid verification challenge. Please try the new code.',
      remainingAttempts: failState.remainingAttempts,
      lockoutSeconds: failState.lockoutSeconds,
      newChallenge: next.ok ? { captchaId: next.captchaId, image: next.image, expiresAt: next.expiresAt } : null
    };
  }

  if (now > parsed.e) {
    const failState = recordFail(ip);
    const next = createCaptchaChallenge({ ip, theme, bypassGenLimit: true });
    return {
      ok: false,
      status: 400,
      error: 'Verification code expired. A new code has been generated.',
      remainingAttempts: failState.remainingAttempts,
      lockoutSeconds: failState.lockoutSeconds,
      newChallenge: next.ok ? { captchaId: next.captchaId, image: next.image, expiresAt: next.expiresAt } : null
    };
  }

  if (usedNonces.has(parsed.n)) {
    const failState = recordFail(ip);
    const next = createCaptchaChallenge({ ip, theme, bypassGenLimit: true });
    return {
      ok: false,
      status: 400,
      error: 'Verification code has already been used. Please enter the new code.',
      remainingAttempts: failState.remainingAttempts,
      lockoutSeconds: failState.lockoutSeconds,
      newChallenge: next.ok ? { captchaId: next.captchaId, image: next.image, expiresAt: next.expiresAt } : null
    };
  }

  const cleanCode = String(code || '').trim().toUpperCase();
  const candidateHmac = computeSaltedHmac(parsed.s, cleanCode, parsed.e, parsed.n);
  const candBuf = Buffer.from(candidateHmac, 'hex');
  const expBuf = Buffer.from(parsed.h, 'hex');
  const isMatch = candBuf.length === expBuf.length && crypto.timingSafeEqual(candBuf, expBuf);

  // Single-use: invalidate nonce on any verification attempt
  usedNonces.set(parsed.n, parsed.e);

  if (!isMatch) {
    const failState = recordFail(ip);
    const next = createCaptchaChallenge({ ip, theme, bypassGenLimit: true });
    return {
      ok: false,
      status: 400,
      error: 'Incorrect verification code. A new code has been issued.',
      remainingAttempts: failState.remainingAttempts,
      lockoutSeconds: failState.lockoutSeconds,
      newChallenge: next.ok ? { captchaId: next.captchaId, image: next.image, expiresAt: next.expiresAt } : null
    };
  }

  failRateByIp.delete(ip);
  const passedToken = signPayload({
    passed: true,
    n: parsed.n,
    e: now + PASSED_TOKEN_TTL_MS
  });

  return {
    ok: true,
    status: 200,
    captchaPassedToken: passedToken
  };
}

function synthesizeCaptchaAudioWav(captchaId) {
  const parsed = verifySignedToken(captchaId);
  if (!parsed || !parsed.e || Date.now() > parsed.e || usedNonces.has(parsed.n)) {
    return null;
  }

  // Generate an audible WAV tone-sequence with subtle background noise & pauses (no answer text exposed)
  const sampleRate = 8000;
  const durationSec = 2.2;
  const numSamples = Math.floor(sampleRate * durationSec);
  const pcm = Buffer.alloc(numSamples * 2);

  // Derive deterministic tone frequencies from the HMAC digest (never reveals plaintext)
  const freqs = [440, 523.25, 587.33, 659.25];
  for (let i = 0; i < numSamples; i += 1) {
    const t = i / sampleRate;
    const slot = Math.floor(t / 0.55);
    const localT = t - slot * 0.55;
    const noise = (crypto.randomInt(-100, 101) / 100) * 0.04;
    let signal = 0;
    if (slot < 4 && localT < 0.35) {
      const f = freqs[(parsed.h.charCodeAt(slot) + slot) % freqs.length];
      signal = Math.sin(2 * Math.PI * f * t) * 0.35;
    }
    const sample = Math.max(-1, Math.min(1, signal + noise));
    pcm.writeInt16LE(Math.round(sample * 32767), i * 2);
  }

  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);

  return Buffer.concat([header, pcm]);
}

module.exports = {
  CAPTCHA_ALPHABET,
  CAPTCHA_TTL_MS,
  getClientIp,
  createCaptchaChallenge,
  verifyCaptchaChallenge,
  synthesizeCaptchaAudioWav
};
