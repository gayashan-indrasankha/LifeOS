import { describe, expect, it } from 'vitest';
import {
  buildMonthlyReview,
  monthlyReviewRange,
  type MonthlyReviewData,
} from '@/lib/analytics/monthly-review';

const TODAY = '2026-10-30';

const empty: MonthlyReviewData = {
  timezone: 'UTC',
  weekStartsOn: 1,
  goals: [],
  projects: [],
  tasks: [],
  taskCompletions: [],
  habits: [],
  habitEntries: [],
  study: [],
  interviews: [],
  english: [],
  applications: [],
  portfolioReviews: [],
  metrics: [],
  journalDays: [],
  meals: null,
};
const task = (id: string, values: Partial<MonthlyReviewData['tasks'][number]> = {}) => ({
  id,
  area: 'Career',
  status: 'todo',
  recurrence: 'once',
  scheduledDate: null,
  dueDate: null,
  completedAt: null,
  goalId: null,
  projectId: null,
  ...values,
});
const goal = (id: string, values: Partial<MonthlyReviewData['goals'][number]> = {}) => ({
  id,
  title: id,
  area: 'Career',
  status: 'active',
  archivedAt: null,
  priority: 2,
  targetUnit: null,
  targetValue: null,
  ...values,
});
const build = (data: Partial<MonthlyReviewData>) =>
  buildMonthlyReview({ ...empty, ...data }, TODAY);
const titles = (data: Partial<MonthlyReviewData>) =>
  build(data).nextSteps.map((step) => step.title);

