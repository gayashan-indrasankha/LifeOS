import { isBackupConflict, mergeBackup } from '@/lib/backup/restore';
import { importRoute } from '@/lib/backup/route';
import { db } from '@/lib/db';
import { logError } from '@/lib/log';

export async function POST(request: Request) {
  return importRoute(request, async (userId, backup) => {
    try {
      return Response.json(await db.transaction((tx) => mergeBackup(tx, userId, backup)));
    } catch (error) {
      if (!isBackupConflict(error)) throw error;
      logError('backup.merge_rejected', error);
      return Response.json(
        {
          error:
            'This backup conflicts with data already in the account. Nothing was changed. Export your current data before resolving the differences.',
        },
        { status: 409 },
      );
    }
  });
}
