import React, { useEffect, useState } from 'react';
import { Shield, Mail, AlertCircle, CheckCircle2 } from 'lucide-react';
import { Button } from '../../components/ui';
import {
  verifyTotpCode,
  sendEmailTwoFactorOtp,
  verifyEmailTwoFactorOtp
} from './authService';

export default function MfaChallenge({ factorId, email = '', onVerified, onSignOut }) {
  const [method, setMethod] = useState('totp'); // 'totp' | 'email'
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpToken, setOtpToken] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const handleSendEmailOtp = async () => {
    setError('');
    setInfoMsg('');
    setSendingOtp(true);
    try {
      const res = await sendEmailTwoFactorOtp(email);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setOtpToken(res.otpToken || '');
      setOtpSent(true);
      setResendCooldown(30);
      setInfoMsg(`6-digit verification code sent to ${email}.`);
    } finally {
      setSendingOtp(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const clean = code.replace(/\s+/g, '');
    if (clean.length < 6) {
      setError('Enter the 6-digit verification code.');
      return;
    }

    setError('');
    setVerifying(true);
    try {
      const res = method === 'email'
        ? await verifyEmailTwoFactorOtp({ otpToken, code: clean, email })
        : await verifyTotpCode({ factorId, code: clean });

      if (!res.ok) {
        setError(res.error);
        return;
      }
      onVerified?.();
    } finally {
      setVerifying(false);
    }
  };

  return (
    <form className="cq-auth-form" onSubmit={handleSubmit} noValidate>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Shield size={20} style={{ color: 'var(--chapter-accent)' }} aria-hidden="true" />
          <h2 style={{ margin: 0, fontSize: 'var(--text-lg)', fontWeight: 700 }}>
            Two-factor verification
          </h2>
        </div>
        <p style={{ margin: '4px 0 0', fontSize: 14, color: 'var(--color-text-muted)' }}>
          Verify using your Authenticator App or a 6-digit Email OTP.
        </p>
      </div>

      {/* 2-Method Switcher */}
      <div className="letter-type-toggle-row" role="tablist" aria-label="2FA verification method">
        <button
          type="button"
          role="tab"
          aria-selected={method === 'totp'}
          className={`letter-type-option ${method === 'totp' ? 'active' : ''}`}
          onClick={() => {
            setMethod('totp');
            setError('');
            setInfoMsg('');
            setCode('');
          }}
        >
          <Shield size={16} aria-hidden="true" />
          <span>
            <strong>Authenticator App</strong>
            <small>6-digit TOTP code</small>
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={method === 'email'}
          className={`letter-type-option ${method === 'email' ? 'active' : ''}`}
          onClick={() => {
            setMethod('email');
            setError('');
            setCode('');
          }}
        >
          <Mail size={16} aria-hidden="true" />
          <span>
            <strong>Email 6-Digit OTP</strong>
            <small>Send code to {email || 'your email'}</small>
          </span>
        </button>
      </div>

      {error && (
        <div className="cq-auth-alert is-danger" role="alert" aria-live="polite">
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {infoMsg && (
        <div className="cq-auth-alert is-success" role="status" aria-live="polite">
          <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
          <span>{infoMsg}</span>
        </div>
      )}

      {method === 'email' && (
        <div className="cq-auth-row-between">
          <span style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
            {otpSent ? `Code sent to ${email}` : `Target: ${email || 'Account email'}`}
          </span>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            loading={sendingOtp}
            disabled={sendingOtp || resendCooldown > 0 || !email}
            onClick={handleSendEmailOtp}
          >
            {resendCooldown > 0
              ? `Resend in ${resendCooldown}s`
              : (otpSent ? 'Resend 6-digit OTP' : 'Send 6-digit OTP')}
          </Button>
        </div>
      )}

      <div className="cq-auth-field">
        <label htmlFor="mfa-challenge-code" className="cq-auth-label">
          {method === 'email' ? 'Email 6-digit OTP' : 'Authentication code'}
        </label>
        <input
          id="mfa-challenge-code"
          name="one-time-code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          className="cq-auth-input"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, ''))}
          required
          autoFocus
        />
      </div>

      <div className="cq-auth-row-between">
        <Button type="button" variant="secondary" size="md" onClick={onSignOut}>
          Sign out
        </Button>
        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={verifying}
          disabled={verifying || (method === 'email' && !otpSent)}
          style={{ flex: 1 }}
        >
          Verify code
        </Button>
      </div>
    </form>
  );
}
