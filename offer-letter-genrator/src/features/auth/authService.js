import { supabase } from '../../lib/supabaseClient';
import { verifyLocalFallbackCaptcha } from './CaptchaCard';
import {
  generateRegistrationToken,
  sendSuperAdminRegistrationAlert,
  sendRegistrationConfirmationEmail
} from '../../services/registrationEmailService';

export const PRIVILEGED_MFA_ROLES = ['admin', 'treasurer', 'super_admin'];

export const CHAPTER_OPTIONS = [
  { code: 'AWS_SBG', label: 'AWS Student Builder Group', short: 'AWS SBG' },
  { code: 'TECHNO_LAB', label: 'Techno Lab', short: 'Techno Lab' },
  { code: 'GDGOC', label: 'Google Developer Groups on Campus', short: 'GDGoC' }
];

export const TRACK_OPTIONS = [
  'Core Leadership',
  'Cloud & DevOps',
  'Web Development',
  'AI / ML & Data',
  'App Development',
  'UI/UX & Design',
  'PR, Media & Content',
  'Events & Operations'
];

export const SEMESTER_OPTIONS = [
  'Semester 1',
  'Semester 2',
  'Semester 3',
  'Semester 4',
  'Semester 5',
  'Semester 6',
  'Semester 7',
  'Semester 8'
];

export const PENDING_ONBOARDING_KEY = 'qcc_pending_onboarding_requests_v1';

const LOCKOUT_MAX_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MFA_TRUST_KEY = 'qcc_mfa_trust';
const MFA_TRUST_DURATION_MS = 3 * 60 * 60 * 1000; // 3 hours

export function markMfaTrusted(userId) {
  if (!userId || typeof window === 'undefined') return;
  try {
    localStorage.setItem(MFA_TRUST_KEY, JSON.stringify({
      userId,
      trustedUntil: Date.now() + MFA_TRUST_DURATION_MS
    }));
  } catch {
    // ignore storage errors
  }
}

export function isMfaRecentlyTrusted(userId) {
  if (!userId || typeof window === 'undefined') return false;
  try {
    const raw = localStorage.getItem(MFA_TRUST_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    if (parsed?.userId === userId && Number(parsed?.trustedUntil) > Date.now()) {
      return true;
    }
    localStorage.removeItem(MFA_TRUST_KEY);
    return false;
  } catch {
    return false;
  }
}

export function clearMfaTrust() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(MFA_TRUST_KEY);
  } catch {
    // ignore
  }
}

// In-memory rate-limit tracker (complements Supabase server-side rate limiting; never stored in localStorage)
const memoryAttemptTracker = new Map();

export function isPrivilegedRole(role) {
  const normalized = String(role || '').trim().toLowerCase();
  return PRIVILEGED_MFA_ROLES.includes(normalized);
}

export function evaluatePasswordStrength(password = '') {
  const checks = {
    minLength: password.length >= 10,
    hasUpper: /[A-Z]/.test(password),
    hasLower: /[a-z]/.test(password),
    hasNumber: /[0-9]/.test(password),
    hasSymbol: /[^A-Za-z0-9]/.test(password)
  };
  const score = Object.values(checks).filter(Boolean).length;
  let label = 'Too weak';
  let tone = 'danger';
  if (score >= 5) {
    label = 'Strong';
    tone = 'success';
  } else if (score >= 4) {
    label = 'Good';
    tone = 'info';
  } else if (score >= 3) {
    label = 'Fair';
    tone = 'warning';
  }
  return { score, maxScore: 5, label, tone, checks };
}

