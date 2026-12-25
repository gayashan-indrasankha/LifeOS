import { deleteTaskAction } from '@/lib/actions/task-actions';
import { DeleteButton } from '@/components/shared/delete-button';

export function DeleteTaskButton({ id, title }: { id: string; title: string }) {
  return (
    <DeleteButton
      id={id}
      label={`Delete ${title}`}
      title="Delete this task?"
      description={`This removes “${title}” with its checklist and completion history. You cannot undo this.`}
      confirmLabel="Delete task"
      success="Task deleted"
      action={deleteTaskAction}
    />
  );
}
