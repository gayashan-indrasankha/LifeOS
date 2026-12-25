import { getCurrentUser } from '@/lib/auth/session';
import { logError } from '@/lib/log';
import { consumeRateLimit } from '@/lib/rate-limit';
import { isSameOrigin } from '@/lib/utils/same-origin';
import type { ParsedBackup } from './format';
import { BackupRequestError, readBackupRequest } from './request';

const HOURLY_LIMIT = { max: 20, windowSeconds: 60 * 60 };

/** Sign-in, hourly limit and error responses shared by export and import. */
export async function backupRoute(
  operation: 'export' | 'import',
  handler: (userId: string) => Promise<Response>,
): Promise<Response> {
  try {
    const user = await getCurrentUser();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const limit = await consumeRateLimit(`backup-${operation}:${user.id}`, HOURLY_LIMIT);
    if (!limit.allowed)
      return Response.json(
        { error: 'Too many backup requests. Try again later.' },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfter) } },
      );
    return await handler(user.id);
  } catch (error) {
    if (error instanceof BackupRequestError)
      return Response.json({ error: error.message }, { status: error.status });
    logError(`backup.${operation}_failed`, error);
    return Response.json(
      { error: 'The server could not finish this request. Try again shortly.' },
      { status: 503 },
    );
  }
}

/** The same, for a request that uploads a backup file. */
export async function importRoute(
  request: Request,
  handler: (userId: string, backup: ParsedBackup) => Promise<Response>,
): Promise<Response> {
  if (!isSameOrigin(request))
    return Response.json({ error: 'Import must come from this app.' }, { status: 403 });
  return backupRoute('import', async (userId) => handler(userId, await readBackupRequest(request)));
}
