import { isFixedOccurrence, type DatedHabit } from '@/lib/analytics/habit-month-progress';
import { pipelineSummary, weightTrend } from '@/lib/evidence/summary';
import { LIFE_AREAS, normalizeLifeArea } from '@/lib/life-areas';
import { isTaskFinished } from '@/lib/planning/task-recurrence';
import { addCalendarDays, weekdayIndex } from '@/lib/planning/time-blocks';
import { shortDate, toDateString, toZonedTime } from '@/lib/utils/date';
import type {
  goals,
  internshipApplications,
  metricEntries,
  milestoneReviews,
  projects,
  tasks,
  topicPractices,
} from '@/lib/db/schema';

export const REVIEW_DAYS = 30;
const BUCKET_DAYS = 6;

type Row<T extends { $inferSelect: unknown }, K extends keyof T['$inferSelect']> = Pick<
  T['$inferSelect'],
  K
>;

export interface MonthlyReviewData {
  timezone: string;
  weekStartsOn: number;
  goals: Row<
    typeof goals,
    'id' | 'title' | 'area' | 'status' | 'archivedAt' | 'priority' | 'targetUnit' | 'targetValue'
  >[];
  projects: Row<typeof projects, 'id' | 'goalId'>[];
  tasks: Row<
    typeof tasks,
    | 'id'
    | 'area'
    | 'status'
    | 'recurrence'
    | 'scheduledDate'
    | 'dueDate'
    | 'completedAt'
    | 'goalId'
    | 'projectId'
  >[];
  /** Finished days of repeating tasks. */
  taskCompletions: { taskId: string; date: string }[];
  habits: (DatedHabit & { id: string })[];
  habitEntries: { habitId: string; date: string; completed: boolean }[];
  study: Row<typeof topicPractices, 'date' | 'correct' | 'total'>[];
  interviews: { date: string }[];
  english: { date: string }[];
  applications: Row<typeof internshipApplications, 'stage' | 'appliedOn' | 'followUpDate'>[];
  portfolioReviews: Row<typeof milestoneReviews, 'state' | 'reviewedOn'>[];
  metrics: Row<typeof metricEntries, 'date' | 'type' | 'unit' | 'value'>[];
  journalDays: string[];
  /** Null when the user has not turned on the meal checklist. */
  meals: { status: string | null }[] | null;
}

export type MonthlyReview = ReturnType<typeof buildMonthlyReview>;
export type ReviewBucket = MonthlyReview['buckets'][number];

export interface NextStep {
  title: string;
  detail: string;
  href: string;
  cta: string;
  urgent?: boolean;
}

const percent = (done: number, planned: number) =>
  planned ? Math.round((done / planned) * 100) : null;

/** The first days that the page's queries must cover. */
export function monthlyReviewRange(today: string) {
  const start = addCalendarDays(today, -(REVIEW_DAYS - 1));
  return { start, previousStart: addCalendarDays(start, -REVIEW_DAYS) };
}

