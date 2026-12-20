import React, { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, AlertCircle, Clock } from 'lucide-react';
import { Button } from '../../components/ui';
import CaptchaCard from './CaptchaCard';
import { signInWithSupabase, verifyCustomCaptcha } from './authService';

export default function SignInForm({
  theme = 'light',
  onSuccess,
  onAccountStatus,
  onForgotPassword
}) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberDevice, setRememberDevice] = useState(false); // Unchecked by default
  const [captchaId, setCaptchaId] = useState('');
  const [captchaImage, setCaptchaImage] = useState('');
  const [captchaAudioUrl, setCaptchaAudioUrl] = useState('');
  const [captchaCode, setCaptchaCode] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [remainingAttempts, setRemainingAttempts] = useState(null);
  const [lockoutSeconds, setLockoutSeconds] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const identifierRef = useRef(null);
  const passwordRef = useRef(null);
  const captchaRef = useRef(null);

  const turnstileKey =
    process.env.REACT_APP_TURNSTILE_SITE_KEY ||
    process.env.VITE_TURNSTILE_SITE_KEY ||
    '';

  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const timer = setInterval(() => {
      setLockoutSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [lockoutSeconds]);

  const formatCountdown = (secs) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return mins > 0 ? `${mins}m ${String(rem).padStart(2, '0')}s` : `${rem}s`;
  };

  const handleChallengeLoaded = ({ captchaId: id, image, audioUrl }) => {
    setCaptchaId(id);
    setCaptchaImage(image);
    setCaptchaAudioUrl(audioUrl);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    const nextErrors = {};

    if (!identifier.trim()) {
      nextErrors.identifier = 'Enter your email address or username.';
    }
    if (!password) {
      nextErrors.password = 'Enter your password.';
    }
    if (!captchaCode.trim() || captchaCode.trim().length < 4) {
      nextErrors.captcha = 'Enter the 4-character security code.';
    }
    if (turnstileKey && !turnstileToken) {
      nextErrors.captcha = 'Complete both the security code and Turnstile verification.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      if (nextErrors.identifier) {
        identifierRef.current?.focus();
      } else if (nextErrors.password) {
        passwordRef.current?.focus();
      } else {
        document.getElementById('signin-captcha-input')?.focus();
      }
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      // Server-side CAPTCHA verification first
      const captchaRes = await verifyCustomCaptcha({
        captchaId,
        code: captchaCode,
        theme
      });

      if (!captchaRes.ok) {
        if (captchaRes.newChallenge) {
          handleChallengeLoaded(captchaRes.newChallenge);
          setCaptchaCode('');
        }
        if (typeof captchaRes.remainingAttempts === 'number') {
          setRemainingAttempts(captchaRes.remainingAttempts);
        }
        if (captchaRes.lockoutSeconds > 0) {
          setLockoutSeconds(captchaRes.lockoutSeconds);
        }
        setFieldErrors({ captcha: captchaRes.error });
        document.getElementById('signin-captcha-input')?.focus();
        return;
      }

      const result = await signInWithSupabase({
        identifier,
        password,
        captchaToken: turnstileToken || undefined
      });

      if (!result.ok) {
        if (result.accountStatus) {
          onAccountStatus?.({
            status: result.accountStatus,
            chapterCode: result.chapterCode,
            profile: result.profile
          });
          return;
        }

        setFormError(result.error || 'Email or password is incorrect.');
        if (typeof result.remainingAttempts === 'number') {
          setRemainingAttempts(result.remainingAttempts);
        }
        if (result.lockoutSeconds > 0) {
          setLockoutSeconds(result.lockoutSeconds);
        }
        identifierRef.current?.focus();
        return;
      }

      onSuccess?.({
        ...result,
        rememberDevice
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form className="cq-auth-form" onSubmit={handleSubmit} noValidate>
      <div>
        <h2 style={{ margin: 0, fontSize: 'var(--text-lg)', fontWeight: 700 }}>
          Sign in to your account
        </h2>
        <p style={{ margin: '4px 0 0', fontSize: 14, color: 'var(--color-text-muted)' }}>
          Your role and chapter are loaded securely from your verified profile.
        </p>
      </div>

      {formError && (
        <div className="cq-auth-alert is-danger" role="alert" aria-live="polite">
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
          <div>
            <div>{formError}</div>
            {remainingAttempts !== null && remainingAttempts > 0 && lockoutSeconds === 0 && (
              <div style={{ fontSize: 13, marginTop: 4 }}>
                Remaining attempts before temporary lockout: <strong>{remainingAttempts}</strong>
              </div>
            )}
            {lockoutSeconds > 0 && (
              <div style={{ fontSize: 13, marginTop: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Clock size={14} aria-hidden="true" />
                <span>Try again in <strong>{formatCountdown(lockoutSeconds)}</strong>.</span>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="cq-auth-field">
        <label htmlFor="signin-identifier" className="cq-auth-label">
          Email or username
        </label>
        <input
          ref={identifierRef}
          id="signin-identifier"
          name="username"
          type="text"
          autoComplete="username"
          className="cq-auth-input"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          aria-invalid={Boolean(fieldErrors.identifier)}
          aria-describedby={fieldErrors.identifier ? 'signin-identifier-error' : undefined}
          required
        />
        {fieldErrors.identifier && (
          <p id="signin-identifier-error" className="cq-auth-error" role="alert">
            {fieldErrors.identifier}
          </p>
        )}
      </div>

      <div className="cq-auth-field">
        <label htmlFor="signin-password" className="cq-auth-label">
          Password
        </label>
        <div className="cq-auth-input-wrap">
          <input
            ref={passwordRef}
            id="signin-password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            className="cq-auth-input has-toggle"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby={fieldErrors.password ? 'signin-password-error' : undefined}
            required
          />
          <button
            type="button"
            className="cq-auth-eye-btn"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            aria-pressed={showPassword}
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
        {fieldErrors.password && (
          <p id="signin-password-error" className="cq-auth-error" role="alert">
            {fieldErrors.password}
          </p>
        )}
      </div>

      <div className="cq-auth-row-between">
        <label className="cq-auth-checkbox">
          <input
            type="checkbox"
            checked={rememberDevice}
            onChange={(e) => setRememberDevice(e.target.checked)}
          />
          <span>Remember this device</span>
        </label>

        <button
          type="button"
          className="cq-auth-link-btn"
          onClick={onForgotPassword}
        >
          Forgot password?
        </button>
      </div>

      <div ref={captchaRef}>
        <CaptchaCard
          theme={theme}
          inputId="signin-captcha-input"
          captchaId={captchaId}
          captchaImage={captchaImage}
          audioUrl={captchaAudioUrl}
          code={captchaCode}
          onCodeChange={setCaptchaCode}
          onChallengeLoaded={handleChallengeLoaded}
          onTurnstileToken={setTurnstileToken}
          error={fieldErrors.captcha}
          disabled={isSubmitting || lockoutSeconds > 0}
        />
      </div>

      <Button
        type="submit"
        variant="primary"
        size="lg"
        loading={isSubmitting}
        disabled={isSubmitting || lockoutSeconds > 0}
        style={{ width: '100%' }}
      >
        {lockoutSeconds > 0 ? `Locked (${formatCountdown(lockoutSeconds)})` : 'Sign in'}
      </Button>
    </form>
  );
}
