import { deleteGoalAction } from '@/lib/actions/goal-actions';
import { DeleteButton } from '@/components/shared/delete-button';

export function DeleteGoalButton({ id, title }: { id: string; title: string }) {
  return (
    <DeleteButton
      id={id}
      label={`Delete ${title}`}
      title="Delete this goal?"
      description={`This removes “${title}”. You cannot undo this. To keep its history, archive it instead.`}
      confirmLabel="Delete goal"
      success="Goal deleted"
      action={deleteGoalAction}
    />
  );
}
