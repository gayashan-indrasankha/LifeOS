import { eq } from 'drizzle-orm';
import { backupTables } from '@/lib/backup/format';
import { backupRoute } from '@/lib/backup/route';
import { db } from '@/lib/db';
import type { habits } from '@/lib/db/schema';

export async function GET() {
  return backupRoute('export', async (userId) => {
    // One snapshot: a change made during the export must not leave a record
    // without its parent, because that file could not be restored.
    const sections = await db.transaction(
      (tx) =>
        Promise.all(
          backupTables.map(async ([name, table]) => {
            const owned = table as typeof habits;
            const rows = await tx.select().from(owned).where(eq(owned.userId, userId));
            return [name, rows.map((row) => ({ ...row, userId: undefined }))] as const;
          }),
        ),
      { isolationLevel: 'repeatable read', accessMode: 'read only' },
    );
    const exportedAt = new Date().toISOString();
    const data = { schemaVersion: 2, exportedAt, ...Object.fromEntries(sections) };
    // Streaming avoids the host's size limit for a buffered response.
    const bytes = new TextEncoder().encode(JSON.stringify(data, null, 2));
    let offset = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (offset >= bytes.length) {
          controller.close();
          return;
        }
        controller.enqueue(bytes.subarray(offset, offset + 64 * 1024));
        offset += 64 * 1024;
      },
    });
    return new Response(body, {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="lifeos-backup-${exportedAt.slice(0, 10)}.json"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  });
}
