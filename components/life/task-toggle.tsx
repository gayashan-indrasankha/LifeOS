'use client';

import { useOptimistic, useTransition } from 'react';
import { runAction } from '@/components/shared/run-action';
import { toast } from '@/components/shared/toaster';
import { toggleTaskOccurrenceAction, updateTaskAction } from '@/lib/actions/task-actions';

/** The checkbox of a task. A repeating task passes `date`, the day it is done for. */
export function TaskToggle({
  id,
  title,
  done,
  date,
}: {
  id: string;
  title: string;
  done: boolean;
  date?: string;
}) {
  const [checked, setChecked] = useOptimistic(done);
  const [pending, startTransition] = useTransition();

  function save(next: boolean, offerUndo: boolean) {
    startTransition(async () => {
      setChecked(next);
      const form = new FormData();
      form.set('id', id);
      if (date) {
        form.set('date', date);
        form.set('completed', next ? 'yes' : 'no');
      } else {
        form.set('status', next ? 'done' : 'todo');
      }
      const result = await runAction(() =>
        (date ? toggleTaskOccurrenceAction : updateTaskAction)({}, form),
      );
      if (result.error) {
        toast({ title: result.error, tone: 'error' });
      } else if (offerUndo) {
        toast({
          title: next ? 'Task done' : 'Task reopened',
          action: { label: 'Undo', onClick: () => save(!next, false) },
        });
      }
    });
  }

  return (
    <label className="-m-3 grid size-11 shrink-0 cursor-pointer place-items-center">
      <input
        type="checkbox"
        aria-label={title}
        checked={checked}
        disabled={pending}
        onChange={() => save(!checked, true)}
        className="size-5"
      />
    </label>
  );
}
