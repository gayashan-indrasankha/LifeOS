'use client';

import { useId, useState } from 'react';
import { Pencil } from 'lucide-react';
import type { tasks } from '@/lib/db/schema';
import { editTaskAction, endTaskSeriesAction } from '@/lib/actions/task-actions';
import { occursOn } from '@/lib/planning/task-recurrence';
import { ActionForm } from '@/components/life/action-form';
import { DeleteTaskButton } from '@/components/life/delete-task-button';
import { TaskChecklist } from '@/components/life/task-checklist';
import { TaskToggle } from '@/components/life/task-toggle';
import { formatDay } from '@/components/shared/format-day';
import { TaskFields, type TaskFormOptions } from './task-fields';

type Task = typeof tasks.$inferSelect;

const weekdayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Relative days read as part of a sentence: "Due tomorrow". */
const dayInText = (date: string, today: string) =>
  formatDay(date, today).replace(/^(Today|Tomorrow|Yesterday)$/, (word) => word.toLowerCase());

function repeatLabel(task: Task) {
  if (task.recurrence === 'daily') return 'Every day';
  if (task.weekdays === '1111100') return 'Weekdays';
  return weekdayNames.filter((_, index) => task.weekdays?.[index] === '1').join(', ');
}

export function TaskRow({
  task,
  area,
  today,
  doneToday,
  checklistDoneIds,
  options,
}: {
  task: Task;
  area: string;
  today: string;
  doneToday: boolean;
  checklistDoneIds: string[];
  options: TaskFormOptions;
}) {
  const [editing, setEditing] = useState(false);
  // Mounted on first use, then kept so closing the editor does not lose unsaved changes.
  const [editorMounted, setEditorMounted] = useState(false);
  const editorId = useId();
  const repeats = task.recurrence !== 'once';
  const dueToday = !repeats || occursOn(task, today);
  const overdue = !repeats && Boolean(task.dueDate && task.dueDate < today);
  const project = options.projects.find((item) => item.id === task.projectId)?.name;

  return (
    <li id={`task-${task.id}`} className="scroll-mt-24 px-4 py-2 target:bg-primary/5 sm:px-5">
      <div className="flex min-h-11 items-center gap-3">
        {dueToday ? (
          <TaskToggle
            id={task.id}
            title={task.title}
            done={repeats && doneToday}
            date={repeats ? today : undefined}
          />
        ) : (
          <span
            title="Not scheduled for today"
            className="size-4 shrink-0 rounded-sm border border-dashed border-input"
          />
        )}
        <div className="min-w-0 flex-1">
          <h3
            className={`break-words text-sm font-medium leading-snug ${repeats && doneToday ? 'text-muted-foreground' : ''}`}
          >
            {task.title}
          </h3>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-muted-foreground">
            {task.priority === 1 && (
              <span className="font-semibold text-foreground">High priority</span>
            )}
            {repeats && <span>{repeatLabel(task)}</span>}
            {repeats && doneToday && <span className="text-success">Done today</span>}
            {!repeats && task.scheduledDate && task.scheduledDate !== task.dueDate && (
              <span>
                {task.scheduledDate < today ? 'Since' : 'Starts'}{' '}
                {dayInText(task.scheduledDate, today)}
              </span>
            )}
            {task.dueDate && (
              <span className={overdue ? 'font-semibold text-destructive' : ''}>
                {repeats ? 'Until' : overdue ? 'Overdue since' : 'Due'}{' '}
                {dayInText(task.dueDate, today)}
              </span>
            )}
            {task.isMilestone && <span>Milestone</span>}
            {project && <span className="max-w-full truncate">{project}</span>}
          </p>
        </div>
        <div className="-mr-2 flex shrink-0">
          <button
            type="button"
            aria-label={`Edit ${task.title}`}
            title="Edit"
            aria-expanded={editing}
            aria-controls={editorId}
            onClick={() => {
              setEditorMounted(true);
              setEditing(!editing);
            }}
            className="inline-flex size-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground sm:size-9"
          >
            <Pencil aria-hidden="true" className="size-4" />
          </button>
          <DeleteTaskButton id={task.id} title={task.title} />
        </div>
      </div>
      {task.checklist && (
        <div className="pb-2 pl-8">
          <TaskChecklist task={task} today={today} dailyDoneIds={checklistDoneIds} />
        </div>
      )}
      {editorMounted && (
        <div
          id={editorId}
          hidden={!editing}
          className="mb-2 mt-2 rounded-xl border bg-background p-4"
        >
          <ActionForm
            action={editTaskAction}
            submitLabel="Save task"
            showSuccess={false}
            successConfirmation="Saved"
            className="grid gap-4 sm:grid-cols-2"
          >
            <input type="hidden" name="id" value={task.id} />
            <input type="hidden" name="estimatedMinutes" value={task.estimatedMinutes ?? ''} />
            <TaskFields task={task} area={area} {...options} />
          </ActionForm>
          {repeats && (
            <ActionForm
              action={endTaskSeriesAction}
              submitLabel="End series"
              buttonVariant="secondary"
              showSuccess={false}
              successToast="Series ended. Its finished days are kept."
              className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4"
            >
              <input type="hidden" name="id" value={task.id} />
              <p className="text-sm text-muted-foreground">
                Stop repeating this task and keep its history.
              </p>
            </ActionForm>
          )}
        </div>
      )}
    </li>
  );
}
