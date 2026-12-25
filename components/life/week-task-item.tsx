'use client';

import { useId, useState } from 'react';
import { CalendarDays, Check, Minus } from 'lucide-react';
import { ActionForm } from '@/components/life/action-form';
import { TaskChecklist } from '@/components/life/task-checklist';
import { TaskToggle } from '@/components/life/task-toggle';
import { updateTaskAction } from '@/lib/actions/task-actions';
import { isEditableDate } from '@/lib/utils/editable-date';

export type DayTask = {
  id: string;
  title: string;
  area: string;
  status: string;
  recurrence: string;
  checklist: string | null;
  checklistResetDaily: boolean;
  scheduledDate: string | null;
  dueDate: string | null;
  carriedOver: boolean;
};

/** One task on one day, as listed in Today and Week. */
export function WeekTaskItem({
  task,
  date,
  today,
  dailyDoneIds,
}: {
  task: DayTask;
  date: string;
  today: string;
  dailyDoneIds: string[];
}) {
  const [editingDay, setEditingDay] = useState(false);
  const editorId = useId();
  const done = task.status === 'done';
  const repeats = task.recurrence !== 'once';
  const locked = repeats && !isEditableDate(date, today);

  return (
    <li className="px-4 py-2 sm:px-5">
      <div className="flex min-h-11 items-center gap-3">
        {locked ? (
          <span className="grid size-5 shrink-0 place-items-center text-muted-foreground">
            {done ? (
              <Check aria-label="Done" className="size-4 text-primary" />
            ) : (
              <Minus aria-label={date < today ? 'Not done' : 'Not due yet'} className="size-4" />
            )}
          </span>
        ) : (
          <TaskToggle
            id={task.id}
            title={task.title}
            done={done}
            date={repeats ? date : undefined}
          />
        )}
        <div className="min-w-0 flex-1">
          <p
            className={`break-words text-sm font-medium leading-snug ${done ? 'text-muted-foreground line-through' : ''}`}
          >
            {task.title}
          </p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
            <span>{task.area}</span>
            {repeats && <span>{task.recurrence === 'daily' ? 'Every day' : 'Repeats weekly'}</span>}
            {task.carriedOver && (
              <span className="rounded-full bg-warning/10 px-2 py-0.5 font-medium text-warning">
                Carried over
              </span>
            )}
          </p>
        </div>
        {!repeats && !done && (
          <button
            type="button"
            aria-label={`Change day for ${task.title}`}
            aria-expanded={editingDay}
            aria-controls={editorId}
            onClick={() => setEditingDay((current) => !current)}
            className="-mr-2 inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground sm:min-h-9"
          >
            <CalendarDays aria-hidden="true" className="size-4" />
            <span className="hidden sm:inline">Change day</span>
          </button>
        )}
      </div>
      {editingDay && !repeats && !done && (
        <div id={editorId} className="pb-2 pl-8 pt-1">
          <ActionForm
            action={updateTaskAction}
            submitLabel="Save day"
            showSuccess={false}
            successToast="Task moved"
            className="flex flex-wrap items-end gap-3"
          >
            <input type="hidden" name="id" value={task.id} />
            <input type="hidden" name="status" value={task.status} />
            <label className="min-w-40 flex-1 text-sm font-medium sm:max-w-56">
              New day
              <input
                type="date"
                name="scheduledDate"
                required
                defaultValue={date}
                className="field mt-1.5"
              />
            </label>
          </ActionForm>
        </div>
      )}
      {task.checklist && (
        <div className="pb-2 pl-8">
          <TaskChecklist task={task} today={today} date={date} dailyDoneIds={dailyDoneIds} />
        </div>
      )}
    </li>
  );
}
