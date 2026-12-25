import { HabitForm } from '@/components/habits/habit-form';
import { createHabitAction } from '@/lib/actions/habit-actions';
import { requireUser } from '@/lib/auth/session';
import { getUserSettings } from '@/lib/dal/user-settings';
import { getTodayInTimezone, toDateString } from '@/lib/utils/date';
import { PageHeader } from '@/components/shared/page-header';

export const metadata = { title: 'New habit' };

export default async function NewHabitPage() {
  const user = await requireUser();
  const settings = await getUserSettings(user.id);
  const today = toDateString(getTodayInTimezone(settings.timezone));

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title="New habit" description="Choose something small enough to repeat." />
      <HabitForm action={createHabitAction} defaultStartDate={today} />
    </div>
  );
}
