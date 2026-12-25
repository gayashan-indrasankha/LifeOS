import Link from 'next/link';
import { TodayHabit } from '@/components/life/today-habit';

export type HabitItem = { id: string; name: string; completed: boolean; detail?: string };

export function HabitList({ date, habits }: { date: string; habits: HabitItem[] }) {
  return (
    <section id="today-habits" className="scroll-mt-24 rounded-2xl border bg-card">
      <header className="flex items-baseline justify-between gap-3 border-b px-4 py-3.5">
        <h2 className="text-base font-semibold">Habits</h2>
        {habits.length > 0 && (
          <p className="text-sm tabular-nums text-muted-foreground">
            {habits.filter((habit) => habit.completed).length} of {habits.length} done
          </p>
        )}
      </header>
      {habits.length ? (
        <ul className="divide-y">
          {habits.map((habit) => (
            <TodayHabit
              // A saved change can reorder the list; the key resets the box to the saved state.
              key={`${habit.id}:${habit.completed}`}
              id={habit.id}
              name={habit.name}
              date={date}
              completed={habit.completed}
              detail={habit.detail}
            />
          ))}
        </ul>
      ) : (
        <p className="px-4 py-4 text-sm text-muted-foreground">
          No habits to check off today.{' '}
          <Link href="/habits/new" className="font-semibold text-primary hover:underline">
            Add a habit
          </Link>
        </p>
      )}
    </section>
  );
}
