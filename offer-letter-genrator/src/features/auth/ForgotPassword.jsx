import React, { useRef, useState } from 'react';
import { CheckCircle2, ArrowLeft } from 'lucide-react';
import { Button } from '../../components/ui';
import CaptchaCard from './CaptchaCard';
import { sendPasswordResetEmail, verifyCustomCaptcha } from './authService';

export default function ForgotPassword({ theme = 'light', onBackToSignIn }) {
  const [email, setEmail] = useState('');
  const [captchaId, setCaptchaId] = useState('');
  const [captchaImage, setCaptchaImage] = useState('');
  const [captchaAudioUrl, setCaptchaAudioUrl] = useState('');
  const [captchaCode, setCaptchaCode] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [captchaError, setCaptchaError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [confirmationMessage, setConfirmationMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const emailRef = useRef(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !email.includes('@')) {
      setEmailError('Enter a valid email address.');
      emailRef.current?.focus();
      return;
    }

    if (!captchaCode.trim() || captchaCode.trim().length < 4) {
      setCaptchaError('Enter the 4-character security code.');
      return;
    }

    setEmailError('');
    setCaptchaError('');
    setIsSubmitting(true);
    try {
      const captchaRes = await verifyCustomCaptcha({ captchaId, code: captchaCode, theme });
      if (!captchaRes.ok) {
        if (captchaRes.newChallenge) {
          setCaptchaId(captchaRes.newChallenge.captchaId);
          setCaptchaImage(captchaRes.newChallenge.image);
          setCaptchaAudioUrl(captchaRes.newChallenge.audioUrl || '');
          setCaptchaCode('');
        }
        setCaptchaError(captchaRes.error);
        return;
      }

      const res = await sendPasswordResetEmail({ email, captchaToken: turnstileToken || undefined });
      setConfirmationMessage(res.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (confirmationMessage) {
    return (
      <div className="cq-auth-form" role="status" aria-live="polite">
        <div className="cq-auth-alert is-success">
          <CheckCircle2 size={20} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
          <div>
            <strong>Check your email</strong>
            <p style={{ margin: '6px 0 0' }}>{confirmationMessage}</p>
          </div>
        </div>

        <Button variant="primary" size="lg" onClick={onBackToSignIn} style={{ width: '100%' }}>
          Back to Sign in
        </Button>
      </div>
    );
  }

  return (
    <form className="cq-auth-form" onSubmit={handleSubmit} noValidate>
      <div>
        <button type="button" className="cq-auth-link-btn" onClick={onBackToSignIn} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
          <ArrowLeft size={15} aria-hidden="true" />
          <span>Back to Sign in</span>
        </button>
        <h2 style={{ margin: 0, fontSize: 'var(--text-lg)', fontWeight: 700 }}>
          Reset your password
        </h2>
        <p style={{ margin: '4px 0 0', fontSize: 14, color: 'var(--color-text-muted)' }}>
          Enter your account email and we will send a password reset link.
        </p>
      </div>

      <div className="cq-auth-field">
        <label htmlFor="forgot-email" className="cq-auth-label">Email address</label>
        <input
          ref={emailRef}
          id="forgot-email"
          name="email"
          type="email"
          autoComplete="email"
          className="cq-auth-input"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-invalid={Boolean(emailError)}
          aria-describedby={emailError ? 'forgot-email-err' : undefined}
          required
        />
        {emailError && <p id="forgot-email-err" className="cq-auth-error" role="alert">{emailError}</p>}
      </div>

      <CaptchaCard
        theme={theme}
        inputId="forgot-captcha-input"
        captchaId={captchaId}
        captchaImage={captchaImage}
        audioUrl={captchaAudioUrl}
        code={captchaCode}
        onCodeChange={setCaptchaCode}
        onChallengeLoaded={({ captchaId: id, image, audioUrl }) => {
          setCaptchaId(id);
          setCaptchaImage(image);
          setCaptchaAudioUrl(audioUrl || '');
        }}
        onTurnstileToken={setTurnstileToken}
        error={captchaError}
        disabled={isSubmitting}
      />

      <Button type="submit" variant="primary" size="lg" loading={isSubmitting} style={{ width: '100%' }}>
        Send reset link
      </Button>
    </form>
  );
}
