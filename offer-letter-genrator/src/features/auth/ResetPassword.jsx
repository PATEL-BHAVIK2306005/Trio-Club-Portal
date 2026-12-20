import React, { useRef, useState } from 'react';
import { Eye, EyeOff, AlertCircle, CheckCircle2 } from 'lucide-react';
import { Button } from '../../components/ui';
import { completePasswordReset, evaluatePasswordStrength } from './authService';

export default function ResetPassword({
  isLinkExpired = false,
  onSuccessToSignIn,
  onRequestNewLink
}) {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const passRef = useRef(null);

  const strength = evaluatePasswordStrength(newPassword);

  if (isLinkExpired) {
    return (
      <div className="cq-auth-form" role="alert">
        <div className="cq-auth-alert is-danger">
          <AlertCircle size={20} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
          <div>
            <strong>Password reset link expired or already used</strong>
            <p style={{ margin: '6px 0 0' }}>
              For your security, password reset links are single-use and expire shortly after they are sent. Please request a new reset link.
            </p>
          </div>
        </div>
        <Button variant="primary" size="lg" onClick={onRequestNewLink} style={{ width: '100%' }}>
          Request a new reset link
        </Button>
      </div>
    );
  }

  if (isDone) {
    return (
      <div className="cq-auth-form" role="status" aria-live="polite">
        <div className="cq-auth-alert is-success">
          <CheckCircle2 size={20} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
          <div>
            <strong>Password updated</strong>
            <p style={{ margin: '6px 0 0' }}>
              Your password has been changed successfully. You can now sign in with your new password.
            </p>
          </div>
        </div>
        <Button variant="primary" size="lg" onClick={onSuccessToSignIn} style={{ width: '100%' }}>
          Continue to Sign in
        </Button>
      </div>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (strength.score < 3) {
      setError('Choose a stronger password (at least 10 characters with mixed case, numbers, or symbols).');
      passRef.current?.focus();
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await completePasswordReset({ newPassword });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setIsDone(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form className="cq-auth-form" onSubmit={handleSubmit} noValidate>
      <div>
        <h2 style={{ margin: 0, fontSize: 'var(--text-lg)', fontWeight: 700 }}>
          Create a new password
        </h2>
        <p style={{ margin: '4px 0 0', fontSize: 14, color: 'var(--color-text-muted)' }}>
          Choose a strong password that you do not use elsewhere.
        </p>
      </div>

      {error && (
        <div className="cq-auth-alert is-danger" role="alert" aria-live="polite">
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <div className="cq-auth-field">
        <label htmlFor="reset-new-pass" className="cq-auth-label">New password</label>
        <div className="cq-auth-input-wrap">
          <input
            ref={passRef}
            id="reset-new-pass"
            name="new-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            className="cq-auth-input has-toggle"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />
          <button
            type="button"
            className="cq-auth-eye-btn"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>

        <div className="cq-strength-wrap" aria-live="polite">
          <div className="cq-strength-bars" aria-hidden="true">
            {[1, 2, 3, 4, 5].map((idx) => (
              <div
                key={idx}
                className={`cq-strength-bar ${strength.score >= idx ? `is-${strength.tone}` : ''}`}
              />
            ))}
          </div>
          <div className="cq-strength-meta">
            <span>Strength: <strong>{strength.label}</strong></span>
          </div>
        </div>
      </div>

      <div className="cq-auth-field">
        <label htmlFor="reset-confirm-pass" className="cq-auth-label">Confirm new password</label>
        <input
          id="reset-confirm-pass"
          name="confirm-password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          className="cq-auth-input"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
        />
      </div>

      <Button type="submit" variant="primary" size="lg" loading={isSubmitting} style={{ width: '100%' }}>
        Update password
      </Button>
    </form>
  );
}
