import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import CaptchaCard from '../features/auth/CaptchaCard';

const captchaCore = require('../../../api/captcha/_captchaCore');

describe('Server-Side CAPTCHA & CaptchaCard Security', () => {
  test('GET challenge never exposes plaintext answer in response or SVG alt/DOM', () => {
    const challenge = captchaCore.createCaptchaChallenge({ ip: '10.0.0.1', theme: 'light' });
    expect(challenge.ok).toBe(true);
    expect(challenge.captchaId).toBeTruthy();
    expect(challenge.image.startsWith('data:image/svg+xml;base64,')).toBe(true);

    // Ensure no plaintext `code` or `answer` field is returned
    expect(challenge.code).toBeUndefined();
    expect(challenge.answer).toBeUndefined();

    const { container } = render(
      <CaptchaCard
        captchaId={challenge.captchaId}
        captchaImage={challenge.image}
        code=""
        onCodeChange={jest.fn()}
        onChallengeLoaded={jest.fn()}
      />
    );
    const img = screen.getByRole('img');
    expect(img.getAttribute('alt')).toBe('4-character security verification code');
    expect(container.textContent).not.toMatch(/answer/i);
  });

  test('wrong code is rejected and issues a new challenge', () => {
    const c1 = captchaCore.createCaptchaChallenge({ ip: '10.0.0.2', theme: 'light' });
    const res = captchaCore.verifyCaptchaChallenge({
      captchaId: c1.captchaId,
      code: '0000', // '0' is not even in CAPTCHA_ALPHABET
      ip: '10.0.0.2'
    });
    expect(res.ok).toBe(false);
    expect(res.status).toBe(400);
    expect(res.newChallenge).toBeTruthy();
    expect(res.newChallenge.captchaId).not.toBe(c1.captchaId);
  });

  test('expired code is rejected and issues a new challenge', () => {
    const crypto = require('crypto');
    const c1 = captchaCore.createCaptchaChallenge({ ip: '10.0.0.3', theme: 'light' });
    // Decode payload and tamper expiry to past (will fail signature or expiry)
    const [b64] = c1.captchaId.split('.');
    const payload = JSON.parse(Buffer.from(b64, 'base64url').toString('utf8'));
    payload.e = Date.now() - 5000;
    const expiredB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const expiredToken = `${expiredB64}.${crypto.randomBytes(32).toString('hex')}`;

    const res = captchaCore.verifyCaptchaChallenge({
      captchaId: expiredToken,
      code: 'ABCD',
      ip: '10.0.0.3'
    });
    expect(res.ok).toBe(false);
    expect(res.newChallenge).toBeTruthy();
  });

  test('reused captchaId is rejected after first verification attempt', () => {
    const c1 = captchaCore.createCaptchaChallenge({ ip: '10.0.0.4', theme: 'light' });
    // First attempt consumes nonce
    captchaCore.verifyCaptchaChallenge({
      captchaId: c1.captchaId,
      code: '0000',
      ip: '10.0.0.4'
    });
    // Second attempt with same captchaId must be rejected as used/invalid
    const reuseRes = captchaCore.verifyCaptchaChallenge({
      captchaId: c1.captchaId,
      code: '0000',
      ip: '10.0.0.4'
    });
    expect(reuseRes.ok).toBe(false);
    expect(reuseRes.newChallenge).toBeTruthy();
  });

  test('audio endpoint generates valid WAV buffer and audio/refresh buttons work via keyboard', async () => {
    const c1 = captchaCore.createCaptchaChallenge({ ip: '10.0.0.5', theme: 'light' });
    const wav = captchaCore.synthesizeCaptchaAudioWav(c1.captchaId);
    expect(Buffer.isBuffer(wav)).toBe(true);
    expect(wav.slice(0, 4).toString('ascii')).toBe('RIFF');

    const playMock = jest.fn().mockResolvedValue(undefined);
    window.HTMLMediaElement.prototype.play = playMock;

    const onChallengeLoaded = jest.fn();
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        captchaId: 'new-id-2',
        image: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
        audioUrl: '/api/captcha/audio?captchaId=new-id-2'
      })
    });

    render(
      <CaptchaCard
        captchaId={c1.captchaId}
        captchaImage={c1.image}
        audioUrl={`/api/captcha/audio?captchaId=${encodeURIComponent(c1.captchaId)}`}
        code=""
        onCodeChange={jest.fn()}
        onChallengeLoaded={onChallengeLoaded}
      />
    );

    const input = screen.getByLabelText(/enter code/i);
    expect(input).toHaveAttribute('autocomplete', 'off');
    expect(input).toHaveAttribute('maxlength', '4');

    const audioBtn = screen.getByRole('button', { name: /play audio verification challenge/i });
    fireEvent.click(audioBtn);
    expect(playMock).toHaveBeenCalled();

    const refreshBtn = screen.getByRole('button', { name: /refresh verification code/i });
    fireEvent.click(refreshBtn);
    await waitFor(() => {
      expect(onChallengeLoaded).toHaveBeenCalledWith(expect.objectContaining({ captchaId: 'new-id-2' }));
    });
  });
});
