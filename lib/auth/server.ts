import { createHmac } from 'node:crypto';
import { after } from 'next/server';
import { betterAuth, type BetterAuthOptions, type BetterAuthPlugin } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { emailOTP, twoFactor } from 'better-auth/plugins';
import { initializeUserSettings } from '@/lib/dal/user-settings';
import { db } from '@/lib/db';
import * as schema from '@/lib/db/schema';
import { emailDelivery, sendEmail, type EmailMessage } from '@/lib/email/delivery';
import {
  CODE_LIFETIME_MINUTES,
  codeEmail,
  emailChangedEmail,
  existingAccountEmail,
  passwordChangedEmail,
  type CodePurpose,
} from '@/lib/email/templates';
import { parseServerEnv, previewOrigins } from '@/lib/env';
import { logError } from '@/lib/log';
import { consumeRateLimit, emailLimitKey, type RateLimit } from '@/lib/rate-limit';
import { ProfileNameSchema } from '@/lib/validations/auth';

const env = parseServerEnv(process.env);

/**
 * The desktop and Android builds run this same server against a database on the
 * device. They have no mail provider and no remote attacker to verify against,
 * so everything that depends on email is on only when email can be sent.
 */
export const emailEnabled = emailDelivery(process.env) !== 'none';

const MINUTE = 60;
const CODE_ATTEMPTS = 5;

const OTP_PURPOSE = {
  'email-verification': 'verify-email',
  'forget-password': 'reset-password',
  'change-email': 'change-email',
} as const satisfies Record<string, CodePurpose>;

/** A six-digit code is easy to reverse from a plain hash, so mix in the server secret. */
async function hashCode(code: string) {
  return createHmac('sha256', env.BETTER_AUTH_SECRET).update(code).digest('hex');
}

/** Send after the response, so its timing cannot reveal whether an account exists. */
function runAfterResponse(task: Promise<unknown>) {
  try {
    after(task);
  } catch {
    // Outside a request (scripts, tests) there is no response to wait for.
    void task;
  }
}

function deliver(message: EmailMessage) {
  return sendEmail(message).catch((error) => logError('email.delivery_failed', error));
}

async function enforceLimit(key: string, limit: RateLimit) {
  const { allowed, retryAfter } = await consumeRateLimit(key, limit);
  if (allowed) return;
  throw new APIError(
    'TOO_MANY_REQUESTS',
    { code: 'TOO_MANY_REQUESTS', message: 'Too many attempts. Please wait and try again.' },
    { 'X-Retry-After': String(retryAfter) },
  );
}

function bodyText(body: unknown, field: string) {
  const value = (body as Record<string, unknown> | undefined)?.[field];
  return typeof value === 'string' ? value : '';
}

type HookContext = Parameters<Parameters<typeof createAuthMiddleware>[0]>[0];

async function signedInUser(ctx: HookContext) {
  const { name } = ctx.context.authCookies.sessionToken;
  const token = await ctx.getSignedCookie(name, ctx.context.secret);
  const found = token ? await ctx.context.internalAdapter.findSession(token) : null;
  if (!found) throw new APIError('UNAUTHORIZED');
  return found.user;
}

async function passwordMatches(ctx: HookContext, userId: string | undefined) {
  const password = bodyText(ctx.body, 'password');
  const accounts = userId ? await ctx.context.internalAdapter.findAccounts(userId) : [];
  const hash = accounts.find((item) => item.providerId === 'credential')?.password;
  if (hash) return ctx.context.password.verify({ hash, password });
  // Do the same work for an unknown account, so timing does not give it away.
  await ctx.context.password.hash(password);
  return false;
}

/**
 * Rules Better Auth does not have. Its own limiter counts per IP address; these
 * count per account, so spreading guesses over many addresses does not help.
 */
const beforeRequest = createAuthMiddleware(async (ctx) => {
  const email = bodyText(ctx.body, 'email').toLowerCase();

  switch (ctx.path) {
    case '/sign-in/email':
      await enforceLimit(emailLimitKey('sign-in', email), { max: 10, windowSeconds: 15 * MINUTE });
      return;

    case '/email-otp/send-verification-otp':
    case '/email-otp/request-password-reset':
      // Every new code resets its attempt counter, so the number of codes is capped too.
      await enforceLimit(emailLimitKey('send-code', email), { max: 6, windowSeconds: 60 * MINUTE });
      return;

    case '/email-otp/verify-email': {
      await enforceLimit(emailLimitKey('verify', email), { max: 20, windowSeconds: 60 * MINUTE });
      // Someone else may have registered this address first with a password of
      // their own. Confirming the inbox alone would activate their password, so
      // the code only counts together with the password of the account.
      const found = await ctx.context.internalAdapter.findUserByEmail(email);
      if (!(await passwordMatches(ctx, found?.user.id))) {
        throw new APIError('BAD_REQUEST', {
          code: 'PASSWORD_MISMATCH',
          message: 'This email is registered with a different password.',
        });
      }
      return;
    }

    case '/email-otp/request-email-change': {
      // An open session is not enough to move an account to another inbox.
      const user = await signedInUser(ctx);
      await enforceLimit(`change-email:${user.id}`, { max: 6, windowSeconds: 60 * MINUTE });
      if (!(await passwordMatches(ctx, user.id))) {
        throw new APIError('BAD_REQUEST', {
          code: 'INVALID_PASSWORD',
          message: 'That is not your current password.',
        });
      }
      return;
    }

    case '/two-factor/enable': {
      // Sign-in codes go to this inbox, so an unconfirmed one could lock its owner out.
      const user = await signedInUser(ctx);
      if (!user.emailVerified) {
        throw new APIError('FORBIDDEN', {
          code: 'EMAIL_NOT_VERIFIED',
          message: 'Verify your email first.',
        });
      }
      return;
    }

    case '/two-factor/verify-otp': {
      const { name } = ctx.context.createAuthCookie('two_factor');
      const challenge = await ctx.getSignedCookie(name, ctx.context.secret);
      if (challenge) {
        await enforceLimit(`two-factor:${challenge}`, { max: 10, windowSeconds: 15 * MINUTE });
      }
    }
  }
});