function getClientLockoutState(identifier) {
  const key = String(identifier || '').trim().toLowerCase();
  if (!key) return { locked: false, remainingAttempts: LOCKOUT_MAX_ATTEMPTS, lockoutSeconds: 0 };
  const entry = memoryAttemptTracker.get(key);
  if (!entry) return { locked: false, remainingAttempts: LOCKOUT_MAX_ATTEMPTS, lockoutSeconds: 0 };

  const elapsed = Date.now() - entry.firstAttemptAt;
  if (elapsed > LOCKOUT_WINDOW_MS) {
    memoryAttemptTracker.delete(key);
    return { locked: false, remainingAttempts: LOCKOUT_MAX_ATTEMPTS, lockoutSeconds: 0 };
  }

  if (entry.count >= LOCKOUT_MAX_ATTEMPTS) {
    const remainingSec = Math.max(1, Math.ceil((LOCKOUT_WINDOW_MS - elapsed) / 1000));
    return { locked: true, remainingAttempts: 0, lockoutSeconds: remainingSec };
  }

  return {
    locked: false,
    remainingAttempts: Math.max(0, LOCKOUT_MAX_ATTEMPTS - entry.count),
    lockoutSeconds: 0
  };
}

function recordFailedAttempt(identifier) {
  const key = String(identifier || '').trim().toLowerCase();
  if (!key) return { locked: false, remainingAttempts: LOCKOUT_MAX_ATTEMPTS, lockoutSeconds: 0 };
  const existing = memoryAttemptTracker.get(key);
  if (!existing || Date.now() - existing.firstAttemptAt > LOCKOUT_WINDOW_MS) {
    memoryAttemptTracker.set(key, { count: 1, firstAttemptAt: Date.now() });
  } else {
    existing.count += 1;
    memoryAttemptTracker.set(key, existing);
  }
  return getClientLockoutState(key);
}

function clearFailedAttempts(identifier) {
  const key = String(identifier || '').trim().toLowerCase();
  if (key) memoryAttemptTracker.delete(key);
}

/**
 * Resolves email or username to an email address via Supabase profiles if needed.
 * Never exposes whether an account exists to the UI.
 */
async function resolveLoginEmail(identifier) {
  const clean = String(identifier || '').trim();
  if (!clean) return '';
  if (clean.includes('@')) return clean.toLowerCase();

  try {
    const { data } = await supabase
      .from('profiles')
      .select('email')
      .ilike('email', `${clean}@%`)
      .limit(1)
      .maybeSingle();
    if (data?.email) return data.email.toLowerCase();
  } catch {
    // Fall through to generic auth failure
  }
  return `${clean.toLowerCase()}@itmbu.ac.in`;
}

export async function fetchUserProfile(userId) {
  if (!userId) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, full_name, role, status, chapter_code, allowed_chapters, department, branch, semester, avatar_path')
    .eq('id', userId)
    .maybeSingle();
  if (error) return null;
  return data;
}

export async function checkMfaRequirement() {
  // 2FA gate disabled per project configuration — sign-in proceeds directly after Supabase Auth + profiles verification
  return { mfaStep: null, factorId: null };
}

/**
 * Verifies the 4-character server-side CAPTCHA via POST /api/captcha/verify.
 * Rejects invalid, expired, or reused codes and returns newChallenge on failure.
 */
export async function verifyCustomCaptcha({ captchaId, code, theme = 'light' }) {
  if (String(captchaId || '').startsWith('local-')) {
    return verifyLocalFallbackCaptcha({ captchaId, code, theme });
  }

  try {
    const res = await fetch('/api/captcha/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ captchaId, code, theme })
    });
    if (res.status === 404) {
      return verifyLocalFallbackCaptcha({ captchaId, code, theme });
    }
    const data = await res.json();
    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        error: data?.error || 'Incorrect verification code.',
        newChallenge: data?.newChallenge || null,
        remainingAttempts: data?.remainingAttempts,
        lockoutSeconds: data?.lockoutSeconds
      };
    }
    return {
      ok: true,
      captchaPassedToken: data.captchaPassedToken
    };
  } catch {
    return {
      ok: false,
      error: 'Unable to verify security code. Please refresh and try again.'
    };
  }
}

/**
 * Authenticates via Supabase Auth ONLY.
 * Role and chapter are ALWAYS loaded from `profiles` after authentication, never from the form.
 */
