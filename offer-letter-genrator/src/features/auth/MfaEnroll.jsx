import React, { useEffect, useState } from 'react';
import { ShieldCheck, Copy, Check, AlertCircle } from 'lucide-react';
import { Button, Skeleton } from '../../components/ui';
import { enrollTotpFactor, verifyTotpCode } from './authService';

export default function MfaEnroll({
  required = true,
  onComplete,
  onCancel
}) {
  const [loading, setLoading] = useState(true);
  const [factorId, setFactorId] = useState(null);
  const [qrCode, setQrCode] = useState('');
  const [secret, setSecret] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState([]);
  const [code, setCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      const res = await enrollTotpFactor();
      if (!active) return;
      if (!res.ok) {
        setError(res.error);
      } else {
        setFactorId(res.factorId);
        setQrCode(res.qrCode || '');
        setSecret(res.secret || '');
        setRecoveryCodes(res.recoveryCodes || []);
      }
      setLoading(false);
    })();
    return () => { active = false; };
  }, []);

  const handleCopyRecovery = async () => {
    try {
      await navigator.clipboard.writeText(recoveryCodes.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    if (!factorId || code.replace(/\s+/g, '').length < 6) {
      setError('Enter the 6-digit code from your authenticator app.');
      return;
    }
    setError('');
    setVerifying(true);
    try {
      const res = await verifyTotpCode({ factorId, code });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onComplete?.();
    } finally {
      setVerifying(false);
    }
  };

  return (
    <form className="cq-auth-form" onSubmit={handleVerify} noValidate>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <ShieldCheck size={20} style={{ color: 'var(--chapter-accent)' }} aria-hidden="true" />
          <h2 style={{ margin: 0, fontSize: 'var(--text-lg)', fontWeight: 700 }}>
            Set up two-factor authentication
          </h2>
        </div>
        <p style={{ margin: '4px 0 0', fontSize: 14, color: 'var(--color-text-muted)' }}>
          {required
            ? 'Admin, treasurer, and super-admin accounts require TOTP 2FA.'
            : 'Protect your account with an authenticator app.'}
        </p>
      </div>

      {error && (
        <div className="cq-auth-alert is-danger" role="alert" aria-live="polite">
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="cq-mfa-qr-box">
          <Skeleton width={180} height={180} />
          <Skeleton width="70%" height={18} />
        </div>
      ) : (
        <div className="cq-mfa-qr-box">
          {qrCode && (
            <img
              src={qrCode}
              alt="Scan this QR code with your authenticator app"
              className="cq-mfa-qr-img"
            />
          )}
          {secret && (
            <div style={{ fontSize: 13, textAlign: 'center', wordBreak: 'break-all' }}>
              <span style={{ color: 'var(--color-text-muted)' }}>Manual key: </span>
              <code style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{secret}</code>
            </div>
          )}

          {recoveryCodes.length > 0 && (
            <div style={{ width: '100%' }}>
              <div className="cq-auth-row-between" style={{ marginBottom: 6 }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>Save your recovery codes</span>
                <Button type="button" variant="ghost" size="sm" onClick={handleCopyRecovery}>
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </Button>
              </div>
              <div className="cq-recovery-grid">
                {recoveryCodes.map((rc) => (
                  <div key={rc} className="cq-recovery-code">{rc}</div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="cq-auth-field">
        <label htmlFor="mfa-enroll-code" className="cq-auth-label">
          6-digit verification code
        </label>
        <input
          id="mfa-enroll-code"
          name="one-time-code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          className="cq-auth-input"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, ''))}
          placeholder="000000"
          required
        />
      </div>

      <div className="cq-auth-row-between">
        {onCancel && (
          <Button type="button" variant="secondary" size="md" onClick={onCancel}>
            Sign out
          </Button>
        )}
        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={verifying}
          disabled={loading || verifying}
          style={{ flex: 1 }}
        >
          Verify &amp; enable 2FA
        </Button>
      </div>
    </form>
  );
}