/** Tell the owner about changes a thief would make first. */
const afterRequest = createAuthMiddleware(async (ctx) => {
  if (!emailEnabled || ctx.context.returned instanceof APIError) return;
  const user = ctx.context.session?.user;
  if (!user) return;
  if (ctx.path === '/change-password') {
    runAfterResponse(deliver(passwordChangedEmail(user.email)));
  } else if (ctx.path === '/email-otp/change-email') {
    runAfterResponse(deliver(emailChangedEmail(user.email)));
  }
});

/** Keeps each plugin's own type, which is what adds its fields to the session type. */
function pluginList<T extends BetterAuthPlugin[]>(...plugins: T) {
  return plugins;
}

const emailPlugins = pluginList(
  emailOTP({
    overrideDefaultEmailVerification: true,
    disableSignUp: true,
    otpLength: 6,
    expiresIn: CODE_LIFETIME_MINUTES * MINUTE,
    allowedAttempts: CODE_ATTEMPTS,
    storeOTP: { hash: hashCode },
    changeEmail: { enabled: true },
    async sendVerificationOTP({ email, otp, type }) {
      if (type !== 'sign-in') await deliver(codeEmail(email, OTP_PURPOSE[type], otp));
    },
  }),
  twoFactor({
    issuer: 'LifeOS',
    totpOptions: { disable: true },
    otpOptions: {
      period: CODE_LIFETIME_MINUTES,
      allowedAttempts: CODE_ATTEMPTS,
      storeOTP: { hash: hashCode },
      async sendOTP({ user, otp }) {
        await deliver(codeEmail(user.email, 'sign-in', otp));
      },
    },
  }),
);

export const auth = betterAuth({
  appName: 'LifeOS',
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema: {
      user: schema.users,
      session: schema.sessions,
      account: schema.accounts,
      verification: schema.verifications,
      twoFactor: schema.twoFactors,
      rateLimit: schema.rateLimits,
    },
  }),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: emailEnabled,
    revokeSessionsOnPasswordReset: true,
    async onPasswordReset({ user }) {
      await deliver(passwordChangedEmail(user.email));
    },
    // The form gives the same answer for a new and a taken address. Only the
    // owner of the inbox learns which one it was.
    async onExistingUserSignUp({ user }) {
      if (user.emailVerified) await deliver(existingAccountEmail(user.email));
      else {
        await auth.api.sendVerificationOTP({
          body: { email: user.email, type: 'email-verification' },
        });
      }
    },
  },
  // Verification never signs anyone in by itself: that would turn an emailed
  // code into a login that skips both the password and the second step.
  emailVerification: { sendOnSignUp: emailEnabled, sendOnSignIn: emailEnabled },
  plugins: emailEnabled ? emailPlugins : ([] as unknown as typeof emailPlugins),
  disabledPaths: [
    // Alternative routes that would skip the password, the second step or the
    // checks in `beforeRequest`.
    '/sign-in/email-otp',
    '/forget-password/email-otp',
    '/email-otp/check-verification-otp',
    '/change-email',
    '/update-user',
  ],
  rateLimit: {
    // The default counts in memory, which serverless instances do not share.
    storage: 'database',
    customRules: {
      '/email-otp/reset-password': { window: MINUTE, max: 5 },
      '/email-otp/verify-email': { window: MINUTE, max: 10 },
      '/two-factor/verify-otp': { window: MINUTE, max: 10 },
      '/get-session': false,
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },
  databaseHooks: {
    user: {
      create: {
        // The form checks this too, but the endpoint is public.
        async before(user) {
          const name = ProfileNameSchema.safeParse(user.name);
          if (!name.success) {
            throw new APIError('BAD_REQUEST', { message: name.error.issues[0].message });
          }
          return { data: { ...user, name: name.data, image: null } };
        },
        async after(user, ctx) {
          const timezone = ctx?.headers?.get('x-timezone');
          if (!timezone) return;
          // The account works without this, with the default time zone.
          await initializeUserSettings(user.id, timezone).catch((error) =>
            logError('account.settings_failed', error),
          );
        },
      },
    },
  },
  hooks: { before: beforeRequest, after: afterRequest },
  advanced: { backgroundTasks: { handler: runAfterResponse } },
  trustedOrigins: [
    ...new Set([new URL(env.BETTER_AUTH_URL).origin, ...previewOrigins(process.env)]),
  ],
} satisfies BetterAuthOptions);

export type Session = typeof auth.$Infer.Session;
export type User = typeof auth.$Infer.Session.user;
