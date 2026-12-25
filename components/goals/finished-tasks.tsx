'use client';

import { useState } from 'react';
import { Check, Minus } from 'lucide-react';
import { updateTaskAction } from '@/lib/actions/task-actions';
import { ActionForm } from '@/components/life/action-form';
import { Disclosure } from '@/components/shared/disclosure';
import { formatDate } from '@/components/shared/format-day';
import { Button } from '@/components/ui/button';

export type FinishedTask = {
  id: string;
  title: string;
  area: string;
  status: string;
  /** The day a repeating task stopped. */
  endedOn: string | null;
};

const PAGE = 20;

/** Done, cancelled and ended tasks. Only done and cancelled ones can be reopened. */
export function FinishedTasks({ tasks, open }: { tasks: FinishedTask[]; open: boolean }) {
  // A link from Today can point at any finished task, so start with all of them then.
  const [count, setCount] = useState(open ? tasks.length : PAGE);
  if (!tasks.length) return null;
  return (
    <Disclosure summary="Finished" count={tasks.length} open={open}>
      <ul className="divide-y">
        {tasks.slice(0, count).map((task) => (
          <li
            id={`task-${task.id}`}
            key={task.id}
            className="flex scroll-mt-24 items-center gap-3 px-4 py-2 target:bg-primary/5 sm:px-5"
          >
            {task.status === 'cancelled' ? (
              <Minus aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            ) : (
              <Check aria-hidden="true" className="size-4 shrink-0 text-success" />
            )}
            <div className="min-w-0 flex-1">
              <h3 className="break-words text-sm font-medium leading-snug">{task.title}</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {task.area} ·{' '}
                {task.status === 'done'
                  ? 'Done'
                  : task.status === 'cancelled'
                    ? 'Cancelled'
                    : `Ended ${task.endedOn ? formatDate(task.endedOn) : ''}`}
              </p>
            </div>
            {!task.endedOn && (
              <ActionForm
                action={updateTaskAction}
                submitLabel="Reopen"
                submitAriaLabel={`Reopen ${task.title}`}
                showSuccess={false}
                successToast="Task reopened"
                buttonVariant="secondary"
              >
                <input type="hidden" name="id" value={task.id} />
                <input type="hidden" name="status" value="todo" />
              </ActionForm>
            )}
          </li>
        ))}
      </ul>
      {tasks.length > count && (
        <div className="border-t p-2 text-center">
          <Button variant="ghost" size="sm" onClick={() => setCount(count + PAGE)}>
            Show more ({tasks.length - count} left)
          </Button>
        </div>
      )}
    </Disclosure>
  );
}
