import { createHash } from 'node:crypto';
import { and, eq, inArray, ne } from 'drizzle-orm';
import type { Executor } from '@/lib/dal/ownership';
import { habits, userSettings } from '@/lib/db/schema';
import { databaseErrorCode } from '@/lib/utils/db-errors';
import { backupTables, type ParsedBackup } from './format';

// Every backup table has `userId`, and nearly all have `id`. Drizzle cannot
// express "any of these tables", so habits stands in for the shared columns.
type AnyTable = typeof habits;
type AnyRow = typeof habits.$inferInsert;
type Rows = Record<string, unknown>[];

const BATCH = 250;
const WITHOUT_ID = new Set(['userSettings', 'taskCompletions', 'taskChecklistCompletions']);

function* batches(rows: Rows) {
  for (let start = 0; start < rows.length; start += BATCH) yield rows.slice(start, start + BATCH);
}

/** Constraint and data errors mean the file is wrong; anything else is a server problem. */
export const isBackupConflict = (error: unknown) =>
  error instanceof BackupConflictError || /^2[23]/.test(databaseErrorCode(error) ?? '');

export class BackupConflictError extends Error {}

/**
 * Record ids are unique across the whole server. When a backup's records still
 * belong to another account here, give every record a new id. The new id depends
 * only on the old one and the account, so importing the file twice adds nothing.
 */
async function withOwnIds(tx: Executor, userId: string, backup: ParsedBackup) {
  let taken = false;
  for (const [name, table] of backupTables) {
    if (taken || WITHOUT_ID.has(name)) continue;
    const anyTable = table as AnyTable;
    for (const group of batches(backup.rows[name])) {
      const ids = group.map((row) => row.id as string);
      const [foreign] = await tx
        .select({ id: anyTable.id })
        .from(anyTable)
        .where(and(inArray(anyTable.id, ids), ne(anyTable.userId, userId)))
        .limit(1);
      if (foreign) taken = true;
      if (taken) break;
    }
  }
  if (!taken) return backup.rows;

  const newIds = new Map<unknown, string>();
  for (const [name] of backupTables)
    if (!WITHOUT_ID.has(name))
      for (const row of backup.rows[name])
        newIds.set(row.id, accountScopedId(userId, row.id as string));
  // Ids are globally unique, so any field holding a known id is a reference to it.
  return Object.fromEntries(
    Object.entries(backup.rows).map(([name, rows]) => [
      name,
      rows.map((row) =>
        Object.fromEntries(
          Object.entries(row).map(([key, value]) => [key, newIds.get(value) ?? value]),
        ),
      ),
    ]),
  );
}

function accountScopedId(userId: string, id: string) {
  const hex = createHash('sha256').update(`${userId}:${id}`).digest('hex');
  // The fixed digits mark a valid version 8 (custom) UUID.
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

/** Replace everything the user has with the backup. Run inside a transaction. */
export async function replaceWithBackup(tx: Executor, userId: string, backup: ParsedBackup) {
  for (const [, table] of [...backupTables].reverse())
    await tx.delete(table as AnyTable).where(eq((table as AnyTable).userId, userId));
  const rows = await withOwnIds(tx, userId, backup);
  for (const [name, table] of backupTables)
    for (const group of batches(rows[name]))
      await tx
        .insert(table as AnyTable)
        .values(group.map((row) => ({ ...row, userId })) as AnyRow[]);
}

/** Add only the records that are missing. Run inside a transaction. */
export async function mergeBackup(tx: Executor, userId: string, backup: ParsedBackup) {
  const rows = await withOwnIds(tx, userId, backup);
  let added = 0;
  let alreadyPresent = 0;
  let settingsKept = false;

  for (const [name, table] of backupTables) {
    const anyTable = table as AnyTable;
    for (const group of batches(rows[name])) {
      const values = group.map((row) => ({ ...row, userId })) as AnyRow[];
      if (WITHOUT_ID.has(name)) {
        // Current settings win, and a completion for a day is the same fact twice.
        const inserted = await tx
          .insert(anyTable)
          .values(values)
          .onConflictDoNothing()
          .returning({ userId: anyTable.userId });
        added += inserted.length;
        alreadyPresent += group.length - inserted.length;
        if ((table as unknown) === userSettings) settingsKept = inserted.length < group.length;
        continue;
      }
      const found = await tx
        .select()
        .from(anyTable)
        .where(
          and(
            eq(anyTable.userId, userId),
            inArray(
              anyTable.id,
              group.map((row) => row.id as string),
            ),
          ),
        );
      const existing = new Map<unknown, Record<string, unknown>>(found.map((row) => [row.id, row]));
      const missing = values.filter((row) => !existing.has(row.id));
      for (const row of group) {
        const current = existing.get(row.id);
        if (current && !Object.entries(row).every(([key, value]) => sameValue(current[key], value)))
          throw new BackupConflictError(`Conflicting ${name} record`);
      }
      if (missing.length) await tx.insert(anyTable).values(missing);
      added += missing.length;
      alreadyPresent += group.length - missing.length;
    }
  }
  return { added, alreadyPresent, settingsKept };
}

function sameValue(first: unknown, second: unknown) {
  const comparable = (value: unknown) => (value instanceof Date ? value.getTime() : value);
  return comparable(first) === comparable(second);
}
