import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import * as schema from '@/lib/db/schema';
import { backupTables } from '@/lib/backup/format';
import { createTestDatabase, form, type TestDatabase } from './support/database';

const state = vi.hoisted(() => ({ db: null as unknown, userId: 'intruder' }));
vi.mock('@/lib/db', () => ({
  get db() {
    return state.db;
  },
}));
vi.mock('@/lib/auth/session', () => ({
  requireUser: async () => ({ id: state.userId }),
  getCurrentUser: async () => ({ id: state.userId }),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

import * as applications from '@/lib/actions/application-actions';
import * as entries from '@/lib/actions/entry-actions';
import * as goals from '@/lib/actions/goal-actions';
import * as habits from '@/lib/actions/habit-actions';
import * as notes from '@/lib/actions/note-actions';
import * as nutrition from '@/lib/actions/nutrition-actions';
import * as planning from '@/lib/actions/planning-actions';
import * as practice from '@/lib/actions/practice-actions';
import * as priorities from '@/lib/actions/priority-actions';
import * as projects from '@/lib/actions/project-actions';
import * as schedule from '@/lib/actions/schedule-actions';
import * as settings from '@/lib/actions/settings-actions';
import * as study from '@/lib/actions/study-actions';
import * as tasks from '@/lib/actions/task-actions';
import * as templates from '@/lib/actions/template-actions';
import * as weights from '@/lib/actions/weight-actions';

const TODAY = '2026-10-09';
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ids = {
  goal: id(1),
  project: id(2),
  once: id(3),
  daily: id(4),
  item: id(5),
  habit: id(6),
  application: id(7),
  interview: id(8),
  english: id(9),
  weight: id(10),
  meal: id(11),
  block: id(12),
  subject: id(13),
  topic: id(14),
  assessment: id(15),
  criterion: id(16),
  mistake: id(17),
  timeOff: id(18),
  milestone: id(19),
};

const taskFields = { title: 'Changed', area: 'Career', priority: '1' };
const goalFields = { title: 'Changed', area: 'Career', priority: '1' };
const habitFields = {
  name: 'Changed',
  monthlyTarget: '5',
  schedule: 'daily',
  startDate: TODAY,
  effectiveDate: TODAY,
};
const blockFields = {
  title: 'Changed',
  category: 'Career',
  localStartTime: '18:00',
  localEndTime: '19:00',
  weekdayMask: '1000000',
};

type Result = { error?: string; success?: unknown };
type Case = () => Promise<Result>;

/** Every action that takes a record id, called with an id that belongs to someone else. */
const cases: Record<string, Case> = {
  saveApplicationAction: () =>
    applications.saveApplicationAction(
      {},
      form({
        id: ids.application,
        company: 'Changed',
        roleTitle: 'Changed',
        roleTrack: 'SE',
        arrangement: '',
        appliedOn: TODAY,
      }),
    ),
  changeApplicationStageAction: () =>
    applications.changeApplicationStageAction(
      {},
      form({ id: ids.application, stage: 'rejected', stageOn: TODAY }),
    ),
  deleteApplicationAction: () =>
    applications.deleteApplicationAction({}, form({ id: ids.application })),
  createApplicationFollowUpAction: () =>
    applications.createApplicationFollowUpAction({}, form({ id: ids.application })),
  toggleEntryAction: () =>
    entries.toggleEntryAction({}, form({ habitId: ids.habit, date: TODAY, completed: 'true' })),
  editGoalAction: () => goals.editGoalAction({}, form({ id: ids.goal, ...goalFields })),
  deleteGoalAction: () => goals.deleteGoalAction({}, form({ id: ids.goal })),
  setGoalArchiveAction: () =>
    goals.setGoalArchiveAction({}, form({ id: ids.goal, archive: 'yes', confirm: 'yes' })),
  updateGoalStatusAction: () =>
    goals.updateGoalStatusAction({}, form({ id: ids.goal, status: 'completed' })),
  updateHabitAction: () => habits.updateHabitAction(ids.habit, {}, form(habitFields)),
  archiveHabitAction: () => habits.archiveHabitAction(ids.habit),
  unarchiveHabitAction: () => habits.unarchiveHabitAction(ids.habit),
  deleteHabitAction: () => habits.deleteHabitAction(ids.habit),
  reorderHabitsAction: () => habits.reorderHabitsAction([ids.habit]),
  saveMealTemplateAction: () =>
    nutrition.saveMealTemplateAction({}, form({ id: ids.meal, name: 'Changed', active: 'on' })),
  setMealStatusAction: () => nutrition.setMealStatusAction(ids.meal, TODAY, 'followed'),
  saveMealActualAction: () =>
    nutrition.saveMealActualAction(ids.meal, TODAY, form({ actualCalories: '100' })),
  saveMinimumAction: () =>
    planning.saveMinimumAction({}, form({ date: TODAY, habitId: ids.habit, action: 'One page' })),
  logSessionMinutesAction: () =>
    planning.logSessionMinutesAction(
      {},
      form({ blockId: ids.block, occurrenceDate: '2026-10-05', minutes: '5' }),
    ),
  manageTimeOffAction: () =>
    planning.manageTimeOffAction(
      {},
      form({ mode: 'cancel', id: ids.timeOff, date: TODAY, type: 'Travel', allDay: 'on' }),
    ),
  updateInterviewPracticeAction: () =>
    practice.updateInterviewPracticeAction(
      {},
      form({ id: ids.interview, date: TODAY, topic: 'Changed', roleTrack: 'SE', type: 'mock' }),
    ),
  deleteInterviewPracticeAction: () =>
    practice.deleteInterviewPracticeAction({}, form({ id: ids.interview })),
  createInterviewFollowUpAction: () =>
    practice.createInterviewFollowUpAction({}, form({ id: ids.interview })),
  updateEnglishPracticeAction: () =>
    practice.updateEnglishPracticeAction(
      {},
      form({
        id: ids.english,
        date: TODAY,
        type: 'grammar',
        topic: 'Changed',
        durationMinutes: '5',
      }),
    ),
  deleteEnglishPracticeAction: () =>
    practice.deleteEnglishPracticeAction({}, form({ id: ids.english })),
  managePriorityAction: () =>
    priorities.managePriorityAction(
      {},
      form({ id: ids.once, date: TODAY, operation: 'assign', rank: '1' }),
    ),
  createProjectAction: () =>
    projects.createProjectAction({}, form({ name: 'Mine', type: 'General', goalId: ids.goal })),
  editProjectAction: () =>
    projects.editProjectAction({}, form({ id: ids.project, name: 'Changed', type: 'General' })),
  setProjectArchiveAction: () =>
    projects.setProjectArchiveAction({}, form({ id: ids.project, archive: 'yes', confirm: 'yes' })),
  updateProjectStatusAction: () =>
    projects.updateProjectStatusAction({}, form({ id: ids.project, status: 'completed' })),
  createBlockAction: () =>
    schedule.createBlockAction({}, form({ ...blockFields, startDate: TODAY, goalId: ids.goal })),
  updateBlockStatusAction: () =>
    schedule.updateBlockStatusAction({}, form({ id: ids.block, status: 'archived' })),
  editBlockAction: () => schedule.editBlockAction({}, form({ id: ids.block, ...blockFields })),
  previewBlockEditAction: () =>
    schedule.previewBlockEditAction({}, form({ id: ids.block, ...blockFields })),
  updateOccurrenceAction: () =>
    schedule.updateOccurrenceAction(
      {},
      form({ blockId: ids.block, occurrenceDate: '2026-10-12', status: 'skipped' }),
    ),
  previewOccurrenceAction: () =>
    schedule.previewOccurrenceAction(
      {},
      form({ blockId: ids.block, occurrenceDate: '2026-10-12', status: 'skipped' }),
    ),
  addAssessmentAction: () =>
    study.addAssessmentAction({}, form({ subjectId: ids.subject, title: 'Mine' })),
  updateAssessmentAction: () =>
    study.updateAssessmentAction({}, form({ id: ids.assessment, status: 'done' })),
  saveTopicAction: () =>
    study.saveTopicAction(
      {},
      form({ subjectId: ids.subject, title: 'Mine', priority: '1', status: 'learning' }),
    ),
  addTopicPracticeAction: () =>
    study.addTopicPracticeAction({}, form({ topicId: ids.topic, date: TODAY, type: 'quiz' })),
  saveCriterionAction: () =>
    study.saveCriterionAction(
      {},
      form({ id: ids.criterion, taskId: ids.milestone, title: 'Changed' }),
    ),
  saveMilestoneReviewAction: () =>
    study.saveMilestoneReviewAction(
      {},
      form({ taskId: ids.milestone, state: 'not_reviewed', reviewer: 'Me' }),
    ),
  addGrammarMistakeAction: () =>
    study.addGrammarMistakeAction(
      {},
      form({ practiceId: ids.english, original: 'a', corrected: 'b', category: 'c' }),
    ),
  reviewGrammarMistakeAction: () => study.reviewGrammarMistakeAction({}, form({ id: ids.mistake })),
  createTaskAction: () => tasks.createTaskAction({}, form({ ...taskFields, goalId: ids.goal })),
  editTaskAction: () => tasks.editTaskAction({}, form({ id: ids.once, ...taskFields })),
  updateTaskAction: () => tasks.updateTaskAction({}, form({ id: ids.once, status: 'done' })),
  endTaskSeriesAction: () => tasks.endTaskSeriesAction({}, form({ id: ids.daily })),
  deleteTaskAction: () => tasks.deleteTaskAction({}, form({ id: ids.once })),
  planUnscheduledTaskAction: () =>
    tasks.planUnscheduledTaskAction({}, form({ id: ids.once, date: TODAY })),
  toggleTaskOccurrenceAction: () =>
    tasks.toggleTaskOccurrenceAction({}, form({ id: ids.daily, date: TODAY, completed: 'yes' })),
  toggleTaskChecklistItemAction: () =>
    tasks.toggleTaskChecklistItemAction(
      {},
      form({ taskId: ids.daily, itemId: ids.item, done: 'yes' }),
    ),
  changeWeightAction: () =>
    weights.changeWeightAction(
      {},
      form({ id: ids.weight, operation: 'delete', date: TODAY, value: '70', confirm: 'on' }),
    ),
};

/** These only ever write to the signed-in user's own rows and take no record id. */
const withoutRecordId = [
  'createGoalAction',
  'createHabitAction',
  'upsertNoteAction',
  'setNutritionEnabledAction',
  'saveCapacityAction',
  'manageOptionalGymAction',
  'addInterviewPracticeAction',
  'addEnglishPracticeAction',
  'setDayModeAction',
  'updateSettingsAction',
  'updateThemePreferenceAction',
  'saveSubjectAction',
  'addMetricAction',
  'saveReviewAction',
  'previewLifeTemplateAction',
  'applyLifeTemplateAction',
  'addWeightAction',
];

let database: TestDatabase;

/** Everything stored for both accounts. */
async function snapshot() {
  const rows: Record<string, unknown[]> = {};
  for (const [name, table] of backupTables) rows[name] = await database.db.select().from(table);
  return rows;
}

describe('actions reject records of another account', () => {
  beforeAll(async () => {
    process.env.LIFEOS_TEST_NOW = `${TODAY}T06:00:00Z`;
    database = await createTestDatabase();
    state.db = database.db;
    const { db } = database;
    const userId = 'owner';
    await db
      .update(schema.userSettings)
      .set({ nutritionEnabled: true })
      .where(eq(schema.userSettings.userId, 'intruder'));
    await db.insert(schema.goals).values({ id: ids.goal, userId, title: 'Goal', area: 'Career' });
    await db
      .insert(schema.projects)
      .values({ id: ids.project, userId, name: 'Project', type: 'General' });
    await db.insert(schema.tasks).values([
      { id: ids.once, userId, title: 'Once', area: 'Career' },
      { id: ids.milestone, userId, title: 'Milestone', area: 'Career', isMilestone: true },
      {
        id: ids.daily,
        userId,
        title: 'Daily',
        area: 'Career',
        recurrence: 'daily',
        scheduledDate: '2026-10-01',
        dueDate: '2026-10-30',
        checklist: JSON.stringify([{ id: ids.item, text: 'Step', done: false }]),
        checklistResetDaily: true,
      },
    ]);
    await db.insert(schema.habits).values({
      id: ids.habit,
      userId,
      name: 'Habit',
      monthlyTarget: 20,
      schedule: 'daily',
      startDate: '2026-10-01',
    });
    await db.insert(schema.habitScheduleRevisions).values({
      userId,
      habitId: ids.habit,
      effectiveDate: '2026-10-01',
      schedule: 'daily',
      startDate: '2026-10-01',
      status: 'active',
    });
    await db.insert(schema.internshipApplications).values({
      id: ids.application,
      userId,
      company: 'Company',
      roleTitle: 'Intern',
      roleTrack: 'SE',
      stage: 'applied',
      appliedOn: '2026-10-01',
      followUpDate: '2026-10-08',
    });
    const createdAt = new Date(`${TODAY}T05:00:00Z`);
    await db.insert(schema.interviewPractices).values({
      id: ids.interview,
      userId,
      date: TODAY,
      topicText: 'Topic',
      roleTrack: 'SE',
      type: 'mock',
      nextAction: 'Practise more',
      createdAt,
    });
    await db.insert(schema.englishPractices).values({
      id: ids.english,
      userId,
      date: TODAY,
      type: 'grammar',
      topic: 'Topic',
      durationMinutes: 10,
      createdAt,
    });
    await db.insert(schema.grammarMistakes).values({
      id: ids.mistake,
      userId,
      original: 'a',
      corrected: 'b',
      category: 'c',
    });
    await db.insert(schema.metricEntries).values({
      id: ids.weight,
      userId,
      date: TODAY,
      type: 'Body weight',
      unit: 'kg',
      value: 70,
    });
    await db.insert(schema.mealTemplates).values({ id: ids.meal, userId, name: 'Meal' });
    await db.insert(schema.timeBlocks).values({
      id: ids.block,
      userId,
      title: 'Block',
      category: 'Career',
      localStartTime: '09:00',
      localEndTime: '10:00',
      weekdayMask: '1000000',
      startDate: '2026-10-05',
    });
    await db.insert(schema.timeOffDays).values({
      id: ids.timeOff,
      userId,
      date: TODAY,
      type: 'Travel',
      allDay: true,
    });
    await db.insert(schema.timeBlockExceptions).values({
      userId,
      blockId: ids.block,
      occurrenceDate: '2026-10-05',
      status: 'completed',
    });
    await db.insert(schema.subjects).values({ id: ids.subject, userId, slot: 1, name: 'Subject' });
    await db
      .insert(schema.subjectTopics)
      .values({ id: ids.topic, userId, subjectId: ids.subject, title: 'Topic' });
    await db
      .insert(schema.subjectAssessments)
      .values({ id: ids.assessment, userId, subjectId: ids.subject, title: 'Exam' });
    await db
      .insert(schema.milestoneCriteria)
      .values({ id: ids.criterion, userId, taskId: ids.milestone, title: 'Tested' });
  }, 120_000);
  afterAll(async () => {
    delete process.env.LIFEOS_TEST_NOW;
    await database?.client.close();
  });

  it('covers every exported action', () => {
    const modules = [
      applications,
      entries,
      goals,
      habits,
      notes,
      nutrition,
      planning,
      practice,
      priorities,
      projects,
      schedule,
      settings,
      study,
      tasks,
      templates,
      weights,
    ];
    const exported = modules.flatMap((module) => Object.keys(module)).sort();
    expect([...Object.keys(cases), ...withoutRecordId].sort()).toEqual(exported);
  });

  it.each(Object.keys(cases))('%s', async (name) => {
    const before = await snapshot();
    const result = await cases[name]();
    expect(result.success).toBeFalsy();
    // The message must be about the missing record, not about badly filled fields.
    expect(result.error).toMatch(/not found|unavailable|not scheduled|already|only be|order/i);
    expect(await snapshot()).toEqual(before);
  });

  it('accepts the same ids from their owner', async () => {
    state.userId = 'owner';
    try {
      for (const name of [
        'editGoalAction',
        'editProjectAction',
        'updateHabitAction',
        'toggleEntryAction',
        'saveApplicationAction',
        'changeApplicationStageAction',
        'toggleTaskOccurrenceAction',
        'toggleTaskChecklistItemAction',
        'editTaskAction',
        'managePriorityAction',
        'updateTaskAction',
        'updateInterviewPracticeAction',
        'updateEnglishPracticeAction',
        'saveCriterionAction',
        'changeWeightAction',
        'archiveHabitAction',
        'unarchiveHabitAction',
        'deleteHabitAction',
        'deleteApplicationAction',
        'deleteInterviewPracticeAction',
        'deleteEnglishPracticeAction',
      ]) {
        // updateHabitAction ends with Next's redirect, which is thrown on purpose.
        const result = await cases[name]().catch((error: { digest?: string }) => ({
          success: error.digest?.startsWith('NEXT_REDIRECT'),
          error: String(error),
        }));
        expect(result.success, `${name}: ${result.error}`).toBeTruthy();
      }
    } finally {
      state.userId = 'intruder';
    }
  });
});
