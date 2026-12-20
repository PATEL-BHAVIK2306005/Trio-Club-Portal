import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, Volume2, ShieldCheck } from 'lucide-react';
import TurnstileWidget from './TurnstileWidget';

/**
 * Visible 4-character server-backed CAPTCHA card.
 * - Fetches challenge from GET /api/captcha/new (answer never sent to browser).
 * - Supports Refresh, Audio playback (/api/captcha/audio), and optional Turnstile extra layer.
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
      const data = await res.json();
      if (res.ok && data?.captchaId && data?.image) {
        onChallengeLoaded?.({
          captchaId: data.captchaId,
          image: data.image,
          audioUrl: data.audioUrl || `/api/captcha/audio?captchaId=${encodeURIComponent(data.captchaId)}`
        });
        onCodeChange?.('');
        if (announce) setStatusMsg('New verification code loaded.');
      } else {
        setStatusMsg(data?.error || 'Unable to load verification code. Please try again.');
      }
    } catch {
      setStatusMsg('Unable to reach verification service.');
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
