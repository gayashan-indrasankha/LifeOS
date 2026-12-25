import { describe, expect, it } from 'vitest';
import { describeDevice } from '@/lib/auth/device';
import { authErrorMessage } from '@/lib/auth/errors';

describe('sign-in error messages', () => {
  it('explains known problems and never repeats raw server text', () => {
    expect(authErrorMessage({ code: 'OTP_EXPIRED' }, 'x')).toContain('expired');
    expect(authErrorMessage({ status: 429, message: 'raw' }, 'x')).toContain('Too many attempts');
    expect(authErrorMessage({ code: 'UNKNOWN', message: 'relation "user"' }, 'Try again.')).toBe(
      'Try again.',
    );
    expect(authErrorMessage(null, 'Try again.')).toBe('Try again.');
  });
});

describe('device names', () => {
  it.each([
    [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36',
      'Chrome on Windows',
    ],
    [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36 Edg/150.0.0.0',
      'Edge on Windows',
    ],
    [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
      'Safari on iOS',
    ],
    ['Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0', 'Firefox on Linux'],
    ['Mozilla/5.0 (Linux; Android 15) Chrome/150.0 Mobile LifeOSAndroid/1.0', 'LifeOS for Android'],
    ['curl/8.0', 'Unknown device'],
    [null, 'Unknown device'],
  ])('%s', (userAgent, name) => {
    expect(describeDevice(userAgent)).toBe(name);
  });
});
