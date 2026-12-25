import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import * as schema from '@/lib/db/schema';

export type TestDatabase = Awaited<ReturnType<typeof createTestDatabase>>;

/**
 * An in-memory PostgreSQL with every migration applied. Like the desktop app's
 * database it has one connection, so a query that bypasses an open transaction
 * waits forever here too.
 */
export async function createTestDatabase(users: string[] = ['owner', 'intruder']) {
  const client = new PGlite();
  const db = drizzle({ client, schema });
  await migrate(db, { migrationsFolder: 'lib/db/migrations' });
  if (!users.length) return { client, db };
  await db
    .insert(schema.users)
    .values(users.map((id) => ({ id, name: id, email: `${id}@example.test` })));
  await db.insert(schema.userSettings).values(users.map((userId) => ({ userId })));
  return { client, db };
}

export function form(fields: Record<string, string | string[]>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields))
    for (const item of [value].flat()) data.append(name, item);
  return data;
}
