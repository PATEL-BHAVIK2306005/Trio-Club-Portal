import React, { useState } from 'react';
import { Clock, ShieldAlert, CheckCircle2, LogIn, UserPlus } from 'lucide-react';
import { Tabs, Button, Badge } from '../../components/ui';
import { ROLE_LABELS } from '../../utils/rbac';
import AuthLayout from './AuthLayout';
import SignInForm from './SignInForm';
import RequestAccessForm from './RequestAccessForm';
import ForgotPassword from './ForgotPassword';
import ResetPassword from './ResetPassword';
import MfaEnroll from './MfaEnroll';
import MfaChallenge from './MfaChallenge';
import PublicVerify from './PublicVerify';
import {
  CHAPTER_OPTIONS,
  buildAppUserFromProfile,
  checkMfaRequirement,
  markMfaTrusted,
  signOutCurrentDevice
} from './authService';

export default function AuthPortal({
  theme = 'light',
  onToggleTheme,
  onLogin,
  onOpenVerify,
  initialView = 'signin', // 'signin' | 'request_access' | 'forgot' | 'reset' | 'reset_expired'
  initialVerifyMode = false,
  initialVerifyId = ''
}) {
  const [view, setView] = useState(initialView);
  const [showVerify, setShowVerify] = useState(initialVerifyMode);
  const [accountStatusInfo, setAccountStatusInfo] = useState(null);
  const [pendingAuth, setPendingAuth] = useState(null); // { profile, factorId, mfaStep }
  const [welcomeBanner, setWelcomeBanner] = useState(null); // { name, roleLabel, chapterLabel, profile, allowedChapters }

  if (showVerify) {
    return (
      <PublicVerify
        initialId={initialVerifyId}
        theme={theme}
        onToggleTheme={onToggleTheme}
        onBackToAuth={() => {
          setShowVerify(false);
          if (typeof window !== 'undefined' && window.location.pathname === '/verify') {
            window.history.replaceState(null, '', '/');
          }
        }}
      />
    );
  }

  const finalizeSignIn = (profile, chosenChapter) => {
    const appUser = buildAppUserFromProfile(profile, chosenChapter);
    const roleLabel = ROLE_LABELS[profile.role] || profile.role;
    const chapterLabel = CHAPTER_OPTIONS.find((c) => c.code === appUser.organization)?.label || appUser.organization;
    const allowed = appUser.allowedChapters || [appUser.organization];

    setWelcomeBanner({
      name: appUser.name,
      roleLabel,
      chapterLabel,
      profile,
      allowedChapters: allowed,
      needsChapterPick: allowed.length > 1
    });

    if (allowed.length <= 1) {
      setTimeout(() => {
        onLogin?.(appUser);
      }, 900);
    }
  };

  const handleSignInSuccess = ({ profile, mfaStep, factorId }) => {
    if (mfaStep === 'enroll' || mfaStep === 'challenge') {
      setPendingAuth({ profile, mfaStep, factorId });
      setView(mfaStep === 'enroll' ? 'mfa_enroll' : 'mfa_challenge');
      return;
    }
    finalizeSignIn(profile);
  };

  const handleMfaComplete = async () => {
    if (!pendingAuth?.profile) return;
    markMfaTrusted(pendingAuth.profile.id);
    const check = await checkMfaRequirement(pendingAuth.profile.role, pendingAuth.profile.id);
    if (!check.mfaStep) {
      const profile = pendingAuth.profile;
      setPendingAuth(null);
      finalizeSignIn(profile);
    }
  };

  const handleSignOutMfa = async () => {
    await signOutCurrentDevice();
    setPendingAuth(null);
    setView('signin');
  };

  const handleOpenVerifyPage = () => {
    if (onOpenVerify) {
      onOpenVerify();
    } else {
      setShowVerify(true);
      if (typeof window !== 'undefined') {
        window.history.pushState(null, '', '/verify');
      }
    }
  };

  return (
    <AuthLayout
      theme={theme}
      onToggleTheme={onToggleTheme}
      onOpenVerify={handleOpenVerifyPage}
    >
      {/* Welcome Transition / Post-Login Chapter Picker */}
      {welcomeBanner ? (
        <div className="cq-auth-form" role="status" aria-live="polite">
          <div className="cq-auth-alert is-success">
            <CheckCircle2 size={22} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
            <div>
              <div style={{ fontSize: 16, fontWeight: 700 }}>
                Welcome back, {welcomeBanner.name}
              </div>
              <div style={{ fontSize: 14, marginTop: 4 }}>
                {welcomeBanner.roleLabel} · {welcomeBanner.chapterLabel}
              </div>
            </div>
          </div>

          {welcomeBanner.needsChapterPick ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <p style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>
                Select a chapter to open:
              </p>
              {welcomeBanner.allowedChapters.map((code) => {
                const info = CHAPTER_OPTIONS.find((c) => c.code === code) || { code, label: code };
                return (
                  <Button
                    key={code}
                    variant="secondary"
                    size="lg"
                    onClick={() => onLogin?.(buildAppUserFromProfile(welcomeBanner.profile, code))}
                    style={{ justifyContent: 'space-between', width: '100%' }}
                  >
                    <span>{info.label}</span>
                    <Badge tone="chapter">{info.short || code}</Badge>
                  </Button>
                );
              })}
            </div>
          ) : (
            <p style={{ margin: 0, fontSize: 14, color: 'var(--color-text-muted)' }}>
              Loading your workspace...
            </p>
          )}
        </div>
      ) : accountStatusInfo ? (
        /* Pending / Suspended / Terminated Status Screen */
        <div className="cq-auth-form" role="status" aria-live="polite">
          <div className={`cq-auth-alert ${accountStatusInfo.status === 'pending' ? 'is-warning' : 'is-danger'}`}>
            {accountStatusInfo.status === 'pending' ? (
              <Clock size={22} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
            ) : (
              <ShieldAlert size={22} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
            )}
            <div>
              <strong style={{ fontSize: 15 }}>
                {accountStatusInfo.status === 'pending'
                  ? 'Access request pending approval'
                  : `Account ${accountStatusInfo.status}`}
              </strong>
              <p style={{ margin: '6px 0 0' }}>
                {accountStatusInfo.status === 'pending'
                  ? `Your access request is pending approval by ${
                      CHAPTER_OPTIONS.find((c) => c.code === accountStatusInfo.chapterCode)?.short || accountStatusInfo.chapterCode
                    } admin.`
                  : 'Your account is currently not active. Please contact your chapter administrator for assistance.'}
              </p>
            </div>
          </div>

          <Button
            variant="primary"
            size="lg"
            onClick={() => {
              setAccountStatusInfo(null);
              setView('signin');
            }}
            style={{ width: '100%' }}
          >
            Back to Sign in
          </Button>
        </div>
      ) : view === 'mfa_enroll' ? (
        <MfaEnroll
          required
          onComplete={handleMfaComplete}
          onCancel={handleSignOutMfa}
        />
      ) : view === 'mfa_challenge' ? (
        <MfaChallenge
          factorId={pendingAuth?.factorId}
          email={pendingAuth?.profile?.email || ''}
          onVerified={handleMfaComplete}
          onSignOut={handleSignOutMfa}
        />
      ) : view === 'forgot' ? (
        <ForgotPassword
          theme={theme}
          onBackToSignIn={() => setView('signin')}
        />
      ) : view === 'reset' || view === 'reset_expired' ? (
        <ResetPassword
          isLinkExpired={view === 'reset_expired'}
          onSuccessToSignIn={() => {
            if (typeof window !== 'undefined' && window.location.pathname === '/reset-password') {
              window.history.replaceState(null, '', '/');
            }
            setView('signin');
          }}
          onRequestNewLink={() => setView('forgot')}
        />
      ) : (
        <>
          <Tabs
            activeId={view === 'request_access' ? 'request_access' : 'signin'}
            onChange={(tabId) => setView(tabId)}
            items={[
              { id: 'signin', label: 'Sign in', icon: LogIn },
              { id: 'request_access', label: 'Request access', icon: UserPlus }
            ]}
          />

          {view === 'request_access' ? (
            <RequestAccessForm
              theme={theme}
              onBackToSignIn={() => setView('signin')}
            />
          ) : (
            <SignInForm
              theme={theme}
              onSuccess={handleSignInSuccess}
              onAccountStatus={setAccountStatusInfo}
              onForgotPassword={() => setView('forgot')}
            />
          )}
        </>
      )}
    </AuthLayout>
  );
}
