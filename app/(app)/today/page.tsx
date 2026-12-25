import Link from 'next/link';
import { format } from 'date-fns';
import { requireUser } from '@/lib/auth/session';
import { getUserSettings } from '@/lib/dal/user-settings';
import {
  getTasks,
  getDayPlan,
  getProjects,
  getTaskCompletionKeys,
  getTaskChecklistDoneByDate,
} from '@/lib/dal/life';
import { taskOccurrences } from '@/lib/planning/task-recurrence';
import { getActiveHabitsByUser } from '@/lib/dal/habits';
import { getEntriesByUserAndDateRange } from '@/lib/dal/habit-entries';
import { getNoteByUserAndDate } from '@/lib/dal/notes';
import { getTodayInTimezone, toDateString } from '@/lib/utils/date';
import {
  isFlexibleHabitOn,
  isFixedOccurrence,
  weekStart,
  weeklyQuotaAttainment,
} from '@/lib/analytics/habit-month-progress';
import { addCalendarDays } from '@/lib/planning/time-blocks';
import { focusedDayTasks } from '@/lib/planning/today-focus';
import { PriorityPanel } from '@/components/life/priority-panel';
import { WeekTaskItem } from '@/components/life/week-task-item';
import { DayModeControl } from '@/components/life/day-mode-control';
import { FinishDay } from '@/components/today/finish-day';
import { HabitList } from '@/components/today/habit-list';
import { NextAction } from '@/components/today/next-action';
import { WeightCard } from '@/components/today/weight-card';
import { formatDay } from '@/components/shared/format-day';
import { PageHeader } from '@/components/shared/page-header';
import { MealChecklist } from '@/components/nutrition/meal-checklist';
import { getMealLogs, getMealTemplates } from '@/lib/dal/nutrition';
import { mealWeekSummary, type MealStatus } from '@/lib/nutrition/summary';
import { and, asc, desc, eq, lte, notInArray } from 'drizzle-orm';
import { db } from '@/lib/db';
import { internshipApplications, metricEntries } from '@/lib/db/schema';

export const metadata = { title: 'Today' };

