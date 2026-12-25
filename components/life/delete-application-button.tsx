import { deleteApplicationAction } from '@/lib/actions/application-actions';
import { DeleteButton } from '@/components/shared/delete-button';

export function DeleteApplicationButton({ id, company }: { id: string; company: string }) {
  return (
    <DeleteButton
      id={id}
      label={`Delete opportunity at ${company}`}
      title="Delete this application?"
      description={`This removes the opportunity at ${company} and its stage history. You cannot undo this.`}
      confirmLabel="Delete application"
      success="Application deleted"
      action={deleteApplicationAction}
    />
  );
}
