'use server';

import { and, eq, ne } from 'drizzle-orm';
import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth/server';
import { getCurrentSession } from '@/lib/auth/session';
import { backupTables } from '@/lib/backup/format';
import { db } from '@/lib/db';
import { habits, sessions, users } from '@/lib/db/schema';
import { logError } from '@/lib/log';
import { consumeRateLimit } from '@/lib/rate-limit';
import { ProfileNameSchema } from '@/lib/validations/auth';

export type AccountActionState = { error?: string; success?: string };

const SIGNED_OUT = { error: 'Your session has ended. Log in again.' };
const FAILED = { error: 'Something went wrong. Try again.' };

export async function updateProfileNameAction(name: string): Promise<AccountActionState> {
  const current = await getCurrentSession();
  if (!current) return SIGNED_OUT;
  const parsed = ProfileNameSchema.safeParse(name);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  try {
    await db
      .update(users)
      .set({ name: parsed.data, updatedAt: new Date() })
      .where(eq(users.id, current.user.id));
  } catch (error) {
    logError('account.rename_failed', error);
    return FAILED;
  }
  revalidatePath('/', 'layout');
  return { success: 'Name saved.' };
}

export async function revokeSessionAction(sessionId: string): Promise<AccountActionState> {
  const current = await getCurrentSession();
  if (!current) return SIGNED_OUT;
  if (typeof sessionId !== 'string' || sessionId === current.session.id) return FAILED;
  try {
    await db
      .delete(sessions)
      .where(and(eq(sessions.id, sessionId), eq(sessions.userId, current.user.id)));
  } catch (error) {
    logError('account.revoke_session_failed', error);
    return FAILED;
  }
  revalidatePath('/settings');
  return { success: 'Device signed out.' };
}

export async function revokeOtherSessionsAction(): Promise<AccountActionState> {
  const current = await getCurrentSession();
  if (!current) return SIGNED_OUT;
  try {
    await db
      .delete(sessions)
      .where(and(eq(sessions.userId, current.user.id), ne(sessions.id, current.session.id)));
  } catch (error) {
    logError('account.revoke_sessions_failed', error);
    return FAILED;
  }
  revalidatePath('/settings');
  return { success: 'All other devices signed out.' };
}

/**
 * Delete the account and everything in it, or nothing at all.
 *
 * Better Auth's own endpoint removes the login first and the user after, with no
 * transaction. Links between plans block the second step, which would leave an
 * account that has data but can never be opened again.
 */
export async function deleteAccountAction(password: string): Promise<AccountActionState> {
  const current = await getCurrentSession();
  if (!current) return SIGNED_OUT;
  const userId = current.user.id;
  try {
    const limit = await consumeRateLimit(`delete-account:${userId}`, {
      max: 5,
      windowSeconds: 900,
    });
    if (!limit.allowed) return { error: 'Too many attempts. Wait a few minutes and try again.' };

    const verified = await auth.api
      .verifyPassword({ body: { password: String(password) }, headers: await headers() })
      .then((result) => result.status)
      .catch(() => false);
    if (!verified) return { error: 'That is not your current password.' };

    await db.transaction(async (tx) => {
      // Children first: the same order a backup restore clears an account in.
      for (const [, table] of [...backupTables].reverse()) {
        await tx.delete(table as typeof habits).where(eq((table as typeof habits).userId, userId));
      }
      await tx.delete(users).where(eq(users.id, userId));
    });
  } catch (error) {
    logError('account.delete_failed', error);
    return { error: 'Your account could not be deleted. Nothing was changed. Try again.' };
  }
  return { success: 'Your account was deleted.' };
}