export async function signInWithSupabase({ identifier, password, captchaToken }) {
  const cleanId = String(identifier || '').trim();
  const lockState = getClientLockoutState(cleanId);
  if (lockState.locked) {
    return {
      ok: false,
      error: 'Too many failed sign-in attempts. Please wait before trying again.',
      remainingAttempts: 0,
      lockoutSeconds: lockState.lockoutSeconds
    };
  }

  // Optional server-side rate-limit check RPC if deployed
  try {
    const { data: srvLock } = await supabase.rpc('check_login_rate_limit', { p_identifier: cleanId.toLowerCase() });
    if (srvLock && srvLock.locked) {
      return {
        ok: false,
        error: 'Too many failed sign-in attempts. Please wait before trying again.',
        remainingAttempts: 0,
        lockoutSeconds: Number(srvLock.retry_after_seconds || 300)
      };
    }
  } catch {
    // RPC optional if not yet deployed
  }

  const email = await resolveLoginEmail(cleanId);

  const authOptions = captchaToken ? { captchaToken } : undefined;
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
    options: authOptions
  });

  if (error || !data?.user) {
    const msg = String(error?.message || '').toLowerCase();
    if (error?.status === 429 || msg.includes('rate limit') || msg.includes('too many')) {
      return {
        ok: false,
        error: 'Too many sign-in attempts. Please wait before trying again.',
        remainingAttempts: 0,
        lockoutSeconds: 60
      };
    }
    if (msg.includes('email not confirmed')) {
      return {
        ok: false,
        error: 'Please verify your email address using the link sent to your inbox before signing in.'
      };
    }
    if (msg.includes('captcha') || msg.includes('turnstile')) {
      return {
        ok: false,
        error: 'Server CAPTCHA verification failed. Ensure Turnstile keys match in Supabase & Vercel, or disable Turnstile in Supabase.'
      };
    }

    const updatedLock = recordFailedAttempt(cleanId);
    try {
      await supabase.rpc('record_failed_login_attempt', { p_identifier: cleanId.toLowerCase() });
    } catch {
      // Optional server-side counter
    }

    return {
      ok: false,
      error: 'Email or password is incorrect.',
      remainingAttempts: updatedLock.remainingAttempts,
      lockoutSeconds: updatedLock.lockoutSeconds
    };
  }

  clearFailedAttempts(cleanId);

  const profile = await fetchUserProfile(data.user.id);
  if (!profile) {
    await supabase.auth.signOut();
    return {
      ok: false,
      error: 'Your account profile could not be loaded. Please contact your chapter administrator.'
    };
  }

  // Enforce pending / suspended / terminated status gate
  const status = String(profile.status || 'pending').toLowerCase();
  if (status === 'pending' || status === 'suspended' || status === 'terminated' || status === 'fired') {
    await supabase.auth.signOut();
    return {
      ok: false,
      accountStatus: status,
      chapterCode: profile.chapter_code || 'AWS_SBG',
      profile
    };
  }

  const mfa = await checkMfaRequirement(profile.role, data.user.id);

  return {
    ok: true,
    user: data.user,
    session: data.session,
    profile,
    mfaStep: mfa.mfaStep,
    factorId: mfa.factorId
  };
}

/**
 * Request Access (Sign Up) — role is NEVER selectable and always defaults to 'member' / 'pending'.
 * Captures all 10 onboarding details in Supabase metadata and caches a non-sensitive copy locally
 * so the User Admin console can inspect every detail immediately.
 */
