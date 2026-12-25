import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { proxy } from '@/proxy';

describe('fast authentication redirect', () => {
  it('preserves the requested protected route and query when no cookie exists', () => {
    const response = proxy(new NextRequest('https://lifeos.test/week?date=2026-10-16'));
    const target = new URL(response.headers.get('location')!);
    expect(target.pathname).toBe('/login');
    expect(target.searchParams.get('next')).toBe('/week?date=2026-10-16');
  });

  it.each(['better-auth.session_token', '__Secure-better-auth.session_token'])(
    'defers %s validation to the authenticated page and action',
    (cookie) => {
      const response = proxy(
        new NextRequest('https://lifeos.test/today', {
          headers: { cookie: `${cookie}=untrusted-token` },
        }),
      );
      expect(response.headers.get('location')).toBeNull();
      expect(response.headers.get('x-middleware-next')).toBe('1');
      expect(response.headers.get('x-middleware-request-x-lifeos-return-to')).toBe('/today');
    },
  );

  it.each(['/login', '/register', '/dashboard-public'])('allows %s through', (path) => {
    const response = proxy(new NextRequest(`https://lifeos.test${path}`));
    expect(response.headers.get('location')).toBeNull();
  });
});

describe('content security policy', () => {
  afterEach(() => vi.unstubAllEnvs());

  const policyFor = (path = '/login') => {
    const response = proxy(new NextRequest(`https://lifeos.test${path}`));
    return { response, policy: response.headers.get('content-security-policy') ?? '' };
  };

  it('allows only scripts with a nonce that changes on every response', () => {
    const [first, second] = [policyFor(), policyFor()];
    const nonce = first.policy.match(/'nonce-([^']+)'/)?.[1];
    expect(nonce).toBeTruthy();
    expect(second.policy).not.toContain(nonce);
    expect(first.policy).not.toMatch(/script-src[^;]*'unsafe-(inline|eval)'/);
    expect(first.policy).toContain("frame-ancestors 'none'");
    // Next.js reads the policy, and the theme script the nonce, from the request.
    expect(first.response.headers.get('x-middleware-request-x-nonce')).toBe(nonce);
    expect(first.response.headers.get('x-middleware-request-content-security-policy')).toBe(
      first.policy,
    );
  });

  it('demands HTTPS on the hosted site but not in the offline apps', () => {
    vi.stubEnv('BETTER_AUTH_URL', 'https://lifeos.test');
    const hosted = policyFor();
    expect(hosted.policy).toContain('upgrade-insecure-requests');
    expect(hosted.response.headers.get('strict-transport-security')).toContain('max-age=');

    vi.stubEnv('BETTER_AUTH_URL', 'http://127.0.0.1:43123');
    const offline = policyFor();
    expect(offline.policy).not.toContain('upgrade-insecure-requests');
    expect(offline.response.headers.get('strict-transport-security')).toBeNull();
  });
});
