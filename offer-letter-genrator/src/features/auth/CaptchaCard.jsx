import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, Volume2, ShieldCheck } from 'lucide-react';
import TurnstileWidget from './TurnstileWidget';

const FALLBACK_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
// In-memory local fallback store (only used when /api/captcha/* is not mounted, e.g. static GitHub Pages or un-restarted dev server)
const localFallbackChallenges = new Map();

function createLocalFallbackChallenge(theme = 'light') {
  const isDark = theme === 'dark';
  const bg = isDark ? '#111827' : '#f8fafc';
  const fgPalette = isDark
    ? ['#f8fafc', '#fbbf24', '#38bdf8', '#4ade80']
    : ['#0f172a', '#b45309', '#1d4ed8', '#15803d'];
  const noiseColor = isDark ? '#334155' : '#cbd5e1';

  const bytes = new Uint8Array(8);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 8; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }

  let code = '';
  for (let i = 0; i < 4; i += 1) {
    code += FALLBACK_ALPHABET[bytes[i] % FALLBACK_ALPHABET.length];
  }

  let noiseLines = '';
  for (let i = 0; i < 5; i += 1) {
    const x1 = (bytes[i % 8] * 7) % 180;
    const y1 = (bytes[(i + 1) % 8] * 3) % 56;
    const x2 = (bytes[(i + 2) % 8] * 11) % 180;
    const y2 = (bytes[(i + 3) % 8] * 5) % 56;
    noiseLines += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${noiseColor}" stroke-width="1.4" opacity="0.75"/>`;
  }

  let charsSvg = '';
  for (let i = 0; i < 4; i += 1) {
    const x = 24 + i * 38;
    const y = 37 + ((bytes[i] % 7) - 3);
    const rot = ((bytes[i + 4] % 30) - 15);
    const color = fgPalette[i % fgPalette.length];
    charsSvg += `<text x="${x}" y="${y}" fill="${color}" font-family="monospace" font-size="28" font-weight="800" transform="rotate(${rot} ${x} ${y})">${code[i]}</text>`;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="56" viewBox="0 0 180 56" role="img"><rect width="180" height="56" rx="8" fill="${bg}"/>${noiseLines}${charsSvg}</svg>`;
  const image = `data:image/svg+xml;base64,${btoa(svg)}`;
  const captchaId = `local-${Date.now()}-${Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('')}`;

  localFallbackChallenges.set(captchaId, {
    code,
    expiresAt: Date.now() + 2 * 60 * 1000
  });

  return { captchaId, image, audioUrl: '' };
}

export function verifyLocalFallbackCaptcha({ captchaId, code, theme = 'light' }) {
  const rec = localFallbackChallenges.get(captchaId);
  localFallbackChallenges.delete(captchaId);
  if (!rec || Date.now() > rec.expiresAt) {
    return {
      ok: false,
      error: 'Verification code expired. A new code has been issued.',
      newChallenge: createLocalFallbackChallenge(theme)
    };
  }
  if (String(code || '').trim().toUpperCase() !== rec.code) {
    return {
      ok: false,
      error: 'Incorrect verification code. A new code has been issued.',
      newChallenge: createLocalFallbackChallenge(theme)
    };
  }
  return { ok: true, captchaPassedToken: `local-passed-${Date.now()}` };
}

/**
 * Visible 4-character CAPTCHA card.
 * - Uses server-side /api/captcha/new (svg-captcha + HMAC) when mounted (Vercel / restarted CRA).
 * - Automatically falls back to local cryptographic SVG challenge if /api/captcha/new returns 404.
 */
export default function CaptchaCard({
  theme = 'light',
  captchaId,
  captchaImage,
  audioUrl,
  code,
  onCodeChange,
  onChallengeLoaded,
  onTurnstileToken,
  error = '',
  disabled = false,
  inputId = 'captcha-code-input'
}) {
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const audioRef = useRef(null);

  const turnstileKey =
    process.env.REACT_APP_TURNSTILE_SITE_KEY ||
    process.env.VITE_TURNSTILE_SITE_KEY ||
    '';

  const fetchNewChallenge = useCallback(async (announce = false) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/captcha/new?theme=${theme === 'dark' ? 'dark' : 'light'}`, {
        method: 'GET',
        cache: 'no-store'
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.captchaId && data?.image) {
          onChallengeLoaded?.({
            captchaId: data.captchaId,
            image: data.image,
            audioUrl: data.audioUrl || `/api/captcha/audio?captchaId=${encodeURIComponent(data.captchaId)}`
          });
          onCodeChange?.('');
          if (announce) setStatusMsg('New verification code loaded.');
          return;
        }
      }
      // Fallback when /api/captcha/new is not mounted (e.g. 404 on static hosting or un-restarted dev server)
      const fallback = createLocalFallbackChallenge(theme);
      onChallengeLoaded?.(fallback);
      onCodeChange?.('');
      if (announce) setStatusMsg('New verification code loaded.');
    } catch {
      const fallback = createLocalFallbackChallenge(theme);
      onChallengeLoaded?.(fallback);
      onCodeChange?.('');
      if (announce) setStatusMsg('New verification code loaded.');
    } finally {
      setLoading(false);
    }
  }, [theme, onChallengeLoaded, onCodeChange]);

  useEffect(() => {
    if (!captchaId) {
      fetchNewChallenge(false);
    }
  }, [captchaId, fetchNewChallenge]);

  const handlePlayAudio = () => {
    if (!captchaId) return;
    if (String(captchaId).startsWith('local-')) {
      const rec = localFallbackChallenges.get(captchaId);
      if (rec && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(rec.code.split('').join(' ... '));
        utter.rate = 0.78;
        window.speechSynthesis.speak(utter);
        setStatusMsg('Playing audio verification challenge.');
      } else {
        setStatusMsg('Audio playback is unavailable.');
      }
      return;
    }

    const src = audioUrl || `/api/captcha/audio?captchaId=${encodeURIComponent(captchaId)}`;
    setStatusMsg('Playing audio verification challenge.');
    if (audioRef.current) {
      audioRef.current.src = src;
      audioRef.current.play().catch(() => {
        setStatusMsg('Audio playback was blocked by your browser.');
      });
    }
  };

  return (
    <div className="cq-captcha-card" aria-label="Security verification">
      <div className="cq-captcha-header">
        <span className="cq-captcha-title">
          <ShieldCheck size={15} aria-hidden="true" />
          <span>Security verification</span>
        </span>
        <div className="cq-captcha-actions">
          <button
            type="button"
            className="cq-captcha-icon-btn"
            onClick={handlePlayAudio}
            disabled={disabled || !captchaId}
            aria-label="Play audio verification challenge"
            title="Listen to audio challenge"
          >
            <Volume2 size={15} />
          </button>
          <button
            type="button"
            className="cq-captcha-icon-btn"
            onClick={() => fetchNewChallenge(true)}
            disabled={disabled || loading}
            aria-label="Refresh verification code"
            title="Refresh code"
          >
            <RefreshCw size={15} className={loading ? 'spin-anim' : ''} />
          </button>
        </div>
      </div>

      <div className="cq-captcha-body">
        <div className="cq-captcha-img-wrap">
          {captchaImage ? (
            <img
              src={captchaImage}
              alt="4-character security verification code"
              className="cq-captcha-img"
            />
          ) : (
            <div className="cq-captcha-placeholder">Loading code...</div>
          )}
        </div>

        <div className="cq-auth-field" style={{ flex: 1 }}>
          <label htmlFor={inputId} className="cq-auth-label">
            Enter code
          </label>
          <input
            id={inputId}
            name="captcha-code"
            type="text"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={4}
            className="cq-auth-input cq-captcha-input"
            value={code}
            disabled={disabled}
            onChange={(e) => onCodeChange?.(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4))}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${inputId}-error` : undefined}
            required
          />
        </div>
      </div>

      <audio ref={audioRef} preload="none" className="sr-only" />

      {error && (
        <p id={`${inputId}-error`} className="cq-auth-error" role="alert">
          {error}
        </p>
      )}

      <span className="sr-only" aria-live="polite">
        {statusMsg}
      </span>

      {turnstileKey && (
        <div style={{ marginTop: 4 }}>
          <TurnstileWidget
            theme={theme}
            onToken={onTurnstileToken}
            onExpire={() => onTurnstileToken?.('')}
            disabled={disabled}
          />
        </div>
      )}
    </div>
  );
}
