import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import * as schema from '@/lib/db/schema';
import { createTestDatabase, form, type TestDatabase } from './support/database';

const state = vi.hoisted(() => ({ db: null as unknown }));
vi.mock('@/lib/db', () => ({
  get db() {
    return state.db;
  },
}));
vi.mock('@/lib/auth/session', () => ({
  requireUser: async () => ({ id: 'owner' }),
  getCurrentUser: async () => ({ id: 'owner' }),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

import {
  changeApplicationStageAction,
  saveApplicationAction,
} from '@/lib/actions/application-actions';
import { updateHabitAction } from '@/lib/actions/habit-actions';
import { upsertNoteAction } from '@/lib/actions/note-actions';
import {
  saveMealActualAction,
  saveMealTemplateAction,
  setMealStatusAction,
  setNutritionEnabledAction,
} from '@/lib/actions/nutrition-actions';
import { updateSettingsAction, updateThemePreferenceAction } from '@/lib/actions/settings-actions';
import { addWeightAction } from '@/lib/actions/weight-actions';
import { getUserSettings, initializeUserSettings } from '@/lib/dal/user-settings';
import { habitRuleOn } from '@/lib/analytics/habit-month-progress';
import { getHabitByIdAndUser } from '@/lib/dal/habits';

const TODAY = '2026-10-09';
let database: TestDatabase;

/** Fails instead of hanging when a query waits for the connection of its own transaction. */
const withoutDeadlock = <T>(work: Promise<T>) =>
  Promise.race([
    work,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('The action is waiting for a second connection.')), 2_000),
    ),
  ]);

beforeAll(async () => {
  process.env.LIFEOS_TEST_NOW = `${TODAY}T06:00:00Z`;
  database = await createTestDatabase(['owner', 'new-user']);
  state.db = database.db;
}, 120_000);
afterAll(async () => {
  delete process.env.LIFEOS_TEST_NOW;
  await database?.client.close();
});

describe('applications', () => {
  it('records a stage change on a database with one connection', async () => {
    const saved = await saveApplicationAction(
      {},
      form({
        company: 'Example Ltd',
        roleTitle: 'Intern',
        roleTrack: 'SE',
        arrangement: '',
        appliedOn: '2026-10-01',
      }),
    );
    expect(saved.success).toBeTruthy();
    const [application] = await database.db.select().from(schema.internshipApplications);
    const changed = await withoutDeadlock(
      changeApplicationStageAction(
        {},
        form({ id: application.id, stage: 'technical_interview', stageOn: TODAY }),
      ),
    );
    expect(changed).toEqual({ success: 'Application stage recorded in history.' });
    const history = await database.db.select().from(schema.applicationStageHistory);
    expect(history.map((row) => [row.fromStage, row.toStage, row.stageOn])).toEqual([
      [null, 'applied', '2026-10-01'],
      ['applied', 'technical_interview', TODAY],
    ]);
  });
});

describe('meals', () => {
  const logs = () => database.db.select().from(schema.mealLogs);
  let mealId: string;

  beforeAll(async () => {
    await setNutritionEnabledAction({}, form({ enabled: 'true' }));
    const [meal] = await database.db
      .insert(schema.mealTemplates)
      .values({ userId: 'owner', name: 'Lunch' })
      .returning();
    mealId = meal.id;
  });

  it('keeps status and amounts independent, and leaves no empty row behind', async () => {
    expect((await setMealStatusAction(mealId, TODAY, 'followed')).success).toBeTruthy();
    expect(
      (await saveMealActualAction(mealId, TODAY, form({ actualCalories: '650' }))).success,
    ).toBeTruthy();
    expect(await logs()).toMatchObject([{ status: 'followed', actualCalories: 650 }]);

    await setMealStatusAction(mealId, TODAY, 'not_recorded');
    expect(await logs()).toMatchObject([{ status: null, actualCalories: 650 }]);
    await saveMealActualAction(mealId, TODAY, form({ actualCalories: '' }));
    expect(await logs()).toEqual([]);

    await setMealStatusAction(mealId, TODAY, 'missed');
    await setMealStatusAction(mealId, TODAY, 'not_recorded');
    expect(await logs()).toEqual([]);
  });

  it('accepts yesterday and rejects older and future days', async () => {
    expect((await setMealStatusAction(mealId, '2026-10-08', 'followed')).success).toBeTruthy();
    expect((await setMealStatusAction(mealId, '2026-10-07', 'followed')).error).toMatch(/locked/);
    expect(
      (await saveMealActualAction(mealId, '2026-10-10', form({ actualFat: '1' }))).error,
    ).toMatch(/Future/);
    expect((await setMealStatusAction(mealId, '2026-13-40', 'followed')).error).toBeTruthy();
  });

  it('never allows a seventh meal, even when requests arrive together', async () => {
    const results = await Promise.all(
      Array.from({ length: 7 }, (_, index) =>
        saveMealTemplateAction({}, form({ name: `Meal ${index}`, active: 'on' })),
      ),
    );
    expect(results.filter((result) => result.error)).toHaveLength(2);
    expect(await database.db.select().from(schema.mealTemplates)).toHaveLength(6);
  });
});