export function buildMonthlyReview(data: MonthlyReviewData, today: string) {
  const { start, previousStart } = monthlyReviewRange(today);
  const previousEnd = addCalendarDays(start, -1);
  const inMonth = (date: string | null): date is string =>
    date !== null && date >= start && date <= today;
  const inPreviousMonth = (date: string) => date >= previousStart && date <= previousEnd;

  const completions = finishedTasks(data);
  const finished = completions.filter(({ date }) => inMonth(date));
  const previousFinished = completions.filter(({ date }) => inPreviousMonth(date)).length;

  const habitTotals = habitCounter(data);
  const habits = habitTotals(start, today);
  const previousHabits = habitTotals(previousStart, previousEnd);

  const submitted = data.applications.filter((item) => inMonth(item.appliedOn));
  const reviewed = data.portfolioReviews.filter((item) => inMonth(item.reviewedOn));
  const evidenceDates = {
    study: data.study.map((item) => item.date).filter(inMonth),
    interviews: data.interviews.map((item) => item.date).filter(inMonth),
    english: data.english.map((item) => item.date).filter(inMonth),
    applications: submitted.map((item) => item.appliedOn!),
    portfolio: reviewed.map((item) => item.reviewedOn!),
  };

  const buckets = Array.from({ length: REVIEW_DAYS / BUCKET_DAYS }, (_, index) => {
    const from = addCalendarDays(start, index * BUCKET_DAYS);
    const to = addCalendarDays(from, BUCKET_DAYS - 1);
    const count = (dates: string[]) => dates.filter((date) => date >= from && date <= to).length;
    const habit = habitTotals(from, to);
    return {
      start: from,
      label: `${shortDate(from)}–${shortDate(to)}`,
      tasks: count(finished.map(({ date }) => date)),
      habitRate: percent(habit.done, habit.planned),
      evidence: {
        study: count(evidenceDates.study),
        interviews: count(evidenceDates.interviews),
        english: count(evidenceDates.english),
        applications: count(evidenceDates.applications),
        portfolio: count(evidenceDates.portfolio),
      },
    };
  });

  // Study practice and portfolio reviews have no entry form yet. They only
  // appear for accounts whose earlier data still holds some.
  const evidenceRows = [
    { label: 'Study', key: 'study' as const, optional: true },
    { label: 'Interviews', key: 'interviews' as const },
    { label: 'English', key: 'english' as const },
    { label: 'Applications', key: 'applications' as const },
    { label: 'Portfolio reviews', key: 'portfolio' as const, optional: true },
  ]
    .map((row) => ({ ...row, total: evidenceDates[row.key].length }))
    .filter((row) => !row.optional || row.total > 0);
  const evidenceTotal = evidenceRows.reduce((sum, row) => sum + row.total, 0);

  const scored = data.study.filter(
    (item) => inMonth(item.date) && item.total !== null && item.total > 0 && item.correct !== null,
  );
  const goalProgress = goalsInMotion(data, finished);
  const pipeline = pipelineSummary(data.applications, today);
  const portfolioNeedsWork = data.portfolioReviews.filter(
    (review) => review.state === 'needs_improvements',
  ).length;
  const habitRate = percent(habits.done, habits.planned);

  return {
    start,
    today,
    tasks: { finished: finished.length, previous: previousFinished },
    habits: {
      ...habits,
      rate: habitRate,
      previousRate: percent(previousHabits.done, previousHabits.planned),
      checkIns: data.habitEntries.filter((entry) => entry.completed && inMonth(entry.date)).length,
    },
    buckets,
    evidence: {
      rows: evidenceRows,
      total: evidenceTotal,
      activePeriods: buckets.filter((bucket) =>
        Object.values(bucket.evidence).some((count) => count > 0),
      ).length,
      scoredStudy: {
        correct: scored.reduce((sum, item) => sum + item.correct!, 0),
        total: scored.reduce((sum, item) => sum + item.total!, 0),
      },
      portfolioNeedsWork,
    },
    areas: finishedByArea(data, finished),
    goals: goalProgress,
    outcomes: {
      submitted: submitted.length,
      activeApplications: pipeline.active,
      portfolioAccepted: reviewed.filter((item) => item.state === 'meets_criteria').length,
      showPortfolio: data.portfolioReviews.length > 0,
      mealsFollowed: data.meals?.filter((meal) => meal.status === 'followed').length ?? null,
    },
    weight: {
      points: weightTrend(
        data.metrics
          .filter((item) => item.type === 'Body weight' && item.unit === 'kg' && inMonth(item.date))
          .map(({ date, value }) => ({ date, value })),
        data.weekStartsOn,
        null,
      ).daily,
      target:
        data.goals.find(
          (goal) =>
            isActive(goal) &&
            normalizeLifeArea(goal.area) === 'Fitness' &&
            goal.targetUnit === 'kg',
        )?.targetValue ?? null,
    },
    journalDays: data.journalDays.filter(inMonth).length,
    nextSteps: nextSteps({
      overdueFollowUps: pipeline.overdue,
      overdueTasks: data.tasks.filter(
        (task) =>
          // A repeating task's end date is where the series stops, not a deadline.
          task.recurrence === 'once' &&
          !isTaskFinished(task, today) &&
          (task.dueDate ?? task.scheduledDate ?? today) < today,
      ).length,
      habitRate,
      plannedHabitDays: habits.planned,
      portfolioNeedsWork,
      stalledGoals: goalProgress.filter((goal) => goal.linked > 0 && goal.finished === 0).length,
      needsCareerPractice:
        evidenceTotal === 0 && goalProgress.some((goal) => goal.area === 'Career'),
    }),
  };
}

const isActive = (goal: { status: string; archivedAt: Date | null }) =>
  goal.status === 'active' && !goal.archivedAt;

type Finished = { task: MonthlyReviewData['tasks'][number]; date: string };

/** One entry for each day a task was finished, for one-time and repeating tasks. */
function finishedTasks(data: MonthlyReviewData): Finished[] {
  const taskById = new Map(data.tasks.map((task) => [task.id, task]));
  const byKey = new Map<string, Finished>();
  for (const { taskId, date } of data.taskCompletions) {
    const task = taskById.get(taskId);
    if (task) byKey.set(`${taskId}:${date}`, { task, date });
  }
  for (const task of data.tasks)
    if (task.completedAt) {
      const date = toDateString(toZonedTime(task.completedAt, data.timezone));
      byKey.set(`${task.id}:${date}`, { task, date });
    }
  return [...byKey.values()];
}

