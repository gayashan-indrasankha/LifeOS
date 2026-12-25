import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { and, eq } from 'drizzle-orm';
import { taskChecklistCompletions, taskCompletions, tasks, userSettings } from '@/lib/db/schema';
import { createTestDatabase, form, type TestDatabase } from './support/database';

const state = vi.hoisted(() => ({ db: null as unknown }));
vi.mock('@/lib/db', () => ({
  get db() {
    return state.db;
  },
}));
vi.mock('@/lib/auth/session', () => ({ requireUser: async () => ({ id: 'owner' }) }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

import { managePriorityAction, setDayModeAction } from '@/lib/actions/priority-actions';
import {
  createTaskAction,
  deleteTaskAction,
  editTaskAction,
  endTaskSeriesAction,
  planUnscheduledTaskAction,
  toggleTaskChecklistItemAction,
  toggleTaskOccurrenceAction,
  updateTaskAction,
} from '@/lib/actions/task-actions';

const TODAY = '2026-10-09';
let database: TestDatabase;

async function addTask(values: Partial<typeof tasks.$inferInsert> = {}) {
  const [task] = await database.db
    .insert(tasks)
    .values({ userId: 'owner', title: 'Task', area: 'Career', ...values })
    .returning();
  return task;
}
const daily = (values: Partial<typeof tasks.$inferInsert> = {}) =>
  addTask({
    recurrence: 'daily',
    scheduledDate: '2026-10-01',
    dueDate: '2026-10-31',
    ...values,
  });
const read = async (id: string) =>
  (await database.db.select().from(tasks).where(eq(tasks.id, id)))[0];
const recordedDays = async (id: string) =>
  (await database.db.select().from(taskCompletions).where(eq(taskCompletions.taskId, id)))
    .map((row) => row.date)
    .sort();
const editFields = (task: typeof tasks.$inferSelect, changes: Record<string, string> = {}) =>
  form({
    id: task.id,
    title: task.title,
    area: task.area,
    priority: '2',
    scheduledDate: task.scheduledDate ?? '',
    dueDate: task.dueDate ?? '',
    recurrence: task.recurrence,
    ...changes,
  });

describe('task actions', () => {
  beforeAll(async () => {
    process.env.LIFEOS_TEST_NOW = `${TODAY}T06:00:00Z`;
    database = await createTestDatabase(['owner']);
    state.db = database.db;
    await database.db.update(userSettings).set({ timezone: 'Asia/Colombo' });
  }, 120_000);
  beforeEach(() => database.db.delete(tasks));
  afterAll(async () => {
    delete process.env.LIFEOS_TEST_NOW;
    await database?.client.close();
  });

  it('creates a task and explains what is wrong with an invalid one', async () => {
    const valid = { title: 'Write report', area: 'Career', priority: '1', scheduledDate: TODAY };
    expect(await createTaskAction({}, form(valid))).toEqual({ success: 'Task added.' });
    const [saved] = await database.db.select().from(tasks);
    expect(saved).toMatchObject({ title: 'Write report', scheduledDate: TODAY, status: 'todo' });
    const invalid = await createTaskAction({}, form({ ...valid, dueDate: '2026-10-08' }));
    expect(invalid.error).toBe('End date must be on or after the start date.');
  });

  describe('moving a task past its end date', () => {
    const dates = { scheduledDate: '2026-10-05', dueDate: '2026-10-06' };

    it('extends the end date when its day changes', async () => {
      const task = await addTask(dates);
      const result = await updateTaskAction(
        {},
        form({ id: task.id, status: 'todo', scheduledDate: '2026-10-12' }),
      );
      expect(result.success).toBeTruthy();
      expect(await read(task.id)).toMatchObject({
        scheduledDate: '2026-10-12',
        dueDate: '2026-10-12',
      });
    });

    it('extends the end date when it becomes a priority', async () => {
      const task = await addTask(dates);
      const result = await managePriorityAction(
        {},
        form({ id: task.id, date: TODAY, operation: 'assign', rank: '1' }),
      );
      expect(result.success).toBeTruthy();
      expect(await read(task.id)).toMatchObject({
        scheduledDate: TODAY,
        dueDate: TODAY,
        dailyPriority: 1,
      });
    });

    it('extends the end date when an unplanned task gets a day, and adds none', async () => {
      const dated = await addTask({ dueDate: '2026-10-06' });
      const undated = await addTask();
      for (const { id } of [dated, undated])
        expect(
          (await planUnscheduledTaskAction({}, form({ id, date: TODAY }))).success,
        ).toBeTruthy();
      expect(await read(dated.id)).toMatchObject({ scheduledDate: TODAY, dueDate: TODAY });
      expect(await read(undated.id)).toMatchObject({ scheduledDate: TODAY, dueDate: null });
    });

    it('cannot be bypassed in the database', async () => {
      await expect(
        addTask({ scheduledDate: '2026-10-12', dueDate: '2026-10-11' }),
      ).rejects.toThrow();
    });
  });

  it('closes the priority gap on the day a task leaves', async () => {
    const [first, second, third] = await Promise.all(
      [1, 2, 3].map((rank) => addTask({ scheduledDate: TODAY, dailyPriority: rank })),
    );
    await updateTaskAction({}, form({ id: first.id, status: 'todo', scheduledDate: '2026-10-10' }));
    expect((await read(first.id)).dailyPriority).toBeNull();
    expect((await read(second.id)).dailyPriority).toBe(1);
    expect((await read(third.id)).dailyPriority).toBe(2);
    expect((await deleteTaskAction({}, form({ id: second.id }))).success).toBeTruthy();
    expect((await read(third.id)).dailyPriority).toBe(1);
  });

  it('keeps the first completion time when a finished task is saved again', async () => {
    const completedAt = new Date('2026-10-03T04:00:00Z');
    const task = await addTask({ status: 'done', completedAt });
    await updateTaskAction({}, form({ id: task.id, status: 'done', actualMinutes: '30' }));
    expect(await read(task.id)).toMatchObject({ completedAt, actualMinutes: 30 });
  });

  describe('changing a one-time task into a repeating one', () => {
    const repeat = { recurrence: 'daily', scheduledDate: '2026-10-08', dueDate: '2026-10-20' };

    it('keeps the completion as a recorded day in the time zone of the user', async () => {
      // 19:00 UTC on October 8 is already October 9 in Colombo.
      const task = await addTask({
        scheduledDate: '2026-10-08',
        status: 'done',
        completedAt: new Date('2026-10-08T19:00:00Z'),
      });
      expect((await editTaskAction({}, editFields(task, repeat))).success).toBeTruthy();
      expect(await read(task.id)).toMatchObject({ status: 'todo', completedAt: null });
      expect(await recordedDays(task.id)).toEqual(['2026-10-09']);
    });

    it('does not reopen a cancelled task', async () => {
      const task = await addTask({ status: 'cancelled' });
      await editTaskAction({}, editFields(task, repeat));
      expect((await read(task.id)).status).toBe('cancelled');
    });
  });

  describe('recording days of a repeating task', () => {
    const toggle = (id: string, date: string, completed: 'yes' | 'no') =>
      toggleTaskOccurrenceAction({}, form({ id, date, completed }));

    it('allows today and yesterday, but no other day', async () => {
      const { id } = await daily();
      expect((await toggle(id, TODAY, 'yes')).success).toBeTruthy();
      expect((await toggle(id, '2026-10-08', 'yes')).success).toBeTruthy();
      expect((await toggle(id, '2026-10-10', 'yes')).error).toMatch(/Future days/);
      expect((await toggle(id, '2026-10-07', 'yes')).error).toMatch(/Past days are locked/);
      expect(await recordedDays(id)).toEqual(['2026-10-08', TODAY]);
      expect((await toggle(id, TODAY, 'no')).success).toBeTruthy();
      expect(await recordedDays(id)).toEqual(['2026-10-08']);
    });

    it('can reopen a recorded day after the schedule stopped covering it', async () => {
      const { id } = await daily();
      await toggle(id, TODAY, 'yes');
      await database.db.update(tasks).set({ dueDate: '2026-10-08' }).where(eq(tasks.id, id));
      expect((await toggle(id, TODAY, 'no')).success).toBeTruthy();
      expect(await recordedDays(id)).toEqual([]);
    });
  });

  describe('ending a series', () => {
    const end = (id: string) => endTaskSeriesAction({}, form({ id }));

    it('stops before today and keeps the recorded days', async () => {
      const { id } = await daily();
      await database.db
        .insert(taskCompletions)
        .values({ userId: 'owner', taskId: id, date: '2026-10-05' });
      expect((await end(id)).success).toBeTruthy();
      expect(await read(id)).toMatchObject({ dueDate: '2026-10-08', status: 'todo' });
      expect(await recordedDays(id)).toEqual(['2026-10-05']);
      expect((await end(id)).error).toBe('This series has already ended.');
    });

    it('includes today when today is already done', async () => {
      const { id } = await daily();
      await database.db
        .insert(taskCompletions)
        .values({ userId: 'owner', taskId: id, date: TODAY });
      await end(id);
      expect((await read(id)).dueDate).toBe(TODAY);
    });

    it('cancels a series that has not started', async () => {
      const { id } = await daily({ scheduledDate: '2026-10-12' });
      expect((await end(id)).success).toBeTruthy();
      expect(await read(id)).toMatchObject({ status: 'cancelled', dueDate: '2026-10-31' });
    });

    it('refuses a one-time task', async () => {
      expect((await end((await addTask()).id)).error).toBe('This task does not repeat.');
    });
  });

  describe('checklists', () => {
    const itemId = '00000000-0000-4000-8000-000000000001';
    const checklist = JSON.stringify([{ id: itemId, text: 'Read chapter one', done: false }]);
    const tick = (taskId: string) =>
      toggleTaskChecklistItemAction({}, form({ taskId, itemId, done: 'yes' }));

    it('records a daily item for today only', async () => {
      const { id } = await daily({ checklist, checklistResetDaily: true });
      expect((await tick(id)).success).toBeTruthy();
      const rows = await database.db
        .select()
        .from(taskChecklistCompletions)
        .where(
          and(eq(taskChecklistCompletions.taskId, id), eq(taskChecklistCompletions.itemId, itemId)),
        );
      expect(rows.map((row) => row.date)).toEqual([TODAY]);
    });

    it('stays usable on a task that was carried over', async () => {
      const { id } = await addTask({
        scheduledDate: '2026-10-05',
        dueDate: '2026-10-06',
        checklist,
      });
      expect((await tick(id)).success).toBeTruthy();
      expect((await read(id)).checklist).toContain('"done":true');
    });

    it('keeps the progress of an item whose wording was corrected', async () => {
      const task = await daily({ checklist, checklistResetDaily: true });
      const result = await editTaskAction(
        {},
        editFields(task, {
          checklistEnabled: 'on',
          checklistResetDaily: 'on',
          checklistItems: 'Read chapter 1',
        }),
      );
      expect(result.success).toBeTruthy();
      expect(JSON.parse((await read(task.id)).checklist!)).toMatchObject([
        { id: itemId, text: 'Read chapter 1' },
      ]);
    });
  });

  it('only changes the day mode of today', async () => {
    expect(
      (await setDayModeAction({}, form({ date: TODAY, mode: 'minimum' }))).success,
    ).toBeTruthy();
    expect(
      (await setDayModeAction({}, form({ date: '2026-10-08', mode: 'minimum' }))).error,
    ).toMatch(/only be changed for today/);
  });
});
