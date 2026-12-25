import Link from 'next/link';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { requireUser } from '@/lib/auth/session';
import { getUserSettings } from '@/lib/dal/user-settings';
import { getTasks, getTaskCompletionKeys, getTaskChecklistDoneByDate } from '@/lib/dal/life';
import { taskOccurrences } from '@/lib/planning/task-recurrence';
import { getTodayInTimezone, toDateString } from '@/lib/utils/date';
import { weekStart } from '@/lib/analytics/habit-month-progress';
import { addCalendarDays } from '@/lib/planning/time-blocks';
import { calendarDate } from '@/lib/validations/common';
import { Disclosure } from '@/components/shared/disclosure';
import { formatDate, formatShortDay } from '@/components/shared/format-day';
import { PageHeader } from '@/components/shared/page-header';
import { ProgressBar } from '@/components/shared/progress-bar';
import { Button } from '@/components/ui/button';
import { PlanTasks } from '@/components/week/plan-tasks';
import { WeekDay } from '@/components/week/week-day';

export const metadata = { title: 'Week' };

export default async function WeekPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const user = await requireUser();
  const settings = await getUserSettings(user.id);
  const today = toDateString(getTodayInTimezone(settings.timezone));
  const requested = (await searchParams).date;
  const focused = requested && calendarDate.safeParse(requested).success ? requested : today;
  const start = weekStart(focused, settings.weekStartsOn);
  const end = addCalendarDays(start, 6);
  const dates = Array.from({ length: 7 }, (_, i) => addCalendarDays(start, i));
  const [tasks, completed, checklistDoneByDate] = await Promise.all([
    getTasks(user.id),
    getTaskCompletionKeys(user.id, start, end),
    getTaskChecklistDoneByDate(user.id, start, end),
  ]);
  const startDates = new Map(tasks.map((task) => [task.id, task.scheduledDate]));
  const weekTasks = taskOccurrences(tasks, start, end, completed, settings.timezone, today).sort(
    (a, b) =>
      Number(a.status === 'done') - Number(b.status === 'done') ||
      (a.dailyPriority ?? 9) - (b.dailyPriority ?? 9),
  );
  const done = weekTasks.filter((task) => task.status === 'done').length;
  const unplanned = tasks
    .filter(
      (task) =>
        task.recurrence === 'once' &&
        !task.scheduledDate &&
        ['todo', 'in_progress'].includes(task.status),
    )
    .map(({ id, title }) => ({ id, title }));
  const isCurrentWeek = dates.includes(today);
  const pastDates = isCurrentWeek ? dates.filter((date) => date < today) : [];
  const pastTasks = weekTasks.filter((task) => pastDates.includes(task.occurrenceDate));

  const renderDay = (date: string) => (
    <WeekDay
      key={date}
      date={date}
      today={today}
      tasks={weekTasks
        .filter((task) => task.occurrenceDate === date)
        .map((task) => ({
          id: task.id,
          title: task.title,
          area: task.area,
          status: task.status,
          recurrence: task.recurrence,
          checklist: task.checklist,
          checklistResetDaily: task.checklistResetDaily,
          // An occurrence carries its own day; the checklist needs the task's first day.
          scheduledDate: startDates.get(task.id) ?? null,
          dueDate: task.dueDate,
          carriedOver: task.carriedOver,
        }))}
      checklistDoneByDate={checklistDoneByDate}
    />
  );

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <PageHeader
        title="Your week"
        description={`${formatShortDay(start)} – ${formatDate(end)}${
          weekTasks.length ? ` · ${done} of ${weekTasks.length} tasks done` : ''
        }`}
      >
        <nav aria-label="Weeks" className="flex items-center gap-2">
          <Button asChild variant="outline" size="icon">
            <Link href={`/week?date=${addCalendarDays(start, -7)}`} aria-label="Previous week">
              <ArrowLeft aria-hidden="true" className="size-4" />
            </Link>
          </Button>
          <Button asChild variant="outline" className="flex-1 sm:flex-none">
            <Link href="/week" aria-current={isCurrentWeek ? 'page' : undefined}>
              This week
            </Link>
          </Button>
          <Button asChild variant="outline" size="icon">
            <Link href={`/week?date=${addCalendarDays(start, 7)}`} aria-label="Next week">
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </Button>
        </nav>
      </PageHeader>
      {weekTasks.length > 0 && (
        <ProgressBar label="Weekly tasks completed" value={done} max={weekTasks.length} />
      )}
      <PlanTasks start={start} end={end} defaultDay={focused} unplanned={unplanned} />
      <section aria-label="Tasks by day" className="space-y-3">
        {pastDates.length > 0 && (
          <Disclosure
            summary="Earlier this week"
            count={
              pastTasks.length
                ? `${pastTasks.filter((task) => task.status === 'done').length} of ${pastTasks.length} done`
                : 'Nothing planned'
            }
          >
            <div className="divide-y overflow-hidden rounded-b-2xl">{pastDates.map(renderDay)}</div>
          </Disclosure>
        )}
        <div className="divide-y overflow-hidden rounded-2xl border bg-card">
          {dates.filter((date) => !pastDates.includes(date)).map(renderDay)}
        </div>
      </section>
    </div>
  );
}