export default async function TodayPage({
  searchParams,
}: {
  searchParams: Promise<{ finish?: string }>;
}) {
  const user = await requireUser();
  const settings = await getUserSettings(user.id);
  const now = getTodayInTimezone(settings.timezone);
  const date = toDateString(now);
  const tomorrow = addCalendarDays(date, 1);
  const params = await searchParams;
  const start = weekStart(date, settings.weekStartsOn);
  const [
    allTasks,
    dayPlan,
    habits,
    entries,
    note,
    projects,
    followUps,
    meals,
    mealLogs,
    weights,
    completedTasks,
    dailyChecklistDoneByDate,
  ] = await Promise.all([
    getTasks(user.id),
    getDayPlan(user.id, date),
    getActiveHabitsByUser(user.id),
    getEntriesByUserAndDateRange(user.id, start, addCalendarDays(start, 6)),
    getNoteByUserAndDate(user.id, date),
    getProjects(user.id),
    db
      .select()
      .from(internshipApplications)
      .where(
        and(
          eq(internshipApplications.userId, user.id),
          lte(internshipApplications.followUpDate, date),
          notInArray(internshipApplications.stage, ['saved', 'rejected', 'withdrawn', 'offer']),
        ),
      )
      .orderBy(asc(internshipApplications.followUpDate))
      .limit(1),
    getMealTemplates(user.id),
    getMealLogs(user.id, start, addCalendarDays(start, 6)),
    db
      .select()
      .from(metricEntries)
      .where(
        and(
          eq(metricEntries.userId, user.id),
          eq(metricEntries.type, 'Body weight'),
          eq(metricEntries.unit, 'kg'),
          lte(metricEntries.date, date),
        ),
      )
      .orderBy(desc(metricEntries.date), desc(metricEntries.createdAt))
      .limit(1),
    getTaskCompletionKeys(user.id, date, date),
    getTaskChecklistDoneByDate(user.id, date, date),
  ]);
  const todayOccurrences = taskOccurrences(
    allTasks,
    date,
    date,
    completedTasks,
    settings.timezone,
    date,
  );
  const mode = dayPlan?.mode === 'minimum' || dayPlan?.mode === 'reduced' ? dayPlan.mode : 'normal';
  const selected = allTasks
    .filter((task) => task.scheduledDate === date && task.dailyPriority)
    .sort((a, b) => (a.dailyPriority ?? 9) - (b.dailyPriority ?? 9))
    .slice(0, 3);
  const selectedIds = new Set(selected.map((task) => task.id));
  const otherTodayTasks = todayOccurrences
    .filter(
      (task) =>
        task.scheduledDate === date && task.status !== 'cancelled' && !selectedIds.has(task.id),
    )
    .sort(
      (a, b) =>
        Number(a.status === 'done') - Number(b.status === 'done') || a.title.localeCompare(b.title),
    );
  const otherOpenCount = otherTodayTasks.filter((task) => task.status !== 'done').length;
  const backlog = allTasks.filter(
    (task) =>
      task.status !== 'done' &&
      task.status !== 'cancelled' &&
      task.recurrence === 'once' &&
      !selected.some((item) => item.id === task.id),
  );
  const projectNames = new Map(projects.map((project) => [project.id, project.name]));
  const toChoice = (task: (typeof allTasks)[number]) => ({
    id: task.id,
    title: task.title,
    area: task.area,
    projectId: task.projectId,
    projectName: (task.projectId && projectNames.get(task.projectId)) || null,
    dueDate: task.dueDate,
    scheduledDate: task.scheduledDate,
  });
  const tomorrowSelected = allTasks
    .filter((task) => task.scheduledDate === tomorrow && task.dailyPriority)
    .sort((a, b) => (a.dailyPriority ?? 9) - (b.dailyPriority ?? 9));
  const visibleTasks = focusedDayTasks(selected, mode);
  const nextTask = visibleTasks.find((task) => !['done', 'cancelled'].includes(task.status));
  const hasHiddenWork = selected.some(
    (task) => !['done', 'cancelled'].includes(task.status) && !visibleTasks.includes(task),
  );
  const urgentTasks = allTasks.filter(
    (task) =>
      task.dueDate &&
      task.dueDate <= addCalendarDays(date, 1) &&
      !['done', 'cancelled'].includes(task.status),
  );
  const completionSet = new Set(
    entries.filter((item) => item.completed).map((item) => `${item.habitId}:${item.date}`),
  );
  const weekday = now.getDay();
  const fixedHabits = habits.filter((habit) => isFixedOccurrence(habit, date, weekday));
  const weeklyHabits = habits.filter((habit) => isFlexibleHabitOn(habit, date));
  const habitItems = [...fixedHabits, ...weeklyHabits]
    .map((habit) => {
      const completedDates = new Set(
        entries
          .filter((item) => item.habitId === habit.id && item.completed)
          .map((item) => item.date),
      );
      const isWeekly = weeklyHabits.some((item) => item.id === habit.id);
      const quota = isWeekly
        ? weeklyQuotaAttainment(habit, date, completedDates, date, settings.weekStartsOn)
        : null;
      return {
        id: habit.id,
        name: habit.name,
        completed: completionSet.has(`${habit.id}:${date}`),
        detail: quota ? `${quota.completed} of ${quota.goal} this week` : undefined,
      };
    })
    .sort((a, b) => Number(a.completed) - Number(b.completed));
  const openSelected = selected.filter((task) => !['done', 'cancelled'].includes(task.status));
  const startDates = new Map(allTasks.map((task) => [task.id, task.scheduledDate]));

  return (
    <div className="space-y-5">
      <PageHeader title="Today" description={format(now, 'EEEE, MMMM d, yyyy')} />
      <NextAction
        task={nextTask}
        habit={habitItems.find((item) => !item.completed)?.name}
        focusCount={selected.length}
        otherCount={otherTodayTasks.length}
        otherOpenCount={otherOpenCount}
      />
      {followUps.map((item) => (
        <p key={item.id} className="rounded-2xl border bg-card px-4 py-3 text-sm sm:px-5">
          Follow up with{' '}
          <Link
            href="/goals/evidence?tab=applications"
            className="font-semibold text-primary hover:underline"
          >
            {item.company}
          </Link>
          <span className="text-muted-foreground">
            {' '}
            · due {formatDay(item.followUpDate!, date).toLowerCase()}
          </span>
        </p>
      ))}
      {mode !== 'normal' && urgentTasks.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Due soon:{' '}
          {urgentTasks.map((task, index) => (
            <span key={task.id}>
              {index > 0 ? ', ' : ''}
              <Link href={`/goals#task-${task.id}`} className="text-primary hover:underline">
                {task.title}
              </Link>
            </span>
          ))}
        </p>
      )}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem] lg:grid-rows-[auto_1fr]">
        <div className="min-w-0 space-y-5">
          <div id="today-priorities" className="scroll-mt-24">
            <PriorityPanel
              date={date}
              mode={mode}
              selected={selected}
              choices={backlog.map(toChoice)}
              dailyChecklistDoneByDate={dailyChecklistDoneByDate}
            />
          </div>
          {(openSelected.length > 1 || mode !== 'normal') && (
            <DayModeControl
              key={date}
              date={date}
              initialMode={mode}
              hasHiddenWork={hasHiddenWork}
            />
          )}
          {otherTodayTasks.length > 0 && (
            <section id="today-other-tasks" className="rounded-2xl border bg-card">
              <header className="flex items-baseline justify-between gap-3 border-b px-4 py-3.5 sm:px-5">
                <h2 className="text-base font-semibold">Other tasks</h2>
                <p className="text-sm tabular-nums text-muted-foreground">
                  {otherOpenCount ? `${otherOpenCount} to do` : 'All done'}
                </p>
              </header>
              <ul className="divide-y">
                {otherTodayTasks.map((task) => (
                  <WeekTaskItem
                    key={task.id}
                    task={{
                      id: task.id,
                      title: task.title,
                      area: task.area,
                      status: task.status,
                      recurrence: task.recurrence,
                      checklist: task.checklist,
                      checklistResetDaily: task.checklistResetDaily,
                      // An occurrence carries its own day; the checklist needs the first day.
                      scheduledDate: startDates.get(task.id) ?? null,
                      dueDate: task.dueDate,
                      carriedOver: task.carriedOver,
                    }}
                    date={date}
                    today={date}
                    dailyDoneIds={dailyChecklistDoneByDate[`${task.id}:${date}`] ?? []}
                  />
                ))}
              </ul>
            </section>
          )}
        </div>
        <div className="min-w-0 space-y-5 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <HabitList date={date} habits={habitItems} />
          <WeightCard date={date} latest={weights[0] ?? null} />
        </div>
        <div className="min-w-0 space-y-5">
          {settings.nutritionEnabled && (
            <MealChecklist
              key={date}
              date={date}
              meals={meals.filter(
                (meal) =>
                  meal.active ||
                  mealLogs.some((log) => log.mealId === meal.id && log.date === date),
              )}
              initialStatuses={Object.fromEntries(
                mealLogs
                  .filter((log) => log.date === date && log.status != null)
                  .map((log) => [log.mealId, log.status as MealStatus]),
              )}
              initialActuals={Object.fromEntries(
                mealLogs
                  .filter((log) => log.date === date)
                  .map((log) => [
                    log.mealId,
                    {
                      actualCalories: log.actualCalories,
                      actualProtein: log.actualProtein,
                      actualCarbs: log.actualCarbs,
                      actualFat: log.actualFat,
                    },
                  ]),
              )}
              summary={mealWeekSummary(
                mealLogs.map((log) => ({
                  date: log.date,
                  status: log.status as MealStatus | null,
                })),
                start,
                date,
              )}
            />
          )}
          <FinishDay
            open={params.finish === '1'}
            date={date}
            note={note?.content ?? ''}
            stillOpen={openSelected.map((task) => task.title)}
            tomorrow={tomorrow}
            tomorrowTasks={tomorrowSelected}
            tomorrowChoices={allTasks
              .filter(
                (task) =>
                  !['done', 'cancelled'].includes(task.status) &&
                  task.recurrence === 'once' &&
                  !tomorrowSelected.includes(task),
              )
              .map(toChoice)}
          />
        </div>
      </div>
    </div>
  );
}
