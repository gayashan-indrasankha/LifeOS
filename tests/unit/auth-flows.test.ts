import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import type { PgliteDatabase } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import type { EmailMessage } from '@/lib/email/delivery';
import * as schema from '@/lib/db/schema';

/**
 * These run the real auth server and its rules against a real database. Only the
 * mail provider is replaced, by a list that stands in for the inbox.
 */
const state = vi.hoisted(() => {
  Object.assign(process.env, {
    DATABASE_URL: 'postgresql://unused:unused@localhost:5432/unused',
    BETTER_AUTH_SECRET: 'unit-test-secret-that-is-long-enough-1234',
    BETTER_AUTH_URL: 'http://localhost:3000',
  });
  return { inbox: [] as EmailMessage[], headers: new Headers() };
});
// The auth server keeps the database it is given when it loads, so it has to exist by then.
vi.mock('@/lib/db', async () => {
  const { PGlite } = await import('@electric-sql/pglite');
  const { drizzle } = await import('drizzle-orm/pglite');
  const tables = await import('@/lib/db/schema');
  return { db: drizzle({ client: new PGlite(), schema: tables }) };
});
vi.mock('@/lib/email/delivery', () => ({
  emailDelivery: () => 'smtp',
  sendEmail: async (message: EmailMessage) => void state.inbox.push(message),
}));
vi.mock('next/headers', () => ({ headers: async () => state.headers }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

import {
  deleteAccountAction,
  revokeOtherSessionsAction,
  revokeSessionAction,
  updateProfileNameAction,
} from '@/lib/actions/account-actions';
import { auth } from '@/lib/auth/server';
import { getActiveSessions } from '@/lib/dal/sessions';
import { db as appDb } from '@/lib/db';

const PASSWORD = 'correct horse battery';
const db = appDb as unknown as PgliteDatabase<typeof schema> & { $client: PGlite };

/** One browser: it keeps cookies between requests. */
class Browser {
  cookies = new Map<string, string>();
  timezone?: string;

  headers() {
    const cookie = [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; ');
    return new Headers({ cookie, origin: 'http://localhost:3000' });
  }

  async post(path: string, body: unknown = {}) {
    const headers = this.headers();
    headers.set('content-type', 'application/json');
    if (this.timezone) headers.set('x-timezone', this.timezone);
    const response = await auth.handler(
      new Request(`http://localhost:3000/api/auth${path}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      }),
    );
    for (const line of response.headers.getSetCookie()) {
      const pair = line.split(';')[0];
      const name = pair.slice(0, pair.indexOf('='));
      const value = pair.slice(name.length + 1);
      if (!value || /max-age=0/i.test(line)) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
    const text = await response.text();
    return { status: response.status, body: text.startsWith('{') ? JSON.parse(text) : null };
  }

  session() {
    return auth.api.getSession({ headers: this.headers() });
  }

  /** Make server actions run as this browser. */
  use() {
    state.headers = this.headers();
  }
}

async function nextEmail(to: string, subject: RegExp) {
  return vi.waitFor(() => {
    const index = state.inbox.findLastIndex(
      (message) => message.to === to && subject.test(message.subject),
    );
    if (index < 0) throw new Error(`No "${subject.source}" email for ${to}`);
    return state.inbox.splice(index, 1)[0];
  });
}

async function codeFor(to: string, subject: RegExp) {
  return (await nextEmail(to, subject)).text.match(/^\d{6}$/m)![0];
}

const wrongCode = (code: string) => (code === '000000' ? '000001' : '000000');

function signUp(browser: Browser, email: string, password = PASSWORD) {
  return browser.post('/sign-up/email', { name: 'Test Person', email, password });
}

async function register(email: string) {
  const browser = new Browser();
  await signUp(browser, email);
  const otp = await codeFor(email, /verify/i);
  await browser.post('/email-otp/verify-email', { email, otp, password: PASSWORD });
  expect((await browser.post('/sign-in/email', { email, password: PASSWORD })).status).toBe(200);
  return browser;
}

beforeAll(async () => {
  await migrate(db, { migrationsFolder: 'lib/db/migrations' });
}, 60_000);
afterAll(() => db.$client.close());
beforeEach(() => void (state.inbox.length = 0));

describe('email verification', () => {
  it('keeps a new account signed out until the emailed code is entered', async () => {
    const browser = new Browser();
    const email = 'new@example.test';
    const created = await signUp(browser, email);
    expect(created.status).toBe(200);
    expect(created.body.token).toBeNull();
    expect(await browser.session()).toBeNull();

    // Trying to log in anyway sends a newer code, which replaces the first.
    await nextEmail(email, /verify/i);
    const blocked = await browser.post('/sign-in/email', { email, password: PASSWORD });
    expect(blocked).toMatchObject({ status: 403, body: { code: 'EMAIL_NOT_VERIFIED' } });

    const otp = await codeFor(email, /verify/i);
    const verified = await browser.post('/email-otp/verify-email', {
      email,
      otp,
      password: PASSWORD,
    });
    expect(verified.status).toBe(200);
    // The code proves the inbox. Only the password signs in.
    expect(await browser.session()).toBeNull();
    expect((await browser.post('/sign-in/email', { email, password: PASSWORD })).status).toBe(200);
    expect((await browser.session())?.user).toMatchObject({ email, emailVerified: true });
  });

  it('stops accepting a code after five wrong guesses', async () => {
    const browser = new Browser();
    const email = 'guess@example.test';
    await signUp(browser, email);
    const otp = await codeFor(email, /verify/i);
    for (let attempt = 0; attempt < 5; attempt++) {
      const result = await browser.post('/email-otp/verify-email', {
        email,
        otp: wrongCode(otp),
        password: PASSWORD,
      });
      expect(result.status).toBe(400);
    }
    const late = await browser.post('/email-otp/verify-email', { email, otp, password: PASSWORD });
    expect(late.status).toBeGreaterThanOrEqual(400);
  });

  it('never stores a readable code', async () => {
    const email = 'stored@example.test';
    await signUp(new Browser(), email);
    const otp = await codeFor(email, /verify/i);
    const rows = await db.select().from(schema.verifications);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((row) => !row.value.includes(otp))).toBe(true);
  });

  it('does not activate a password that somebody else chose for the address', async () => {
    const email = 'victim@example.test';
    await signUp(new Browser(), email, 'chosen by an attacker');
    await nextEmail(email, /verify/i);

    // The owner of the inbox signs up later with their own password.
    const owner = new Browser();
    await signUp(owner, email);
    const otp = await codeFor(email, /verify/i);
    const result = await owner.post('/email-otp/verify-email', { email, otp, password: PASSWORD });
    expect(result).toMatchObject({ status: 400, body: { code: 'PASSWORD_MISMATCH' } });
    const attacker = await new Browser().post('/sign-in/email', {
      email,
      password: 'chosen by an attacker',
    });
    expect(attacker.body.code).toBe('EMAIL_NOT_VERIFIED');

    // Resetting the password proves the inbox and replaces the attacker's password.
    await owner.post('/email-otp/request-password-reset', { email });
    const reset = await owner.post('/email-otp/reset-password', {
      email,
      otp: await codeFor(email, /reset/i),
      password: PASSWORD,
    });
    expect(reset.status).toBe(200);
    expect((await owner.post('/sign-in/email', { email, password: PASSWORD })).status).toBe(200);
  });

  it('answers a taken address like a new one and tells only its owner', async () => {
    const email = 'taken@example.test';
    await register(email);
    const taken = await signUp(new Browser(), email, 'another password');
    const fresh = await signUp(new Browser(), 'fresh@example.test');
    expect(taken.status).toBe(fresh.status);
    expect(Object.keys(taken.body).sort()).toEqual(Object.keys(fresh.body).sort());
    expect(Object.keys(taken.body.user).sort()).toEqual(Object.keys(fresh.body.user).sort());
    expect(taken.body.user.emailVerified).toBe(fresh.body.user.emailVerified);
    await nextEmail(email, /already have/i);
  });

  it('starts days in the time zone of the browser that signed up', async () => {
    const browser = new Browser();
    browser.timezone = 'America/New_York';
    await signUp(browser, 'timezone@example.test');
    const elsewhere = new Browser();
    elsewhere.timezone = 'Not/AZone';
    expect((await signUp(elsewhere, 'badzone@example.test')).status).toBe(200);
    const settings = await db.select().from(schema.userSettings);
    expect(settings).toContainEqual(expect.objectContaining({ timezone: 'America/New_York' }));
    expect(settings).not.toContainEqual(expect.objectContaining({ timezone: 'Not/AZone' }));
  });

  it('refuses a name the form would refuse', async () => {
    const result = await new Browser().post('/sign-up/email', {
      name: ' ',
      email: 'noname@example.test',
      password: PASSWORD,
    });
    expect(result.status).toBe(400);
  });
});

describe('password reset', () => {
  it('sets a new password, signs out every device and tells the owner', async () => {
    const email = 'reset@example.test';
    const browser = await register(email);
    await browser.post('/email-otp/request-password-reset', { email });
    const reset = await new Browser().post('/email-otp/reset-password', {
      email,
      otp: await codeFor(email, /reset/i),
      password: 'a brand new password',
    });
    expect(reset.status).toBe(200);
    expect(await browser.session()).toBeNull();
    expect((await browser.post('/sign-in/email', { email, password: PASSWORD })).status).toBe(401);
    await nextEmail(email, /password was changed/i);
  });

  it('answers the same for an unknown address and sends nothing', async () => {
    const known = 'known@example.test';
    await register(known);
    state.inbox.length = 0;
    const missing = await new Browser().post('/email-otp/request-password-reset', {
      email: 'nobody@example.test',
    });
    const present = await new Browser().post('/email-otp/request-password-reset', { email: known });
    expect(missing).toEqual(present);
    await nextEmail(known, /reset/i);
    expect(state.inbox).toEqual([]);
  });
});

describe('two-step sign-in', () => {
  it('asks for an emailed code after the password', async () => {
    const email = 'twostep@example.test';
    const browser = await register(email);
    expect(
      (await browser.post('/two-factor/enable', { password: 'wrong', method: 'otp' })).status,
    ).toBe(400);
    expect(
      (await browser.post('/two-factor/enable', { password: PASSWORD, method: 'otp' })).status,
    ).toBe(200);
    expect((await browser.session())?.user.twoFactorEnabled).toBe(true);

    const other = new Browser();
    const first = await other.post('/sign-in/email', { email, password: PASSWORD });
    expect(first.body.twoFactorRedirect).toBe(true);
    expect(await other.session()).toBeNull();

    await other.post('/two-factor/send-otp');
    const code = await codeFor(email, /sign-in code/i);
    expect((await other.post('/two-factor/verify-otp', { code: wrongCode(code) })).status).toBe(
      401,
    );
    expect(await other.session()).toBeNull();
    expect((await other.post('/two-factor/verify-otp', { code })).status).toBe(200);
    expect((await other.session())?.user.email).toBe(email);
  });

  it('cannot be skipped through a password reset', async () => {
    const email = 'twostep-reset@example.test';
    const browser = await register(email);
    await browser.post('/two-factor/enable', { password: PASSWORD, method: 'otp' });
    const other = new Browser();
    await other.post('/email-otp/request-password-reset', { email });
    await other.post('/email-otp/reset-password', {
      email,
      otp: await codeFor(email, /reset/i),
      password: 'a brand new password',
    });
    expect(await other.session()).toBeNull();
    const next = await other.post('/sign-in/email', { email, password: 'a brand new password' });
    expect(next.body.twoFactorRedirect).toBe(true);
    expect(await other.session()).toBeNull();
  });
});

describe('changing the email address', () => {
  it('needs the password and a code from the new inbox, and warns the old one', async () => {
    const email = 'before@example.test';
    const newEmail = 'after@example.test';
    const browser = await register(email);
    const refused = await browser.post('/email-otp/request-email-change', {
      newEmail,
      password: 'wrong',
    });
    expect(refused).toMatchObject({ status: 400, body: { code: 'INVALID_PASSWORD' } });

    const asked = await browser.post('/email-otp/request-email-change', {
      newEmail,
      password: PASSWORD,
    });
    expect(asked.status).toBe(200);
    const otp = await codeFor(newEmail, /confirm/i);
    expect((await browser.post('/email-otp/change-email', { newEmail, otp })).status).toBe(200);
    expect((await browser.session())?.user).toMatchObject({ email: newEmail, emailVerified: true });
    await nextEmail(email, /email was changed/i);
  });
});

describe('limits per account', () => {
  it('stops password guessing even when every guess comes from a new address', async () => {
    const email = 'locked@example.test';
    await register(email);
    const statuses = [];
    for (let attempt = 0; attempt < 11; attempt++) {
      const result = await new Browser().post('/sign-in/email', { email, password: 'wrong' });
      statuses.push(result.status);
    }
    expect(statuses.at(-1)).toBe(429);
    expect(statuses.filter((status) => status === 401).length).toBeGreaterThanOrEqual(8);
  });

  it('caps how many codes one inbox can be sent', async () => {
    const email = 'flood@example.test';
    await signUp(new Browser(), email);
    let status = 200;
    for (let attempt = 0; attempt < 7; attempt++) {
      ({ status } = await new Browser().post('/email-otp/send-verification-otp', {
        email,
        type: 'email-verification',
      }));
    }
    expect(status).toBe(429);
  });
});

describe('closed routes', () => {
  it.each([
    '/sign-in/email-otp',
    '/forget-password/email-otp',
    '/email-otp/check-verification-otp',
    '/change-email',
    '/update-user',
  ])('%s is not reachable', async (path) => {
    expect((await new Browser().post(path, {})).status).toBe(404);
  });
});

describe('account actions', () => {
  it('renames the account and refuses an empty name', async () => {
    const browser = await register('rename@example.test');
    browser.use();
    expect(await updateProfileNameAction('  New Name ')).toHaveProperty('success');
    expect((await browser.session())?.user.name).toBe('New Name');
    expect(await updateProfileNameAction(' ')).toHaveProperty('error');
  });

  it('signs out one device or all others, never those of another account', async () => {
    const email = 'devices@example.test';
    const [laptop, phone] = [await register(email), new Browser()];
    await phone.post('/sign-in/email', { email, password: PASSWORD });
    const stranger = await register('stranger@example.test');
    const strangerSession = (await stranger.session())!.session.id;

    laptop.use();
    await revokeSessionAction(strangerSession);
    expect(await stranger.session()).not.toBeNull();

    await revokeSessionAction((await phone.session())!.session.id);
    expect(await phone.session()).toBeNull();
    expect(await laptop.session()).not.toBeNull();

    await phone.post('/sign-in/email', { email, password: PASSWORD });
    await revokeOtherSessionsAction();
    expect(await phone.session()).toBeNull();
    const { user } = (await laptop.session())!;
    const devices = await getActiveSessions(user.id);
    expect(devices).toHaveLength(1);
    expect(devices[0]).not.toHaveProperty('token');
  });

  it('deletes the account with linked plans, and nothing of anyone else', async () => {
    const browser = await register('leaving@example.test');
    const staying = await register('staying@example.test');
    const userId = (await browser.session())!.user.id;
    const stayingId = (await staying.session())!.user.id;
    for (const [owner, title] of [
      [userId, 'Leaving'],
      [stayingId, 'Staying'],
    ]) {
      const [goal] = await db
        .insert(schema.goals)
        .values({ userId: owner, title, area: 'career' })
        .returning();
      const [project] = await db
        .insert(schema.projects)
        .values({ userId: owner, goalId: goal.id, name: title })
        .returning();
      await db
        .insert(schema.tasks)
        .values({ userId: owner, goalId: goal.id, projectId: project.id, title });
    }

    browser.use();
    expect(await deleteAccountAction('wrong')).toEqual({
      error: 'That is not your current password.',
    });
    expect(await browser.session()).not.toBeNull();

    expect(await deleteAccountAction(PASSWORD)).toHaveProperty('success');
    expect(await browser.session()).toBeNull();
    const tasks = await db.select({ title: schema.tasks.title }).from(schema.tasks);
    expect(tasks).toEqual([{ title: 'Staying' }]);
    expect(await staying.session()).not.toBeNull();
  });
});
