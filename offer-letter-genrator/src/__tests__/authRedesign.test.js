import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

// Mock supabaseClient before importing auth modules
jest.mock('../lib/supabaseClient', () => ({
  supabase: {
    auth: {
      signInWithPassword: jest.fn(),
      signUp: jest.fn(),
      resetPasswordForEmail: jest.fn(),
      updateUser: jest.fn(),
      signOut: jest.fn().mockResolvedValue({}),
      getSession: jest.fn().mockResolvedValue({ data: { session: null } }),
      onAuthStateChange: jest.fn(() => ({ data: { subscription: { unsubscribe: jest.fn() } } })),
      mfa: {
        getAuthenticatorAssuranceLevel: jest.fn(),
        listFactors: jest.fn(),
        enroll: jest.fn(),
        challenge: jest.fn(),
        verify: jest.fn()
      }
    },
    from: jest.fn(),
    rpc: jest.fn()
  }
}));

import { supabase } from '../lib/supabaseClient';
import {
  AuthPortal,
  PublicVerify,
  ResetPassword,
  signInWithSupabase,
  requestAccessWithSupabase,
  verifyPublicCredential
} from '../features/auth';

function mockProfileQuery(profileRow) {
  const chain = {
    select: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    ilike: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    maybeSingle: jest.fn().mockResolvedValue({ data: profileRow, error: null })
  };
  supabase.from.mockReturnValue(chain);
  return chain;
}

