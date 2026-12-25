import Link from 'next/link';
import { ChevronDown } from 'lucide-react';
import type { tasks } from '@/lib/db/schema';
import { managePriorityAction } from '@/lib/actions/priority-actions';
import { updateTaskAction } from '@/lib/actions/task-actions';
import { focusedDayTasks } from '@/lib/planning/today-focus';
import { ActionForm } from './action-form';
import { PriorityPicker, type BacklogChoice } from './priority-picker';
import { TaskChecklist } from './task-checklist';
import { TaskToggle } from './task-toggle';

type Task = typeof tasks.$inferSelect;

const isClosed = (task: Task) => ['done', 'cancelled'].includes(task.status);
const taskHref = (task: Task) => `/goals${isClosed(task) ? '?show=finished' : ''}#task-${task.id}`;

/** Up to three tasks chosen for the day, in order. */
export function PriorityPanel({
  date,
  mode,
  selected,
  choices,
  dailyChecklistDoneByDate,
}: {
  date: string;
  mode: 'normal' | 'reduced' | 'minimum';
  selected: Task[];
  choices: BacklogChoice[];
  dailyChecklistDoneByDate: Record<string, string[]>;
}) {
  const slots = [1, 2, 3].map((rank) => selected.find((task) => task.dailyPriority === rank));
  const visibleIds = new Set(focusedDayTasks(selected, mode).map((task) => task.id));
  const hiddenTasks = selected.filter((task) => !visibleIds.has(task.id));
  const done = selected.filter((task) => task.status === 'done').length;

  return (
    <section className="rounded-2xl border bg-card">
      <header className="flex items-baseline justify-between gap-3 border-b px-4 py-3.5 sm:px-5">
        <h2 className="text-base font-semibold">Focus tasks</h2>
        {selected.length > 0 && (
          <p className="text-sm tabular-nums text-muted-foreground">
            {done} of {selected.length} done
          </p>
        )}
      </header>
      {visibleIds.size === 0 && (
        <p className="px-4 py-4 text-sm text-muted-foreground sm:px-5">
          {selected.length
            ? 'No focus tasks left to do. Your finished tasks are below.'
            : 'Choose up to three tasks that matter most today.'}
        </p>
      )}
      <ol className="divide-y">
        {slots.map((task, index) => (
          <li key={index} hidden={!task || !visibleIds.has(task.id)} className="px-4 py-3 sm:px-5">
            {task ? (
              <>
                <div className="flex min-h-11 items-center gap-3">
                  <TaskToggle id={task.id} title={task.title} done={task.status === 'done'} />
                  <div className="min-w-0 flex-1">
                    <h3
                      className={`break-words text-base font-semibold leading-snug ${task.status === 'done' ? 'text-muted-foreground line-through' : ''}`}
                    >
                      {task.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {task.area}
                      {task.status === 'in_progress' && ' · In progress'}
                    </p>
                  </div>
                  <span
                    aria-label={`Priority ${index + 1}`}
                    className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary"
                  >
                    {index + 1}
                  </span>
                </div>
                <div className="pl-8">
                  <TaskChecklist
                    task={task}
                    today={date}
                    dailyDoneIds={dailyChecklistDoneByDate[`${task.id}:${date}`] ?? []}
                  />
                  <TaskOptions task={task} date={date} index={index} slots={slots} />
                </div>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">Empty slot. Choose a task below.</p>
            )}
          </li>
        ))}
      </ol>
      {hiddenTasks.length > 0 && (
        <details className="border-t px-4 py-1.5 text-sm sm:px-5">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-primary">
            Other saved tasks ({hiddenTasks.length})
          </summary>
          <ul className="space-y-1 pb-3">
            {hiddenTasks.map((task) => (
              <li key={task.id}>
                <Link href={taskHref(task)} className="hover:underline">
                  {task.title}
                </Link>
                {task.status === 'done' && <span className="text-muted-foreground"> · Done</span>}
              </li>
            ))}
          </ul>
        </details>
      )}
      <div className="border-t p-4 sm:px-5">
        {choices.length > 0 ? (
          <PriorityPicker
            date={date}
            choices={choices}
            occupied={slots.map((task) => task?.title ?? null)}
          />
        ) : (
          <Link
            href="/goals"
            className="inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline sm:min-h-9"
          >
            {selected.length ? 'Manage all tasks' : 'Create your first task'}
          </Link>
        )}
      </div>
    </section>
  );
}

function TaskOptions({
  task,
  date,
  index,
  slots,
}: {
  task: Task;
  date: string;
  index: number;
  slots: (Task | undefined)[];
}) {
  const others = slots.flatMap((other, position) =>
    other && position !== index ? [{ ...other, rank: position + 1 }] : [],
  );
  return (
    <details className="group text-sm">
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1 rounded-md text-xs font-medium text-muted-foreground hover:text-foreground sm:min-h-8 [&::-webkit-details-marker]:hidden">
        Task options
        <ChevronDown
          aria-hidden="true"
          className="size-3.5 transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="grid gap-4 pb-2 pt-2 sm:grid-cols-2">
        <ActionForm
          action={updateTaskAction}
          submitLabel="Reschedule"
          buttonVariant="secondary"
          showSuccess={false}
          successToast="Task moved"
          className="flex flex-wrap items-end gap-2"
        >
          <input type="hidden" name="id" value={task.id} />
          <input type="hidden" name="status" value={task.status} />
          <label className="min-w-36 flex-1 font-medium">
            Move to
            <input
              type="date"
              name="scheduledDate"
              required
              defaultValue={date}
              className="field mt-1.5"
            />
          </label>
        </ActionForm>
        {others.length > 0 && (
          <ActionForm
            action={managePriorityAction}
            submitLabel="Swap tasks"
            buttonVariant="secondary"
            showSuccess={false}
            className="flex flex-wrap items-end gap-2"
          >
            <input type="hidden" name="id" value={task.id} />
            <input type="hidden" name="date" value={date} />
            <input type="hidden" name="operation" value="move" />
            <label className="min-w-36 flex-1 font-medium">
              Swap with
              <select name="rank" defaultValue={others[0].rank} className="field mt-1.5">
                {others.map((other) => (
                  <option key={other.id} value={other.rank}>
                    {other.rank}. {other.title}
                  </option>
                ))}
              </select>
            </label>
          </ActionForm>
        )}
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <ActionForm
            action={managePriorityAction}
            submitLabel="Remove priority"
            buttonVariant="secondary"
            showSuccess={false}
          >
            <input type="hidden" name="id" value={task.id} />
            <input type="hidden" name="date" value={date} />
            <input type="hidden" name="operation" value="remove" />
          </ActionForm>
          <Link
            href={taskHref(task)}
            className="inline-flex min-h-11 items-center font-semibold text-primary hover:underline sm:min-h-9"
          >
            {isClosed(task) ? 'View task' : 'Edit task'}
          </Link>
        </div>
      </div>
    </details>
  );
}
