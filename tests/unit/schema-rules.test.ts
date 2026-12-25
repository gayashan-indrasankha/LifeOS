import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from './support/database';

let database: TestDatabase;
const query = async <T>(sql: string) => (await database.client.query<T>(sql)).rows;

/** Sign-in tables. Their changes must not be announced to other open pages. */
const PRIVATE_TABLES = ['account', 'session', 'two_factor'];

describe('database rules', () => {
  beforeAll(async () => {
    database = await createTestDatabase(['owner']);
  }, 120_000);
  afterAll(() => database?.client.close());

  it('announces changes of every table that holds a user’s records', async () => {
    const owned = await query<{ name: string }>(
      `SELECT table_name AS name FROM information_schema.columns
       WHERE table_schema='public' AND column_name='user_id' ORDER BY 1`,
    );
    const announced = await query<{ name: string }>(
      `SELECT DISTINCT event_object_table AS name FROM information_schema.triggers
       WHERE trigger_name='lifeos_change_notify' ORDER BY 1`,
    );
    const names = announced.map((row) => row.name);
    const missing = owned.map((row) => row.name).filter((name) => !names.includes(name));
    expect(missing.filter((name) => !PRIVATE_TABLES.includes(name))).toEqual([]);
    expect(names.filter((name) => PRIVATE_TABLES.includes(name))).toEqual([]);
  });

  it('gives every table a primary key', async () => {
    expect(
      await query(
        `SELECT relname FROM pg_class t WHERE relkind='r' AND relnamespace='public'::regnamespace
         AND NOT EXISTS (SELECT 1 FROM pg_index i WHERE i.indrelid=t.oid AND i.indisprimary)`,
      ),
    ).toEqual([]);
  });
});