describe('journal', () => {
  const save = (date: string, content: string) => upsertNoteAction({}, form({ date, content }));

  it('saves today, removes an emptied entry, and refuses other days', async () => {
    expect((await save(TODAY, '  ')).error).toMatch(/Write something/);
    expect(await save(TODAY, 'A good day')).toEqual({ success: true });
    expect(await database.db.select().from(schema.dailyNotes)).toMatchObject([
      { content: 'A good day' },
    ]);
    expect(await save(TODAY, '')).toEqual({ success: true });
    expect(await database.db.select().from(schema.dailyNotes)).toEqual([]);
    expect((await save('2026-10-08', 'Late')).error).toMatch(/read-only/);
    expect((await save('2026-10-10', 'Early')).error).toBeTruthy();
  });

  it('stores text without the NUL character that PostgreSQL rejects', async () => {
    expect(await save(TODAY, 'before\u0000after')).toEqual({ success: true });
    expect(await database.db.select().from(schema.dailyNotes)).toMatchObject([
      { content: 'beforeafter' },
    ]);
  });
});

describe('settings', () => {
  it('requires an explicit week start', async () => {
    const values = { timezone: 'Europe/London', theme: 'dark' };
    expect((await updateSettingsAction({}, form(values))).fieldErrors).toHaveProperty(
      'weekStartsOn',
    );
    expect(await updateSettingsAction({}, form({ ...values, weekStartsOn: '1' }))).toEqual({
      success: true,
    });
    expect(
      (
        await updateSettingsAction(
          {},
          form({ ...values, timezone: 'Mars/Base', weekStartsOn: '1' }),
        )
      ).fieldErrors,
    ).toHaveProperty('timezone');
  });

  it('changes only the theme from the theme switch', async () => {
    const before = await getUserSettings('owner');
    expect(await updateThemePreferenceAction('light')).toEqual({ success: true });
    expect(await getUserSettings('owner')).toEqual({ ...before, theme: 'light' });
  });

  it('stores the zone from sign-up once and falls back to UTC for an unknown one', async () => {
    await database.db.delete(schema.userSettings).where(eq(schema.userSettings.userId, 'new-user'));
    expect((await getUserSettings('new-user')).timezone).toBe('UTC');
    await initializeUserSettings('new-user', 'Asia/Tokyo');
    await initializeUserSettings('new-user', 'Europe/Paris');
    expect((await getUserSettings('new-user')).timezone).toBe('Asia/Tokyo');
    await database.db
      .update(schema.userSettings)
      .set({ timezone: 'Not/AZone' })
      .where(eq(schema.userSettings.userId, 'new-user'));
    expect((await getUserSettings('new-user')).timezone).toBe('UTC');
  });
});

describe('habit schedules', () => {
  it('keeps the current rule until a planned change starts, and replaces that plan', async () => {
    const [{ id }] = await database.db
      .insert(schema.habits)
      .values({
        userId: 'owner',
        name: 'Read',
        monthlyTarget: 20,
        schedule: 'daily',
        startDate: '2026-10-01',
      })
      .returning();
    await database.db.insert(schema.habitScheduleRevisions).values({
      userId: 'owner',
      habitId: id,
      effectiveDate: '2026-10-01',
      schedule: 'daily',
      startDate: '2026-10-01',
      status: 'active',
    });
    const change = (schedule: string, effectiveDate: string) =>
      updateHabitAction(
        id,
        {},
        form({
          name: 'Read',
          monthlyTarget: '20',
          schedule,
          startDate: '2026-10-01',
          effectiveDate,
        }),
      ).catch((error: { digest?: string }) => {
        if (!error.digest?.startsWith('NEXT_REDIRECT')) throw error;
      });
    const ruleOn = async (date: string) =>
      habitRuleOn((await getHabitByIdAndUser(id, 'owner'))!, date)?.schedule;

    await change('weekdays', '2026-10-20');
    expect(await ruleOn(TODAY)).toBe('daily');
    expect(await ruleOn('2026-10-20')).toBe('weekdays');

    // Saving the form without touching the schedule must not cancel the plan.
    await change('daily', TODAY);
    expect(await ruleOn('2026-10-20')).toBe('weekdays');

    await change('weekends', TODAY);
    expect(await ruleOn(TODAY)).toBe('weekends');
    expect(await ruleOn('2026-10-20')).toBe('weekends');
  });

  it('treats a malformed id as a missing habit', async () => {
    expect(await getHabitByIdAndUser('not-a-uuid', 'owner')).toBeNull();
  });
});

it('refuses a weight measurement from the future', async () => {
  const result = await addWeightAction({}, form({ date: '2026-10-10', value: '70' }));
  expect(result.error).toMatch(/future/);
});