describe('monthly review', () => {
  it('covers thirty days including today, and the thirty before', () => {
    expect(monthlyReviewRange(TODAY)).toEqual({ start: '2026-10-01', previousStart: '2026-09-01' });
    const { buckets } = build({});
    expect(buckets).toHaveLength(5);
    expect(buckets[0].start).toBe('2026-10-01');
    expect(buckets[4].label).toBe('Oct 25–Oct 30');
  });

  it('counts each finished day of a repeating task as well as one-time tasks', () => {
    const review = build({
      tasks: [
        task('daily', { recurrence: 'daily', scheduledDate: '2026-09-01', dueDate: '2026-12-01' }),
        task('once', { status: 'done', completedAt: new Date('2026-10-02T09:00:00Z') }),
      ],
      taskCompletions: [
        { taskId: 'daily', date: '2026-09-20' },
        { taskId: 'daily', date: '2026-10-01' },
        { taskId: 'daily', date: '2026-10-30' },
        { taskId: 'removed', date: '2026-10-30' },
      ],
    });
    expect(review.tasks).toEqual({ finished: 3, previous: 1 });
    expect(review.buckets.map((bucket) => bucket.tasks)).toEqual([2, 0, 0, 0, 1]);
    expect(review.areas).toEqual([{ area: 'Career', count: 3 }]);
  });

  it('counts a task once when both records describe the same day', () => {
    const review = build({
      tasks: [task('once', { status: 'done', completedAt: new Date('2026-10-02T09:00:00Z') })],
      taskCompletions: [{ taskId: 'once', date: '2026-10-02' }],
    });
    expect(review.tasks.finished).toBe(1);
  });

  it('uses the calendar day of the user for a completion near midnight', () => {
    const tasks = [task('late', { status: 'done', completedAt: new Date('2026-09-30T20:00:00Z') })];
    expect(build({ tasks }).tasks).toEqual({ finished: 0, previous: 1 });
    expect(build({ tasks, timezone: 'Asia/Colombo' }).tasks).toEqual({ finished: 1, previous: 0 });
  });

  it('compares planned habit days with completed ones', () => {
    const review = build({
      habits: [{ id: 'gym', schedule: 'custom:1000000', startDate: '2026-10-01' }],
      habitEntries: [
        { habitId: 'gym', date: '2026-10-05', completed: true },
        // Not a Monday: a check-in, but not a planned day.
        { habitId: 'gym', date: '2026-10-06', completed: true },
        { habitId: 'gym', date: '2026-10-12', completed: false },
      ],
    });
    expect(review.habits).toEqual({
      done: 1,
      planned: 4,
      rate: 25,
      previousRate: null,
      checkIns: 2,
    });
  });

  it('does not call a finished series or a task planned for later overdue', () => {
    expect(
      titles({
        tasks: [
          task('series', {
            recurrence: 'daily',
            scheduledDate: '2026-10-01',
            dueDate: '2026-10-10',
          }),
          task('later', { scheduledDate: '2026-10-28', dueDate: '2026-11-02' }),
          task('closed', { status: 'cancelled', scheduledDate: '2026-10-01' }),
        ],
      }),
    ).toEqual(['Plan the next month']);
    expect(titles({ tasks: [task('late', { scheduledDate: '2026-10-20' })] })).toContain(
      'Replan overdue tasks',
    );
  });

  it('hides study and portfolio rows unless the account has such records', () => {
    const labels = (data: Partial<MonthlyReviewData>) =>
      build(data).evidence.rows.map((row) => row.label);
    expect(labels({})).toEqual(['Interviews', 'English', 'Applications']);
    const old = {
      study: [{ date: '2026-10-03', correct: 4, total: 5 }],
      portfolioReviews: [{ state: 'needs_improvements', reviewedOn: '2026-10-04' }],
    };
    expect(labels(old)).toEqual([
      'Study',
      'Interviews',
      'English',
      'Applications',
      'Portfolio reviews',
    ]);
    expect(build(old).evidence).toMatchObject({
      total: 2,
      activePeriods: 1,
      scoredStudy: { correct: 4, total: 5 },
      portfolioNeedsWork: 1,
    });
  });

  it('counts progress for a goal through its projects', () => {
    const review = build({
      goals: [goal('idle', { priority: 1 }), goal('moving'), goal('paused', { status: 'paused' })],
      projects: [{ id: 'project', goalId: 'moving' }],
      tasks: [
        task('a', {
          projectId: 'project',
          status: 'done',
          completedAt: new Date('2026-10-12T09:00:00Z'),
        }),
        task('b', { goalId: 'idle' }),
      ],
      english: [{ date: '2026-10-12' }],
    });
    expect(review.goals.map(({ id, linked, finished }) => [id, linked, finished])).toEqual([
      ['moving', 1, 1],
      ['idle', 1, 0],
    ]);
    expect(review.nextSteps.map((step) => step.title)).toEqual(['Choose a next step for a goal']);
  });

  it('asks for career evidence only from someone with a career goal', () => {
    expect(titles({ goals: [goal('career')] })).toEqual(['Record career practice']);
    expect(titles({ goals: [goal('health', { area: 'Fitness' })] })).toEqual([
      'Plan the next month',
    ]);
  });

  it('shows the three most urgent steps', () => {
    const steps = build({
      applications: [{ stage: 'applied', appliedOn: '2026-08-01', followUpDate: '2026-10-01' }],
      tasks: [task('late', { scheduledDate: '2026-10-20' })],
      habits: [{ id: 'read', schedule: 'daily', startDate: '2026-10-01' }],
      portfolioReviews: [{ state: 'needs_improvements', reviewedOn: null }],
    }).nextSteps;
    expect(steps.map((step) => step.title)).toEqual([
      'Follow up on applications',
      'Replan overdue tasks',
      'Make habits easier to keep',
    ]);
    expect(steps[0].detail).toBe('1 follow-up date has passed.');
  });

  it('reads the weight target from an active fitness goal', () => {
    const { weight } = build({
      goals: [goal('weight', { area: 'Fitness', targetUnit: 'kg', targetValue: 70 })],
      metrics: [
        { date: '2026-10-02', type: 'Body weight', unit: 'kg', value: 72 },
        { date: '2026-10-02', type: 'Body weight', unit: 'kg', value: 74 },
        { date: '2026-10-03', type: 'Sleep', unit: 'h', value: 7 },
      ],
    });
    expect(weight.target).toBe(70);
    expect(weight.points).toMatchObject([{ date: '2026-10-02', value: 73 }]);
  });
});
