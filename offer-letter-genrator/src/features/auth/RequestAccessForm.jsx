import React, { useRef, useState } from 'react';
import { Eye, EyeOff, CheckCircle2, AlertCircle } from 'lucide-react';
import { Button } from '../../components/ui';
import CaptchaCard from './CaptchaCard';
import {
  CHAPTER_OPTIONS,
  SEMESTER_OPTIONS,
  TRACK_OPTIONS,
  evaluatePasswordStrength,
  requestAccessWithSupabase,
  verifyCustomCaptcha
} from './authService';

export default function RequestAccessForm({ theme = 'light', onBackToSignIn }) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [enrollmentNumber, setEnrollmentNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [chapterCode, setChapterCode] = useState('AWS_SBG');
  const [department, setDepartment] = useState('');
  const [semester, setSemester] = useState('Semester 3');
  const [trackInterest, setTrackInterest] = useState('Web Development');
  const [profileUrl, setProfileUrl] = useState('');
  const [statement, setStatement] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [captchaId, setCaptchaId] = useState('');
  const [captchaImage, setCaptchaImage] = useState('');
  const [captchaAudioUrl, setCaptchaAudioUrl] = useState('');
  const [captchaCode, setCaptchaCode] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState('');
  const [registrationToken, setRegistrationToken] = useState('');
  const [tokenCopied, setTokenCopied] = useState(false);

  const nameRef = useRef(null);
  const emailRef = useRef(null);
  const enrollmentRef = useRef(null);
  const phoneRef = useRef(null);
  const deptRef = useRef(null);
  const statementRef = useRef(null);
  const passwordRef = useRef(null);
  const confirmRef = useRef(null);

  const strength = evaluatePasswordStrength(password);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    const nextErrors = {};

    if (!fullName.trim()) nextErrors.fullName = 'Full name is required.';
    if (!email.trim() || !email.includes('@')) nextErrors.email = 'Enter a valid college email address.';
    if (!enrollmentNumber.trim()) nextErrors.enrollmentNumber = 'Enrollment number is required.';
    if (!phone.trim() || phone.replace(/\D/g, '').length < 10) {
      nextErrors.phone = 'Enter a valid 10-digit WhatsApp / phone number.';
    }
    if (!department.trim()) nextErrors.department = 'Department / Branch is required.';
    if (!statement.trim() || statement.trim().length < 10) {
      nextErrors.statement = 'Share a brief line about your skills or why you want to join.';
    }
    if (strength.score < 3) nextErrors.password = 'Use at least 10 characters with mixed case, numbers, or symbols.';
    if (password !== confirmPassword) nextErrors.confirmPassword = 'Passwords do not match.';
    if (!acceptedTerms) nextErrors.terms = 'You must agree to the chapter code of conduct and terms.';
    if (!captchaCode.trim() || captchaCode.trim().length < 4) {
      nextErrors.captcha = 'Enter the 4-character security code.';
    }
    const turnstileKey = process.env.REACT_APP_TURNSTILE_SITE_KEY || process.env.VITE_TURNSTILE_SITE_KEY;
    if (turnstileKey && !turnstileToken) {
      nextErrors.captcha = 'Complete both the security code and Turnstile verification.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      const focusOrder = [
        ['fullName', nameRef],
        ['email', emailRef],
        ['enrollmentNumber', enrollmentRef],
        ['phone', phoneRef],
        ['department', deptRef],
        ['statement', statementRef],
        ['password', passwordRef],
        ['confirmPassword', confirmRef]
      ];
      const firstInvalid = focusOrder.find(([k]) => nextErrors[k]);
      firstInvalid?.[1]?.current?.focus();
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const captchaRes = await verifyCustomCaptcha({
        captchaId,
        code: captchaCode,
        theme
      });
      if (!captchaRes.ok) {
        if (captchaRes.newChallenge) {
          setCaptchaId(captchaRes.newChallenge.captchaId);
          setCaptchaImage(captchaRes.newChallenge.image);
          setCaptchaAudioUrl(captchaRes.newChallenge.audioUrl || '');
          setCaptchaCode('');
        }
        setFieldErrors({ captcha: captchaRes.error });
        return;
      }

      const res = await requestAccessWithSupabase({
        fullName,
        email,
        enrollmentNumber,
        phone,
        chapterCode,
        department,
        semester,
        trackInterest,
        profileUrl,
        statement,
        password,
        captchaToken: turnstileToken || undefined
      });

      if (!res.ok) {
        setFormError(res.error);
        return;
      }

      setRegistrationToken(res.registrationToken || '');
      setSubmittedEmail(email.trim().toLowerCase());
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submittedEmail) {
    const selectedChapter = CHAPTER_OPTIONS.find((c) => c.code === chapterCode)?.label || chapterCode;
    const handleCopyToken = async () => {
      try {
        await navigator.clipboard.writeText(registrationToken);
        setTokenCopied(true);
        setTimeout(() => setTokenCopied(false), 2000);
      } catch {
        // ignore clipboard error
      }
    };
    return (
      <div className="cq-auth-form" role="status" aria-live="polite">
        <div className="cq-auth-alert is-success">
          <CheckCircle2 size={20} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
          <div>
            <strong>Access request submitted</strong>
            <p style={{ margin: '6px 0 0' }}>
              A separate <strong>Confirmation Email</strong> and verification link have been sent to{' '}
              <strong>{submittedEmail}</strong>, and the Super Admin has been notified for{' '}
              <strong>{selectedChapter}</strong>.
            </p>
          </div>
        </div>
        {registrationToken && (
          <div style={{
            padding: '14px 16px',
            borderRadius: 10,
            border: '2px dashed var(--chapter-accent, #2563eb)',
            background: 'var(--color-surface-alt, #f8fafc)',
            textAlign: 'center'
          }}>
            <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--color-text-muted)', fontWeight: 700 }}>
              Your Registration Token (3-Way Verified)
            </div>
            <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: '0.12em', margin: '6px 0', fontFamily: 'monospace' }}>
              {registrationToken}
            </div>
            <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginBottom: 10 }}>
              Matched across <strong>User</strong> &bull; <strong>Admin Portal</strong> &bull; <strong>Email</strong>. You will receive a separate <strong>Welcome Email</strong> after approval.
            </div>
            <Button type="button" variant="secondary" size="sm" onClick={handleCopyToken}>
              {tokenCopied ? 'Token Copied!' : 'Copy Token'}
            </Button>
          </div>
        )}
        <Button variant="primary" size="lg" onClick={onBackToSignIn} style={{ width: '100%' }}>
          Return to Sign in
        </Button>
      </div>
    );
  }

  return (
    <form className="cq-auth-form" onSubmit={handleSubmit} noValidate>
      <div>
        <h2 style={{ margin: 0, fontSize: 'var(--text-lg)', fontWeight: 700 }}>
          Request chapter access
        </h2>
        <p style={{ margin: '4px 0 0', fontSize: 14, color: 'var(--color-text-muted)' }}>
          All new accounts start as Member and require chapter admin approval.
        </p>
      </div>

      {formError && (
        <div className="cq-auth-alert is-danger" role="alert" aria-live="polite">
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
          <span>{formError}</span>
        </div>
      )}

      <div className="cq-auth-grid-2">
        <div className="cq-auth-field">
          <label htmlFor="req-fullname" className="cq-auth-label">Full name</label>
          <input
            ref={nameRef}
            id="req-fullname"
            name="name"
            type="text"
            autoComplete="name"
            className="cq-auth-input"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            aria-invalid={Boolean(fieldErrors.fullName)}
            aria-describedby={fieldErrors.fullName ? 'req-fullname-err' : undefined}
            required
          />
          {fieldErrors.fullName && <p id="req-fullname-err" className="cq-auth-error">{fieldErrors.fullName}</p>}
        </div>

        <div className="cq-auth-field">
          <label htmlFor="req-enrollment" className="cq-auth-label">Enrollment number</label>
          <input
            ref={enrollmentRef}
            id="req-enrollment"
            name="enrollment"
            type="text"
            className="cq-auth-input"
            value={enrollmentNumber}
            onChange={(e) => setEnrollmentNumber(e.target.value)}
            aria-invalid={Boolean(fieldErrors.enrollmentNumber)}
            aria-describedby={fieldErrors.enrollmentNumber ? 'req-enroll-err' : undefined}
            required
          />
          {fieldErrors.enrollmentNumber && <p id="req-enroll-err" className="cq-auth-error">{fieldErrors.enrollmentNumber}</p>}
        </div>
      </div>

      <div className="cq-auth-grid-2">
        <div className="cq-auth-field">
          <label htmlFor="req-email" className="cq-auth-label">College email</label>
          <input
            ref={emailRef}
            id="req-email"
            name="email"
            type="email"
            autoComplete="email"
            className="cq-auth-input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? 'req-email-err' : undefined}
            required
          />
          {fieldErrors.email && <p id="req-email-err" className="cq-auth-error">{fieldErrors.email}</p>}
        </div>

        <div className="cq-auth-field">
          <label htmlFor="req-phone" className="cq-auth-label">Phone / WhatsApp</label>
          <input
            ref={phoneRef}
            id="req-phone"
            name="tel"
            type="tel"
            autoComplete="tel"
            placeholder="+91 98765 43210"
            className="cq-auth-input"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            aria-invalid={Boolean(fieldErrors.phone)}
            aria-describedby={fieldErrors.phone ? 'req-phone-err' : undefined}
            required
          />
          {fieldErrors.phone && <p id="req-phone-err" className="cq-auth-error">{fieldErrors.phone}</p>}
        </div>
      </div>

      <div className="cq-auth-grid-2">
        <div className="cq-auth-field">
          <label htmlFor="req-chapter" className="cq-auth-label">Chapter</label>
          <select
            id="req-chapter"
            name="chapter"
            className="cq-auth-input"
            value={chapterCode}
            onChange={(e) => setChapterCode(e.target.value)}
          >
            {CHAPTER_OPTIONS.map((c) => (
              <option key={c.code} value={c.code}>{c.label}</option>
            ))}
          </select>
        </div>

        <div className="cq-auth-field">
          <label htmlFor="req-department" className="cq-auth-label">Department / Branch</label>
          <input
            ref={deptRef}
            id="req-department"
            name="department"
            type="text"
            placeholder="e.g. B.Tech CSE"
            className="cq-auth-input"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            aria-invalid={Boolean(fieldErrors.department)}
            aria-describedby={fieldErrors.department ? 'req-dept-err' : undefined}
            required
          />
          {fieldErrors.department && <p id="req-dept-err" className="cq-auth-error">{fieldErrors.department}</p>}
        </div>
      </div>

      <div className="cq-auth-grid-2">
        <div className="cq-auth-field">
          <label htmlFor="req-semester" className="cq-auth-label">Semester / Year</label>
          <select
            id="req-semester"
            name="semester"
            className="cq-auth-input"
            value={semester}
            onChange={(e) => setSemester(e.target.value)}
          >
            {SEMESTER_OPTIONS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>

        <div className="cq-auth-field">
          <label htmlFor="req-track" className="cq-auth-label">Wing / Track interest</label>
          <select
            id="req-track"
            name="track_interest"
            className="cq-auth-input"
            value={trackInterest}
            onChange={(e) => setTrackInterest(e.target.value)}
          >
            {TRACK_OPTIONS.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="cq-auth-field">
        <label htmlFor="req-profile-url" className="cq-auth-label">GitHub / LinkedIn profile URL</label>
        <input
          id="req-profile-url"
          name="profile_url"
          type="url"
          placeholder="https://github.com/username or linkedin.com/in/..."
          className="cq-auth-input"
          value={profileUrl}
          onChange={(e) => setProfileUrl(e.target.value)}
        />
      </div>

      <div className="cq-auth-field">
        <label htmlFor="req-statement" className="cq-auth-label">Skills / Reason to join</label>
        <textarea
          ref={statementRef}
          id="req-statement"
          name="statement"
          rows={2}
          placeholder="Briefly share your key skills, projects, or why you want to join this chapter..."
          className="cq-auth-input"
          style={{ resize: 'vertical', minHeight: 62 }}
          value={statement}
          onChange={(e) => setStatement(e.target.value)}
          aria-invalid={Boolean(fieldErrors.statement)}
          aria-describedby={fieldErrors.statement ? 'req-statement-err' : undefined}
          required
        />
        {fieldErrors.statement && <p id="req-statement-err" className="cq-auth-error">{fieldErrors.statement}</p>}
      </div>

      <div className="cq-auth-field">
        <label htmlFor="req-password" className="cq-auth-label">Password</label>
        <div className="cq-auth-input-wrap">
          <input
            ref={passwordRef}
            id="req-password"
            name="new-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            className="cq-auth-input has-toggle"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby="req-password-strength"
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

        <div id="req-password-strength" className="cq-strength-wrap" aria-live="polite">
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
            <span>Min 10 chars, upper, lower, number, symbol</span>
          </div>
        </div>
        {fieldErrors.password && <p className="cq-auth-error">{fieldErrors.password}</p>}
      </div>

      <div className="cq-auth-field">
        <label htmlFor="req-confirm-password" className="cq-auth-label">Confirm password</label>
        <input
          ref={confirmRef}
          id="req-confirm-password"
          name="confirm-password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          className="cq-auth-input"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          aria-invalid={Boolean(fieldErrors.confirmPassword)}
          aria-describedby={fieldErrors.confirmPassword ? 'req-confirm-err' : undefined}
          required
        />
        {fieldErrors.confirmPassword && <p id="req-confirm-err" className="cq-auth-error">{fieldErrors.confirmPassword}</p>}
      </div>

      <div>
        <label className="cq-auth-checkbox">
          <input
            type="checkbox"
            checked={acceptedTerms}
            onChange={(e) => setAcceptedTerms(e.target.checked)}
          />
          <span>I agree to the ITMBU chapter code of conduct and credential policy.</span>
        </label>
        {fieldErrors.terms && <p className="cq-auth-error" style={{ marginTop: 4 }}>{fieldErrors.terms}</p>}
      </div>

      <CaptchaCard
        theme={theme}
        inputId="req-captcha-input"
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
        error={fieldErrors.captcha}
        disabled={isSubmitting}
      />

      <Button
        type="submit"
        variant="primary"
        size="lg"
        loading={isSubmitting}
        disabled={isSubmitting}
        style={{ width: '100%' }}
      >
        Submit access request
      </Button>
    </form>
  );
}