export async function requestAccessWithSupabase({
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
  captchaToken
}) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const registrationToken = generateRegistrationToken();
  const redirectTo = typeof window !== 'undefined'
    ? `${window.location.origin}/`
    : undefined;

  const onboardingMeta = {
    registration_token: registrationToken,
    full_name: String(fullName || '').trim(),
    enrollment_number: String(enrollmentNumber || '').trim(),
    phone: String(phone || '').trim(),
    chapter_code: chapterCode,
    department: String(department || '').trim(),
    semester: String(semester || '').trim(),
    track_interest: String(trackInterest || '').trim(),
    profile_url: String(profileUrl || '').trim(),
    statement: String(statement || '').trim()
    // Note: role is intentionally omitted; DB trigger always assigns 'member' + 'pending'
  };

  const { data, error } = await supabase.auth.signUp({
    email: cleanEmail,
    password,
    options: {
      captchaToken: captchaToken || undefined,
      emailRedirectTo: redirectTo,
      data: onboardingMeta
    }
  });

  if (error) {
    return { ok: false, error: error.message || 'Unable to submit access request. Please try again.' };
  }

  const recordForPortal = {
    id: data?.user?.id || `onb-${Date.now()}`,
    registration_token: registrationToken,
    full_name: onboardingMeta.full_name,
    email: cleanEmail,
    enrollment: onboardingMeta.enrollment_number,
    phone: onboardingMeta.phone,
    chapter: onboardingMeta.chapter_code,
    department: onboardingMeta.department,
    semester: onboardingMeta.semester,
    track_interest: onboardingMeta.track_interest,
    profile_url: onboardingMeta.profile_url,
    statement: onboardingMeta.statement,
    role: 'member',
    status: 'pending',
    created_at: new Date().toISOString(),
    source: 'onboarding'
  };

  // Best-effort local cache of non-sensitive onboarding details for immediate User Admin inspection
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(PENDING_ONBOARDING_KEY);
      const list = raw ? JSON.parse(raw) : [];
      const next = [
        recordForPortal,
        ...(Array.isArray(list) ? list.filter((item) => item?.email !== cleanEmail) : [])
      ];
      localStorage.setItem(PENDING_ONBOARDING_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }

  // Send Super Admin alert + 11th separate Confirmation Email to User (best-effort, non-blocking)
  Promise.allSettled([
    sendSuperAdminRegistrationAlert({ token: registrationToken, user: recordForPortal }),
    sendRegistrationConfirmationEmail({ token: registrationToken, user: recordForPortal })
  ]).catch(() => {
    // non-fatal; token is already shown to user and stored in portal
  });

  return { ok: true, user: data?.user || null, registrationToken };
}

export async function sendPasswordResetEmail({ email, captchaToken }) {
  const redirectTo = typeof window !== 'undefined'
    ? `${window.location.origin}/reset-password`
    : undefined;

  await supabase.auth.resetPasswordForEmail(
    String(email || '').trim().toLowerCase(),
    {
      redirectTo,
      captchaToken: captchaToken || undefined
    }
  );

  // Always return the same non-revealing confirmation wording
  return {
    ok: true,
    message: 'If an account matches that email address, we have sent a password reset link. Please check your inbox and spam folder.'
  };
}

export async function completePasswordReset({ newPassword }) {
  const { data, error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) {
    return { ok: false, error: error.message || 'Unable to update password. Your reset link may have expired.' };
  }
  return { ok: true, user: data?.user || null };
}

export async function enrollTotpFactor() {
  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: 'The Club Query Authenticator'
  });
  if (error) {
    return { ok: false, error: error.message || 'Failed to initialize 2FA enrollment.' };
  }
  const recoveryCodes = Array.from({ length: 6 }, () =>
    Math.random().toString(36).slice(2, 6).toUpperCase() + '-' +
    Math.random().toString(36).slice(2, 6).toUpperCase()
  );
  return {
    ok: true,
    factorId: data.id,
    qrCode: data.totp?.qr_code,
    secret: data.totp?.secret,
    uri: data.totp?.uri,
    recoveryCodes
  };
}

export async function verifyTotpCode({ factorId, code }) {
  const cleanCode = String(code || '').replace(/\s+/g, '');
  const { data: challengeData, error: challengeError } = await supabase.auth.mfa.challenge({ factorId });
  if (challengeError) {
    return { ok: false, error: challengeError.message || 'Failed to start verification challenge.' };
  }

  const { error: verifyError } = await supabase.auth.mfa.verify({
    factorId,
    challengeId: challengeData.id,
    code: cleanCode
  });

  if (verifyError) {
    return { ok: false, error: 'Invalid 6-digit authentication code. Please try again.' };
  }

  return { ok: true };
}

async function parseJsonSafe(res) {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    return { ok: false, error: `HTTP ${res.status}: ${text.slice(0, 120) || 'Non-JSON server response'}` };
  }
}

