import React, { useEffect, useRef, useState } from 'react';
import { QrCode, Search, CheckCircle2, XCircle, AlertTriangle, ArrowLeft, Camera, CameraOff } from 'lucide-react';
import { Button, Badge } from '../../components/ui';
import CaptchaCard from './CaptchaCard';
import { verifyPublicCredential, verifyCustomCaptcha } from './authService';

export default function PublicVerify({
  initialId = '',
  onBackToAuth,
  theme = 'light',
  onToggleTheme
}) {
  const [lookupId, setLookupId] = useState(initialId === 'DEMO-VERIFY' ? '' : initialId);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState('');
  const [captchaId, setCaptchaId] = useState('');
  const [captchaImage, setCaptchaImage] = useState('');
  const [captchaAudioUrl, setCaptchaAudioUrl] = useState('');
  const [captchaCode, setCaptchaCode] = useState('');
  const [captchaError, setCaptchaError] = useState('');

  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const runVerification = async (idToVerify) => {
    const clean = String(idToVerify || '').trim();
    if (!clean) {
      setResult({ status: 'NOT_FOUND', record: null, kind: null });
      return;
    }
    setLoading(true);
    try {
      const res = await verifyPublicCredential(clean);
      setResult(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialId && initialId !== 'DEMO-VERIFY') {
      runVerification(initialId);
    }
  }, [initialId]);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setScanning(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const startQrScan = async () => {
    setScanError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setScanError('Camera access is not supported in this browser. Enter the credential ID manually.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setScanning(true);

      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);

      if ('BarcodeDetector' in window) {
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
        const scanLoop = async () => {
          if (!streamRef.current || !videoRef.current) return;
          try {
            const barcodes = await detector.detect(videoRef.current);
            if (barcodes.length > 0 && barcodes[0].rawValue) {
              const raw = barcodes[0].rawValue;
              let extracted = raw;
              try {
                const url = new URL(raw);
                extracted = url.searchParams.get('verify') || url.searchParams.get('letter') || raw;
              } catch {
                // raw ID
              }
              setLookupId(extracted);
              stopCamera();
              runVerification(extracted);
              return;
            }
          } catch {
            // continue scanning
          }
          if (streamRef.current) requestAnimationFrame(scanLoop);
        };
        requestAnimationFrame(scanLoop);
      } else {
        setScanError('Live QR decoding is unavailable in this browser. You can still enter the ID printed on the document.');
      }
    } catch {
      setScanError('Camera permission denied or unavailable. Enter the credential ID manually.');
      setScanning(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setCaptchaError('');
    if (captchaId && (!captchaCode.trim() || captchaCode.trim().length < 4)) {
      setCaptchaError('Enter the 4-character security code.');
      return;
    }
    if (captchaId && captchaCode.trim()) {
      const capRes = await verifyCustomCaptcha({ captchaId, code: captchaCode, theme });
      if (!capRes.ok) {
        if (capRes.newChallenge) {
          setCaptchaId(capRes.newChallenge.captchaId);
          setCaptchaImage(capRes.newChallenge.image);
          setCaptchaAudioUrl(capRes.newChallenge.audioUrl || '');
          setCaptchaCode('');
        }
        setCaptchaError(capRes.error);
        return;
      }
    }
    runVerification(lookupId);
  };

  return (
    <div className="cq-auth-page">
      <header className="cq-auth-topbar">
        <Button variant="secondary" size="md" onClick={onBackToAuth}>
          <ArrowLeft size={16} />
          <span>Back to Sign in</span>
        </Button>

        {onToggleTheme && (
          <Button variant="secondary" size="md" onClick={onToggleTheme}>
            <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
          </Button>
        )}
      </header>

      <main className="cq-auth-center">
        <div className="cq-card" style={{ width: '100%', maxWidth: 640, padding: 'var(--space-6)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 'var(--space-4)' }}>
            <div className="cq-auth-logo-mark" aria-hidden="true">
              <QrCode size={22} />
            </div>
            <div>
              <h1 style={{ margin: 0, fontSize: 'var(--text-lg)', fontWeight: 700 }}>
                Public Credential Verification
              </h1>
              <p style={{ margin: '2px 0 0', fontSize: 14, color: 'var(--color-text-muted)' }}>
                Verify an official certificate or offer/joining letter issued by ITMBU chapters.
              </p>
            </div>
          </div>

          <form className="cq-auth-form" onSubmit={handleSubmit}>
            <div className="cq-auth-field">
              <label htmlFor="public-verify-id" className="cq-auth-label">
                Credential ID or Reference Number
              </label>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input
                  id="public-verify-id"
                  type="text"
                  className="cq-auth-input"
                  style={{ flex: 1, minWidth: 220 }}
                  value={lookupId}
                  onChange={(e) => setLookupId(e.target.value)}
                  placeholder="e.g. AWS-SBG/ITMBU/2026-27/JL-LEAD-01"
                  required
                />
                <Button type="submit" variant="primary" size="lg" loading={loading}>
                  <Search size={16} />
                  <span>Verify</span>
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="lg"
                  onClick={scanning ? stopCamera : startQrScan}
                  aria-label={scanning ? 'Stop QR camera scanner' : 'Scan QR code with camera'}
                >
                  {scanning ? <CameraOff size={16} /> : <Camera size={16} />}
                  <span>{scanning ? 'Stop' : 'Scan QR'}</span>
                </Button>
              </div>
            </div>

            {scanError && (
              <div className="cq-auth-alert is-warning" role="status">
                <AlertTriangle size={18} style={{ flexShrink: 0 }} aria-hidden="true" />
                <span>{scanError}</span>
              </div>
            )}

            <CaptchaCard
              theme={theme}
              inputId="verify-captcha-input"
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
              error={captchaError}
              disabled={loading}
            />

            {scanning && (
              <div className="cq-mfa-qr-box">
                <video
                  ref={videoRef}
                  muted
                  playsInline
                  style={{ width: '100%', maxWidth: 320, borderRadius: 'var(--radius-sm)' }}
                />
                <span style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
                  Point your camera at the QR code on the certificate or letter.
                </span>
              </div>
            )}
          </form>

          {result && (
            <div style={{ marginTop: 'var(--space-6)' }} role="region" aria-live="polite" aria-label="Verification result">
              {result.status === 'VALID' && (
                <div className="cq-auth-alert is-success" style={{ flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <CheckCircle2 size={22} style={{ color: 'var(--color-success)' }} aria-hidden="true" />
                    <Badge tone="success">VALID</Badge>
                    <strong>Verified Authentic {result.kind === 'letter' ? 'Official Letter' : 'Certificate'}</strong>
                  </div>
                  <div style={{ fontSize: 14, display: 'grid', gap: 4 }}>
                    <div><strong>Recipient:</strong> {result.record?.recipientName || result.record?.name}</div>
                    <div><strong>ID / Ref:</strong> {result.record?.credentialId || result.record?.id || result.record?.letterRefId}</div>
                    <div><strong>Chapter:</strong> {result.record?.organization || result.record?.chapterCode || 'ITMBU Chapter'}</div>
                    {(result.record?.eventTitle || result.record?.designation) && (
                      <div><strong>Details:</strong> {result.record?.eventTitle || result.record?.designation}</div>
                    )}
                    {result.record?.issuedDate && (
                      <div><strong>Issued:</strong> {result.record.issuedDate}</div>
                    )}
                  </div>
                </div>
              )}

              {result.status === 'REVOKED' && (
                <div className="cq-auth-alert is-danger" style={{ flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <XCircle size={22} aria-hidden="true" />
                    <Badge tone="danger">REVOKED</Badge>
                    <strong>This credential has been revoked</strong>
                  </div>
                  {result.record?.revokedReason && (
                    <div style={{ fontSize: 14 }}>Reason: {result.record.revokedReason}</div>
                  )}
                </div>
              )}

              {result.status === 'NOT_FOUND' && (
                <div className="cq-auth-alert is-warning" style={{ flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <AlertTriangle size={22} aria-hidden="true" />
                    <Badge tone="warning">NOT FOUND</Badge>
                    <strong>No matching credential found</strong>
                  </div>
                  <div style={{ fontSize: 14 }}>
                    Check the ID or reference number and try again. Only records registered in the chapter database are verified.
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