/** Counts planned habit days, and how many of them were completed, in a date range. */
function habitCounter(data: MonthlyReviewData) {
  const completed = new Set(
    data.habitEntries
      .filter((entry) => entry.completed)
      .map((entry) => `${entry.habitId}:${entry.date}`),
  );
  return (from: string, to: string) => {
    let done = 0;
    let planned = 0;
    for (let date = from; date <= to; date = addCalendarDays(date, 1)) {
      const weekday = (weekdayIndex(date) + 1) % 7;
      for (const habit of data.habits) {
        if (!isFixedOccurrence(habit, date, weekday)) continue;
        planned++;
        if (completed.has(`${habit.id}:${date}`)) done++;
      }
    }
    return { done, planned };
  };
}

function goalsInMotion(data: MonthlyReviewData, finished: Finished[]) {
  const projectGoal = new Map(data.projects.map((project) => [project.id, project.goalId]));
  const goalOf = (task: Finished['task']) =>
    task.goalId ?? (task.projectId ? projectGoal.get(task.projectId) : null);
  return data.goals
    .filter(isActive)
    .map((goal) => ({
      id: goal.id,
      title: goal.title,
      area: normalizeLifeArea(goal.area),
      priority: goal.priority,
      linked: data.tasks.filter((task) => task.status !== 'cancelled' && goalOf(task) === goal.id)
        .length,
      finished: finished.filter(({ task }) => goalOf(task) === goal.id).length,
    }))
    .sort((first, second) => second.finished - first.finished || first.priority - second.priority);
}

function finishedByArea(data: MonthlyReviewData, finished: Finished[]) {
  const tracked = new Set<string>();
  for (const goal of data.goals) if (!goal.archivedAt) tracked.add(normalizeLifeArea(goal.area));
  for (const task of data.tasks)
    if (task.status !== 'cancelled') tracked.add(normalizeLifeArea(task.area));
  const known: readonly string[] = LIFE_AREAS;
  return [
    ...known.filter((area) => tracked.has(area)),
    ...[...tracked].filter((area) => !known.includes(area)).sort(),
  ].map((area) => ({
    area,
    count: finished.filter(({ task }) => normalizeLifeArea(task.area) === area).length,
  }));
}

function nextSteps(facts: {
  overdueFollowUps: number;
  overdueTasks: number;
  habitRate: number | null;
  plannedHabitDays: number;
  portfolioNeedsWork: number;
  stalledGoals: number;
  needsCareerPractice: boolean;
}): NextStep[] {
  const count = (value: number, one: string, many: string) =>
    `${value} ${value === 1 ? one : many}`;
  const steps: NextStep[] = [];
  if (facts.overdueFollowUps)
    steps.push({
      title: 'Follow up on applications',
      detail: `${count(facts.overdueFollowUps, 'follow-up date has', 'follow-up dates have')} passed.`,
      href: '/goals/evidence#applications',
      cta: 'Open applications',
      urgent: true,
    });
  if (facts.overdueTasks)
    steps.push({
      title: 'Replan overdue tasks',
      detail: `${count(facts.overdueTasks, 'unfinished task is', 'unfinished tasks are')} past the planned day.`,
      href: '/goals?view=tasks',
      cta: 'Open tasks',
      urgent: true,
    });
  if (facts.habitRate !== null && facts.plannedHabitDays >= 8 && facts.habitRate < 60)
    steps.push({
      title: 'Make habits easier to keep',
      detail: `${facts.habitRate}% of planned habit days were completed. Review the schedule or goal.`,
      href: '/habits',
      cta: 'Open habits',
    });
  if (facts.portfolioNeedsWork)
    steps.push({
      title: 'Review portfolio feedback',
      detail: `${count(facts.portfolioNeedsWork, 'review needs', 'reviews need')} improvements.`,
      href: '/goals?view=projects',
      cta: 'Open projects',
    });
  if (facts.stalledGoals)
    steps.push({
      title: 'Choose a next step for a goal',
      detail: `${count(facts.stalledGoals, 'active goal has', 'active goals have')} linked tasks but none finished this month.`,
      href: '/goals?view=goals',
      cta: 'Open goals',
    });
  if (facts.needsCareerPractice)
    steps.push({
      title: 'Record career practice',
      detail: 'No career evidence was saved in the past 30 days.',
      href: '/goals/evidence',
      cta: 'Open evidence',
    });
  if (!steps.length)
    steps.push({
      title: 'Plan the next month',
      detail: 'Turn what you noticed into a few tasks linked to your goals or projects.',
      href: '/goals?view=tasks',
      cta: 'Add tasks',
    });
  return steps.slice(0, 3);
}
