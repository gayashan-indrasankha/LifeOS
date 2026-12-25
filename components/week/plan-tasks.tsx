import { createTaskAction, planUnscheduledTaskAction } from '@/lib/actions/task-actions';
import { ActionForm } from '@/components/life/action-form';
import { TaskSearchSelect } from '@/components/life/task-search-select';

const formClass = 'grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_11rem_auto]';

/** Adds a new task to a day of the week, or gives an existing one a day. */
export function PlanTasks({
  start,
  end,
  defaultDay,
  unplanned,
}: {
  start: string;
  end: string;
  defaultDay: string;
  unplanned: { id: string; title: string }[];
}) {
  const day = (name: string) => (
    <label className="min-w-0 text-sm font-medium">
      Day
      <input
        type="date"
        name={name}
        required
        min={start}
        max={end}
        defaultValue={defaultDay}
        className="field mt-1.5"
      />
    </label>
  );
  return (
    <section aria-label="Plan tasks" className="rounded-2xl border bg-card p-4 sm:p-5">
      <ActionForm
        action={createTaskAction}
        submitLabel="Add task"
        showSuccess={false}
        className={formClass}
      >
        <input type="hidden" name="area" value="Personal Development" />
        <input type="hidden" name="priority" value="2" />
        <label className="min-w-0 text-sm font-medium">
          New task
          <input
            name="title"
            required
            maxLength={160}
            placeholder="What do you want to do?"
            className="field mt-1.5"
          />
        </label>
        {day('scheduledDate')}
      </ActionForm>
      {unplanned.length > 0 && (
        // The key closes the panel once its task has been planned.
        <details key={unplanned.length} className="mt-3">
          <summary className="inline-flex min-h-11 cursor-pointer list-none items-center rounded-lg text-sm font-semibold text-primary hover:underline sm:min-h-9 [&::-webkit-details-marker]:hidden">
            Plan an existing task ({unplanned.length})
          </summary>
          <ActionForm
            action={planUnscheduledTaskAction}
            submitLabel="Add to week"
            showSuccess={false}
            className={`mt-2 ${formClass}`}
          >
            <TaskSearchSelect tasks={unplanned} />
            {day('date')}
          </ActionForm>
        </details>
      )}
    </section>
  );
}
