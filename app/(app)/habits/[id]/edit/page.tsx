import { requireUser } from '@/lib/auth/session';
import { notFound } from 'next/navigation';
import { habitRuleOn } from '@/lib/analytics/habit-month-progress';
import { getHabitByIdAndUser } from '@/lib/dal/habits';
import { getUserSettings } from '@/lib/dal/user-settings';
import { getTodayInTimezone, shortDate, toDateString } from '@/lib/utils/date';
import { updateHabitAction } from '@/lib/actions/habit-actions';
import { HabitForm } from '@/components/habits/habit-form';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';

export const metadata = { title: 'Edit habit' };

interface EditHabitPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditHabitPage({ params }: EditHabitPageProps) {
  const user = await requireUser();

  const { id } = await params;
  const habit = await getHabitByIdAndUser(id, user.id);
  if (!habit) notFound();
  const today = toDateString(getTodayInTimezone((await getUserSettings(user.id)).timezone));
  // The habit row holds the latest planned schedule, which may not have started yet.
  const current = habitRuleOn(habit, today) ?? habit;
  const planned = habit.scheduleRevisions
    .filter((revision) => revision.effectiveDate > today)
    .sort((first, second) => first.effectiveDate.localeCompare(second.effectiveDate))[0];

  // Bind the habit ID into the action
  const boundAction = updateHabitAction.bind(null, habit.id);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/habits" aria-label="Back to habits">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Edit habit</h1>
          <p className="text-sm text-muted-foreground">Update habit details</p>
        </div>
      </div>

      {planned && (
        <p className="rounded-xl border bg-muted/40 p-4 text-sm">
          A different schedule is planned from {shortDate(planned.effectiveDate)}. It stays planned
          unless you change the schedule or dates here.
        </p>
      )}

      <HabitForm
        action={boundAction}
        defaultValues={{
          name: habit.name,
          description: habit.description ?? '',
          icon: habit.icon ?? '',
          category: habit.category ?? '',
          monthlyTarget: habit.monthlyTarget,
          schedule: current.schedule,
          startDate: current.startDate,
          endDate: current.endDate ?? '',
        }}
        defaultStartDate={current.startDate}
        effectiveDateDefault={today}
      />
    </div>
  );
}
