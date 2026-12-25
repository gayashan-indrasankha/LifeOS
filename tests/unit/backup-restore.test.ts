import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import * as schema from '@/lib/db/schema';
import { backupTables, BackupFormatError, parseBackup } from '@/lib/backup/format';
import { createTestDatabase, type TestDatabase } from './support/database';

const state = vi.hoisted(() => ({ db: null as unknown, userId: 'owner' as string | null }));
vi.mock('@/lib/db', () => ({
  get db() {
    return state.db;
  },
}));
vi.mock('@/lib/auth/session', () => ({
  getCurrentUser: async () => (state.userId ? { id: state.userId } : null),
}));

import { GET } from '@/app/api/export/route';
import { POST as merge } from '@/app/api/import/merge/route';
import { POST as replace } from '@/app/api/import/route';

type Backup = Record<string, Record<string, unknown>[]> & { schemaVersion: number };

const itemId = '22222222-2222-4222-8222-222222222222';
let database: TestDatabase;

const upload = (handler: typeof merge, body: unknown) =>
  handler(
    new Request('http://localhost/api/import', {
      method: 'POST',
      headers: { Origin: 'http://localhost', 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  );
async function exportAs(userId: string): Promise<Backup> {
  state.userId = userId;
  const response = await GET();
  expect(response.status).toBe(200);
  return JSON.parse(await response.text());
}
const rowsOf = (table: (typeof backupTables)[number][1], userId: string) =>
  database.db
    .select()
    .from(table as typeof schema.habits)
    .where(eq((table as typeof schema.habits).userId, userId));

describe('backup restore between accounts', () => {
  beforeAll(async () => {
    database = await createTestDatabase(['owner', 'second']);
    state.db = database.db;
    const { db } = database;
    const userId = 'owner';
    const [goal] = await db
      .insert(schema.goals)
      .values({ userId, title: 'Goal', area: 'Career' })
      .returning();
    const [project] = await db
      .insert(schema.projects)
      .values({ userId, name: 'Project', type: 'General', goalId: goal.id })
      .returning();
    const [task] = await db
      .insert(schema.tasks)
      .values({
        userId,
        title: 'Daily',
        area: 'Career',
        goalId: goal.id,
        projectId: project.id,
        recurrence: 'daily',
        scheduledDate: '2026-10-01',
        dueDate: '2026-10-31',
        checklist: JSON.stringify([{ id: itemId, text: 'Step', done: false }]),
        checklistResetDaily: true,
      })
      .returning();
    await db
      .insert(schema.taskCompletions)
      .values(['2026-10-01', '2026-10-02'].map((date) => ({ userId, taskId: task.id, date })));
    await db
      .insert(schema.taskChecklistCompletions)
      .values({ userId, taskId: task.id, itemId, date: '2026-10-02' });
    const [habit] = await db
      .insert(schema.habits)
      .values({ userId, name: 'Read', startDate: '2026-10-01' })
      .returning();
    await db.insert(schema.habitEntries).values({ userId, habitId: habit.id, date: '2026-10-02' });
  }, 120_000);
  beforeEach(async () => {
    await database.db.delete(schema.requestLimits);
  });
  afterAll(() => database?.client.close());

  it('restores into a second account while the first one still exists', async () => {
    const backup = await exportAs('owner');
    const before = await rowsOf(schema.tasks, 'owner');
    state.userId = 'second';
    expect((await upload(replace, backup)).status).toBe(200);

    expect(await rowsOf(schema.tasks, 'owner')).toEqual(before);
    const [task] = await database.db
      .select()
      .from(schema.tasks)
      .where(eq(schema.tasks.userId, 'second'));
    const [goal] = await rowsOf(schema.goals, 'second');
    const [project] = await rowsOf(schema.projects, 'second');
    expect(task.id).not.toBe(before[0].id);
    expect(task).toMatchObject({ goalId: goal.id, projectId: project.id });
    expect(await rowsOf(schema.taskCompletions, 'second')).toMatchObject([
      { taskId: task.id },
      { taskId: task.id },
    ]);
    // The checklist lives inside the task, so its item ids stay as they are.
    expect(await rowsOf(schema.taskChecklistCompletions, 'second')).toMatchObject([{ itemId }]);
  });

  it('adds nothing when the same file is merged again', async () => {
    const backup = await exportAs('owner');
    state.userId = 'second';
    const response = await upload(merge, backup);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ added: 0, settingsKept: true });
  });

  it('merges only what is missing and keeps the current settings', async () => {
    const backup = await exportAs('second');
    backup.userSettings[0].timezone = 'Asia/Tokyo';
    await database.db
      .delete(schema.taskCompletions)
      .where(eq(schema.taskCompletions.userId, 'second'));
    const response = await upload(merge, backup);
    expect(await response.json()).toMatchObject({ added: 2, settingsKept: true });
    const [settings] = await database.db
      .select()
      .from(schema.userSettings)
      .where(eq(schema.userSettings.userId, 'second'));
    expect(settings.timezone).toBe('UTC');
  });

  it('changes nothing when a merged record differs from the current one', async () => {
    const backup = await exportAs('owner');
    backup.goals[0].title = 'Another title';
    backup.habits.push({ ...backup.habits[0], id: '33333333-3333-4333-8333-333333333333' });
    const response = await upload(merge, backup);
    expect(response.status).toBe(409);
    expect(await rowsOf(schema.habits, 'owner')).toHaveLength(1);
  });

  it('limits exports and imports for each account', async () => {
    state.userId = 'owner';
    for (let index = 0; index < 20; index++) expect((await GET()).status).toBe(200);
    const blocked = await GET();
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get('Retry-After'))).toBeGreaterThan(0);
    // Imports and other accounts have their own counters.
    expect((await upload(merge, {})).status).toBe(400);
    state.userId = 'second';
    expect((await GET()).status).toBe(200);
  });

  it('requires a signed-in user on every route', async () => {
    state.userId = null;
    expect((await GET()).status).toBe(401);
    expect((await upload(merge, {})).status).toBe(401);
    expect((await upload(replace, {})).status).toBe(401);
  });

  it('reports a server problem as such, not as a broken file', async () => {
    const backup = await exportAs('owner');
    state.db = {
      insert: database.db.insert.bind(database.db),
      transaction: () => Promise.reject(new Error('connection lost')),
    };
    try {
      expect((await upload(merge, backup)).status).toBe(503);
      expect((await upload(replace, backup)).status).toBe(503);
      expect((await GET()).status).toBe(503);
    } finally {
      state.db = database.db;
    }
  });

  describe('file checks', () => {
    let backup: Backup;
    beforeAll(async () => {
      await database.db.delete(schema.requestLimits);
      backup = await exportAs('owner');
    });

    it.each([
      ['tasks', 'scheduledDate', '2026-02-30'],
      ['tasks', 'status', 'unknown'],
      ['tasks', 'recurrence', 'monthly'],
      ['tasks', 'weekdays', '11'],
      ['tasks', 'checklist', '{"not":"a list"}'],
      ['tasks', 'title', 'x'.repeat(161)],
      ['tasks', 'title', 'nul\u0000character'],
      ['tasks', 'priority', 1.5],
      ['tasks', 'goalId', 'not-an-id'],
      ['habits', 'schedule', 'sometimes'],
      ['userSettings', 'timezone', 'Mars/Base'],
      ['userSettings', 'weekStartsOn', 9],
    ])('rejects %s.%s = %j', (section, key, value) => {
      const damaged = structuredClone(backup);
      damaged[section][0][key] = value;
      expect(() => parseBackup(damaged)).toThrow(BackupFormatError);
      expect(() => parseBackup(damaged)).toThrow(`Invalid ${key} in ${section} record 1.`);
    });

    it('repairs records that older versions could store', () => {
      const old = structuredClone(backup);
      Object.assign(old.tasks[0], {
        recurrence: 'once',
        scheduledDate: '2026-10-20',
        dueDate: '2026-10-10',
        area: 'Emotional Well-bein',
      });
      expect(parseBackup(old).rows.tasks[0]).toMatchObject({
        dueDate: '2026-10-20',
        area: 'Emotional Well-being',
      });
    });
  });
});
