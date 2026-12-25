import { readFile } from 'node:fs/promises';

/**
 * List bundled migrations the database has not applied. This follows Drizzle's
 * own rule: a migration is pending when it is newer than the last applied one.
 */
export function pendingMigrations(entries, lastApplied) {
  return entries.filter((entry) => entry.when > lastApplied).map((entry) => entry.tag);
}

/** `query` runs one SQL string and resolves with its rows. Nothing is written. */
export async function findPendingMigrations(query, folder = 'lib/db/migrations') {
  const { entries } = JSON.parse(await readFile(`${folder}/meta/_journal.json`, 'utf8'));
  const [{ exists }] = await query(
    "SELECT to_regclass('drizzle.__drizzle_migrations') IS NOT NULL AS exists",
  );
  if (!exists) return pendingMigrations(entries, 0);
  const [{ last }] = await query(
    'SELECT coalesce(max(created_at), 0) AS last FROM drizzle.__drizzle_migrations',
  );
  return pendingMigrations(entries, Number(last));
}
