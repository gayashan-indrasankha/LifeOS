import { WeekTaskItem, type DayTask } from '@/components/life/week-task-item';
import { formatDay } from '@/components/shared/format-day';

/** One day of the week with its tasks. */
export function WeekDay({
  date,
  today,
  tasks,
  checklistDoneByDate,
}: {
  date: string;
  today: string;
  tasks: DayTask[];
  checklistDoneByDate: Record<string, string[]>;
}) {
  const done = tasks.filter((task) => task.status === 'done').length;
  const isToday = date === today;
  return (
    <article
      className={`grid sm:grid-cols-[9.5rem_minmax(0,1fr)] ${isToday ? 'bg-primary/5' : ''}`}
    >
      <header className="flex items-baseline justify-between gap-2 px-4 pt-3.5 sm:flex-col sm:justify-start sm:gap-1 sm:px-5 sm:py-4">
        <h2 className={`text-sm font-semibold ${isToday ? 'text-primary' : ''}`}>
          {formatDay(date)}
        </h2>
        <p className="text-xs text-muted-foreground">
          {isToday && <span className="font-semibold text-primary">Today</span>}
          {isToday && tasks.length > 0 && ' · '}
          {tasks.length > 0 && `${done} of ${tasks.length} done`}
        </p>
      </header>
      {tasks.length ? (
        <ul className="min-w-0 divide-y sm:border-l">
          {tasks.map((task) => (
            <WeekTaskItem
              key={task.id}
              task={task}
              date={date}
              today={today}
              dailyDoneIds={checklistDoneByDate[`${task.id}:${date}`] ?? []}
            />
          ))}
        </ul>
      ) : (
        <p className="px-4 pb-3.5 pt-1 text-sm text-muted-foreground sm:border-l sm:px-5 sm:py-4">
          Nothing planned
        </p>
      )}
    </article>
  );
}
