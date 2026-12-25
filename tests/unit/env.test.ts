import { describe, expect, it } from 'vitest';
import { parseServerEnv, previewOrigins } from '@/lib/env';

const validEnv = {
  DATABASE_URL: 'postgresql://lifeos:lifeos@localhost:5433/lifeos',
  BETTER_AUTH_SECRET: 'a-long-development-secret-with-32-chars',
  BETTER_AUTH_URL: 'http://localhost:3000',
};

describe('server environment validation', () => {
  it('accepts the documented local development variables', () => {
    expect(parseServerEnv(validEnv).DATABASE_URL).toBe(validEnv.DATABASE_URL);
  });

  it('reports variable names without leaking values', () => {
    expect(() => parseServerEnv({ ...validEnv, DATABASE_URL: 'invalid-secret-value' })).toThrow(
      'Invalid server environment variables: DATABASE_URL',
    );
  });

  it('uses the Vercel preview URL when no auth origin is configured', () => {
    const { BETTER_AUTH_URL: _unset, ...rest } = validEnv;
    void _unset;
    const preview = {
      ...rest,
      VERCEL_ENV: 'preview',
      VERCEL_URL: 'lifeos-abc123.vercel.app',
      VERCEL_BRANCH_URL: 'lifeos-git-fix-branch.vercel.app',
    };
    expect(parseServerEnv(preview).BETTER_AUTH_URL).toBe(
      'https://lifeos-git-fix-branch.vercel.app',
    );
    expect(previewOrigins(preview)).toEqual([
      'https://lifeos-git-fix-branch.vercel.app',
      'https://lifeos-abc123.vercel.app',
    ]);
    expect(
      parseServerEnv({ ...preview, BETTER_AUTH_URL: 'https://review.example.com' }).BETTER_AUTH_URL,
    ).toBe('https://review.example.com');
  });

  it('never infers the auth origin outside previews', () => {
    const { BETTER_AUTH_URL: _unset, ...rest } = validEnv;
    void _unset;
    for (const VERCEL_ENV of ['production', undefined])
      expect(() =>
        parseServerEnv({ ...rest, VERCEL_ENV, VERCEL_URL: 'lifeos-abc123.vercel.app' }),
      ).toThrow('Invalid server environment variables: BETTER_AUTH_URL');
    expect(previewOrigins({ VERCEL_ENV: 'production', VERCEL_URL: 'x.vercel.app' })).toEqual([]);
  });

  describe('on Vercel production', () => {
    const production = {
      ...validEnv,
      VERCEL_ENV: 'production',
      DATABASE_URL: 'postgresql://user:pass@ep-example-pooler.neon.tech/db?sslmode=require',
      BETTER_AUTH_URL: 'https://lifeos.example.com',
      NEXT_PUBLIC_APP_URL: 'https://lifeos.example.com',
      SMTP_URL: 'smtps://user:pass@smtp.example.com:465',
      EMAIL_FROM: 'LifeOS <no-reply@example.com>',
    };

    it('accepts a complete configuration, with or without certificate verification', () => {
      expect(parseServerEnv(production).BETTER_AUTH_URL).toBe('https://lifeos.example.com');
      const verified = production.DATABASE_URL.replace('=require', '=verify-full');
      expect(parseServerEnv({ ...production, DATABASE_URL: verified }).DATABASE_URL).toBe(verified);
    });

    it.each([
      ['DATABASE_URL', validEnv.DATABASE_URL],
      ['DATABASE_URL', production.DATABASE_URL.replace('=require', '=prefer')],
      ['BETTER_AUTH_URL', 'http://lifeos.example.com'],
      ['NEXT_PUBLIC_APP_URL', 'https://other.example.com'],
      ['BETTER_AUTH_SECRET', 'replace-with-a-random-secret-of-32-characters'],
      ['SMTP_URL', undefined],
    ])('refuses to start when %s is %s', (name, value) => {
      expect(() => parseServerEnv({ ...production, [name]: value })).toThrow(
        `Invalid production environment variables: ${name}`,
      );
    });
  });

  it('needs a sender address with an email provider, and treats blanks as unset', () => {
    expect(() =>
      parseServerEnv({ ...validEnv, SMTP_URL: 'smtp://localhost:1025', EMAIL_FROM: '' }),
    ).toThrow('Invalid server environment variables: EMAIL_FROM');
    expect(() => parseServerEnv({ ...validEnv, SMTP_URL: 'https://mail.example.com' })).toThrow(
      'SMTP_URL',
    );
    expect(parseServerEnv({ ...validEnv, SMTP_URL: '', EMAIL_FROM: '' }).SMTP_URL).toBeUndefined();
  });
});
