import { Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function EditPracticeButton({
  expanded,
  onClick,
}: {
  expanded: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      aria-expanded={expanded}
      onClick={onClick}
      className="-ml-3 text-muted-foreground"
    >
      <Pencil aria-hidden="true" className="size-4" />
      Edit practice
    </Button>
  );
}