describe('Area 9: Auth Redesign Security & Flows', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    supabase.rpc.mockResolvedValue({ data: null, error: null });
    global.fetch = jest.fn((url) => {
      if (String(url).includes('/api/captcha/new')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            captchaId: 'test-cap-id',
            image: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
            audioUrl: '/api/captcha/audio?captchaId=test-cap-id'
          })
        });
      }
      if (String(url).includes('/api/captcha/verify')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({ ok: true, captchaPassedToken: 'passed-tok' })
        });
      }
      return Promise.resolve({ ok: true, json: async () => ({}) });
    });
  });

  test('login success loads role and chapter strictly from profiles, never client form', async () => {
    supabase.auth.signInWithPassword.mockResolvedValue({
      data: { user: { id: 'u-1', email: 'bhavik@itmbu.ac.in' }, session: { access_token: 'tok' } },
      error: null
    });
    mockProfileQuery({
      id: 'u-1',
      email: 'bhavik@itmbu.ac.in',
      full_name: 'Bhavik Patel',
      role: 'member',
      status: 'active',
      chapter_code: 'TECHNO_LAB',
      allowed_chapters: ['TECHNO_LAB']
    });
    supabase.auth.mfa.getAuthenticatorAssuranceLevel.mockResolvedValue({ data: { currentLevel: 'aal1' } });
    supabase.auth.mfa.listFactors.mockResolvedValue({ data: { totp: [] } });

    const res = await signInWithSupabase({ identifier: 'bhavik@itmbu.ac.in', password: 'StrongPassword!1' });
    expect(res.ok).toBe(true);
    expect(res.profile.role).toBe('member');
    expect(res.profile.chapter_code).toBe('TECHNO_LAB');
    expect(res.mfaStep).toBeNull();
  });

  test('login failure returns non-revealing error and triggers lockout after repeated failures', async () => {
    supabase.auth.signInWithPassword.mockResolvedValue({
      data: { user: null, session: null },
      error: { message: 'Invalid login credentials' }
    });

    const id = 'lockout-test@itmbu.ac.in';
    let lastRes;
    for (let i = 0; i < 6; i += 1) {
      lastRes = await signInWithSupabase({ identifier: id, password: 'wrong' });
    }
    expect(lastRes.ok).toBe(false);
    expect(lastRes.error).toMatch(/too many failed sign-in attempts/i);
    expect(lastRes.lockoutSeconds).toBeGreaterThan(0);
  });

  test('pending and suspended accounts show dedicated status screens instead of granting access', async () => {
    supabase.auth.signInWithPassword.mockResolvedValue({
      data: { user: { id: 'u-pend', email: 'pend@itmbu.ac.in' }, session: {} },
      error: null
    });
    mockProfileQuery({
      id: 'u-pend',
      email: 'pend@itmbu.ac.in',
      full_name: 'Pending Student',
      role: 'member',
      status: 'pending',
      chapter_code: 'AWS_SBG'
    });

    const onLogin = jest.fn();
    render(<AuthPortal onLogin={onLogin} />);

    fireEvent.change(screen.getByLabelText(/email or username/i), { target: { value: 'pend@itmbu.ac.in' } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: 'Password!123' } });
    fireEvent.change(screen.getByLabelText(/enter code/i), { target: { value: 'ABCD' } });
    fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }));

    await waitFor(() => {
      expect(screen.getByText(/your access request is pending approval by aws sbg admin/i)).toBeInTheDocument();
    });
    expect(onLogin).not.toHaveBeenCalled();
    expect(supabase.auth.signOut).toHaveBeenCalled();
  });

  test('MFA is required for privileged roles (admin, treasurer)', async () => {
    supabase.auth.signInWithPassword.mockResolvedValue({
      data: { user: { id: 'u-admin', email: 'admin@itmbu.ac.in' }, session: {} },
      error: null
    });
    mockProfileQuery({
      id: 'u-admin',
      email: 'admin@itmbu.ac.in',
      full_name: 'Admin User',
      role: 'admin',
      status: 'active',
      chapter_code: 'AWS_SBG'
    });
    supabase.auth.mfa.getAuthenticatorAssuranceLevel.mockResolvedValue({ data: { currentLevel: 'aal1' } });
    supabase.auth.mfa.listFactors.mockResolvedValue({ data: { totp: [] } });

    const resAdmin = await signInWithSupabase({ identifier: 'admin@itmbu.ac.in', password: 'Password!123' });
    expect(resAdmin.ok).toBe(true);
    expect(resAdmin.mfaStep).toBe('enroll');

    mockProfileQuery({
      id: 'u-treas',
      email: 'treas@itmbu.ac.in',
      full_name: 'Treasurer User',
      role: 'treasurer',
      status: 'active',
      chapter_code: 'AWS_SBG'
    });
    supabase.auth.mfa.listFactors.mockResolvedValue({
      data: { totp: [{ id: 'fac-1', status: 'verified' }] }
    });

    const resTreasurer = await signInWithSupabase({ identifier: 'treas@itmbu.ac.in', password: 'Password!123' });
    expect(resTreasurer.ok).toBe(true);
    expect(resTreasurer.mfaStep).toBe('challenge');
    expect(resTreasurer.factorId).toBe('fac-1');
  });

  test('Request Access does not allow role selection and never sends a privileged role', async () => {
    supabase.auth.signUp.mockResolvedValue({ data: { user: { id: 'new-1' } }, error: null });

    await requestAccessWithSupabase({
      fullName: 'New Student',
      email: 'student@itmbu.ac.in',
      enrollmentNumber: '23001',
      chapterCode: 'GDGOC',
      department: 'CSE',
      password: 'StrongPassword!123'
    });

    const signUpArgs = supabase.auth.signUp.mock.calls[0][0];
    expect(signUpArgs.options.data.role).toBeUndefined();
    expect(signUpArgs.options.data.chapter_code).toBe('GDGOC');
  });

  test('public verify returns NOT FOUND for unknown IDs and never fabricates a match', async () => {
    supabase.rpc.mockResolvedValue({ data: null, error: null });

    const apiRes = await verifyPublicCredential('UNKNOWN-ID-999');
    expect(apiRes.status).toBe('NOT_FOUND');

    render(<PublicVerify initialId="UNKNOWN-ID-999" onBackToAuth={jest.fn()} />);
    await waitFor(() => {
      expect(screen.getByText('NOT FOUND')).toBeInTheDocument();
    });
  });

  test('password reset handles expired/used links with a clear message', () => {
    const onRequestNewLink = jest.fn();
    render(<ResetPassword isLinkExpired onRequestNewLink={onRequestNewLink} onSuccessToSignIn={jest.fn()} />);

    expect(screen.getByText(/password reset link expired or already used/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /request a new reset link/i }));
    expect(onRequestNewLink).toHaveBeenCalled();
  });
});
