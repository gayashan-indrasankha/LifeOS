import { sql } from 'drizzle-orm';
import { db } from '@/lib/db';
// Imported, so the bundler includes it in every kind of build.
import journal from '@/lib/db/migrations/meta/_journal.json';
import { databaseErrorCode } from '@/lib/utils/db-errors';

export type Health = { status: 'ok'; migrations: 'current' | 'behind' } | { status: 'unavailable' };

const CACHE_MS = 5_000;
const TIMEOUT_MS = 3_000;
const latestMigration = Math.max(...journal.entries.map((entry) => entry.when));

let cached: { result: Promise<Health>; expires: number } | undefined;

async function probe(): Promise<Health> {
  try {
    // Drizzle stores each applied migration with the journal's timestamp.
    const result = await db.execute(
      sql`SELECT max(created_at)::text AS latest FROM drizzle.__drizzle_migrations`,
    );
    // postgres.js returns the rows themselves; PGlite wraps them.
    const rows = ('rows' in result ? result.rows : result) as { latest: string | null }[];
    const applied = Number(rows[0]?.latest ?? 0);
    return { status: 'ok', migrations: applied < latestMigration ? 'behind' : 'current' };
  } catch (error) {
    // The database answered, but it has never been migrated.
    if (['42P01', '3F000'].includes(databaseErrorCode(error) ?? ''))
      return { status: 'ok', migrations: 'behind' };
    throw error;
  }
}

/** Check the database at most once every few seconds, however often it is asked. */
export function checkHealth(now = Date.now()): Promise<Health> {
  if (cached && cached.expires > now) return cached.result;
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<Health>((resolve) => {
    timer = setTimeout(() => resolve({ status: 'unavailable' }), TIMEOUT_MS);
  });
  const result = Promise.race([probe().catch((): Health => ({ status: 'unavailable' })), timeout]);
  cached = { result, expires: now + CACHE_MS };
  return result.finally(() => clearTimeout(timer));
}
