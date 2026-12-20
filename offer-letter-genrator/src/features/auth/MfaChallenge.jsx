import React, { useState } from 'react';
import { Shield, AlertCircle } from 'lucide-react';
import { Button } from '../../components/ui';
import { verifyTotpCode } from './authService';

export default function MfaChallenge({ factorId, onVerified, onSignOut }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const clean = code.replace(/\s+/g, '');
    if (clean.length < 6) {
      setError('Enter the 6-digit code from your authenticator app.');
      return;
    }

    setError('');
    setVerifying(true);
    try {
      const res = await verifyTotpCode({ factorId, code: clean });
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
          Enter the 6-digit code from your authenticator app to continue.
        </p>
      </div>

      {error && (
        <div className="cq-auth-alert is-danger" role="alert" aria-live="polite">
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <div className="cq-auth-field">
        <label htmlFor="mfa-challenge-code" className="cq-auth-label">
          Authentication code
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
          disabled={verifying}
          style={{ flex: 1 }}
        >
          Verify code
        </Button>
      </div>
    </form>
  );
}