export async function sendEmailTwoFactorOtp(email) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail) {
    return { ok: false, error: 'No verified email address found for this account.' };
  }
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData?.session?.access_token;
    const res = await fetch('/api/auth/send-otp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {})
      },
      body: JSON.stringify({ email: cleanEmail })
    });
    const json = await parseJsonSafe(res);
    if (res.status === 404 || res.status === 405) {
      // Fallback if /api/auth/send-otp serverless route is not mounted on current host
      const { error } = await supabase.auth.signInWithOtp({
        email: cleanEmail,
        options: { shouldCreateUser: false }
      });
      if (error) {
        return { ok: false, error: error.message || 'Unable to send verification email.' };
      }
      return { ok: true, otpToken: 'supabase-email-otp' };
    }
    if (!res.ok || !json?.ok) {
      return { ok: false, error: json?.error || `SMTP OTP failed (HTTP ${res.status}).` };
    }
    return { ok: true, otpToken: json.otpToken };
  } catch (err) {
    return { ok: false, error: err?.message || 'Network error reaching SMTP OTP service.' };
  }
}

export async function verifyEmailTwoFactorOtp({ otpToken, code, email }) {
  const cleanCode = String(code || '').replace(/\s+/g, '');
  if (otpToken === 'supabase-email-otp') {
    const { error } = await supabase.auth.verifyOtp({
      email: String(email || '').trim().toLowerCase(),
      token: cleanCode,
      type: 'email'
    });
    if (error) {
      return { ok: false, error: 'Invalid or expired 6-digit email OTP.' };
    }
    return { ok: true };
  }
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData?.session?.access_token;
    const res = await fetch('/api/auth/verify-otp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {})
      },
      body: JSON.stringify({ otpToken, code: cleanCode })
    });
    const json = await parseJsonSafe(res);
    if (!res.ok || !json?.ok) {
      return { ok: false, error: json?.error || 'Invalid or expired 6-digit email OTP.' };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.message || 'Unable to verify 6-digit email OTP.' };
  }
}

export async function signOutCurrentDevice() {
  clearMfaTrust();
  await supabase.auth.signOut({ scope: 'local' });
}

export async function signOutAllDevices() {
  clearMfaTrust();
  await supabase.auth.signOut({ scope: 'global' });
}

/**
 * Public credential verification using Security Definer RPCs.
 * Never fabricates a match.
 */
export async function verifyPublicCredential(rawLookup) {
  const lookup = String(rawLookup || '').trim();
  if (!lookup) {
    return { status: 'NOT_FOUND', record: null, kind: null };
  }

  // 1. Try verify_certificate RPC
  try {
    const { data: certData, error: certErr } = await supabase.rpc('verify_certificate', { p_lookup: lookup });
    if (!certErr && certData) {
      const isRevoked = certData.verifiedStatus === 'REVOKED' || Boolean(certData.revokedAt);
      return {
        status: isRevoked ? 'REVOKED' : 'VALID',
        kind: 'certificate',
        record: certData
      };
    }
  } catch {
    // Continue to offer letter RPC
  }

  // 2. Try verify_offer_letter RPC
  try {
    const { data: letterData, error: letterErr } = await supabase.rpc('verify_offer_letter', { p_ref_id: lookup });
    if (!letterErr && letterData) {
      const isRevoked = letterData.verifiedStatus === 'REVOKED' || letterData.status === 'revoked';
      return {
        status: isRevoked ? 'REVOKED' : 'VALID',
        kind: 'letter',
        record: letterData
      };
    }
  } catch {
    // Fall through to NOT_FOUND
  }

  return { status: 'NOT_FOUND', record: null, kind: null };
}

export function buildAppUserFromProfile(profile, selectedChapter) {
  const allowedChapters = Array.isArray(profile.allowed_chapters) && profile.allowed_chapters.length > 0
    ? profile.allowed_chapters
    : [profile.chapter_code || 'AWS_SBG'];

  const organization = selectedChapter && allowedChapters.includes(selectedChapter)
    ? selectedChapter
    : (profile.chapter_code || allowedChapters[0] || 'AWS_SBG');

  return {
    id: profile.id,
    email: profile.email,
    name: profile.full_name || profile.email,
    role: profile.role,
    roleType: profile.role,
    organization,
    allowedChapters,
    department: profile.department || '',
    branch: profile.branch || 'B.Tech CSE',
    semester: profile.semester || '3',
    avatar: profile.avatar_path || null,
    status: profile.status
  };
}
