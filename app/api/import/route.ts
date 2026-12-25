import { isBackupConflict, replaceWithBackup } from '@/lib/backup/restore';
import { importRoute } from '@/lib/backup/route';
import { db } from '@/lib/db';
import { logError } from '@/lib/log';

export async function POST(request: Request) {
  return importRoute(request, async (userId, backup) => {
    try {
      // A failed insert rolls back the entire replacement, including all deletions.
      await db.transaction((tx) => replaceWithBackup(tx, userId, backup));
    } catch (error) {
      if (!isBackupConflict(error)) throw error;
      logError('backup.replace_rejected', error);
      return Response.json(
        {
          error:
            'The backup could not be restored because some of its records do not fit together. Your existing data was kept.',
        },
        { status: 400 },
      );
    }
    return Response.json({
      importedRecords: backup.totalRecords,
      exportedAt: backup.exportedAt,
    });
  });
}
