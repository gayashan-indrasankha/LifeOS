import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestDatabase, type TestDatabase } from './support/database';

const state = vi.hoisted(() => ({ db: null as unknown }));
vi.mock('@/lib/db', () => ({
  get db() {
    return state.db;
  },
}));

let database: TestDatabase;
let checkHealth: typeof import('@/lib/dal/health').checkHealth;
let GET: typeof import('@/app/api/health/route').GET;

describe('health check', () => {
  beforeAll(async () => {
    database = await createTestDatabase([]);
  }, 120_000);
  beforeEach(async () => {
    state.db = database.db;
    // A fresh module has an empty cache.
    vi.resetModules();
    ({ checkHealth } = await import('@/lib/dal/health'));
    ({ GET } = await import('@/app/api/health/route'));
  });
  afterAll(() => database?.client.close());

  it('reports a migrated database as current', async () => {
    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok', migrations: 'current' });
  });

  it('stays available, and says so, when a migration is missing', async () => {
    const last = 'SELECT max(created_at) FROM drizzle.__drizzle_migrations';
    await database.client.exec('BEGIN');
    try {
      await database.client.query(
        `DELETE FROM drizzle.__drizzle_migrations WHERE created_at = (${last})`,
      );
      expect(await checkHealth()).toEqual({ status: 'ok', migrations: 'behind' });
    } finally {
      await database.client.exec('ROLLBACK');
    }
  });

  it('treats a database without a migration table as behind', async () => {
    state.db = {
      execute: () => Promise.reject(new Error('Failed query', { cause: { code: '42P01' } })),
    };
    expect(await checkHealth()).toEqual({ status: 'ok', migrations: 'behind' });
  });

  it('answers 503 when the database cannot be reached', async () => {
    state.db = { execute: () => Promise.reject(new Error('ECONNREFUSED')) };
    const response = await GET();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ status: 'unavailable' });
  });

  it('gives up on a database that does not answer', async () => {
    vi.useFakeTimers();
    try {
      state.db = { execute: () => new Promise(() => {}) };
      const result = checkHealth();
      await vi.advanceTimersByTimeAsync(3_000);
      expect(await result).toEqual({ status: 'unavailable' });
    } finally {
      vi.useRealTimers();
    }
  });

  it('asks the database once for many requests in a short time', async () => {
    const execute = vi.fn(async () => [{ latest: '9999999999999' }]);
    state.db = { execute };
    await Promise.all([checkHealth(1_000), checkHealth(1_001), checkHealth(5_999)]);
    expect(execute).toHaveBeenCalledTimes(1);
    await checkHealth(6_001);
    expect(execute).toHaveBeenCalledTimes(2);
  });
});
