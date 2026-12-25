// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { tasks } from '@/lib/db/schema';
import { createTestDatabase, type TestDatabase } from './support/database';

const state = vi.hoisted(() => ({ db: null as unknown, userId: 'owner' }));
vi.mock('@/lib/db', () => ({
  get db() {
    return state.db;
  },
}));
vi.mock('@/lib/auth/session', () => ({ requireUser: async () => ({ id: state.userId }) }));

import { createHabit } from '@/lib/dal/habits';
import ReviewPage from '@/app/(app)/review/page';

let database: TestDatabase;

describe('monthly insights page', () => {
  beforeAll(async () => {
    process.env.LIFEOS_TEST_NOW = '2026-10-09T06:00:00Z';
    database = await createTestDatabase(['owner', 'new-user']);
    state.db = database.db;
    await database.db.insert(tasks).values({
      userId: 'owner',
      title: 'Finished',
      area: 'Career',
      status: 'done',
      completedAt: new Date('2026-10-08T06:00:00Z'),
    });
    await createHabit('owner', {
      name: 'Read',
      monthlyTarget: 20,
      schedule: 'daily',
      startDate: '2026-10-01',
    });
  }, 120_000);
  afterAll(async () => {
    delete process.env.LIFEOS_TEST_NOW;
    await database?.client.close();
  });

  it('shows recorded activity from the database', async () => {
    state.userId = 'owner';
    const html = renderToStaticMarkup(await ReviewPage());
    expect(html).toContain('What you recorded from Sep 10 to Oct 9');
    expect(html).toMatch(/Tasks finished<\/p><p[^>]*>1<\/p>/);
    expect(html).toContain('0 of 9 planned days');
    expect(html).toContain('Make habits easier to keep');
  });

  it('works for an account without any records', async () => {
    state.userId = 'new-user';
    const html = renderToStaticMarkup(await ReviewPage());
    expect(html).toContain('No life areas are being tracked yet.');
    expect(html).toContain('Plan the next month');
  });
});
