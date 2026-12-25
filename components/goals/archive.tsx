'use client';

import { useTransition } from 'react';
import { Archive } from 'lucide-react';
import { setGoalArchiveAction } from '@/lib/actions/goal-actions';
import { setProjectArchiveAction } from '@/lib/actions/project-actions';
import { runAction } from '@/components/shared/run-action';
import { toast } from '@/components/shared/toaster';
import { Button } from '@/components/ui/button';

type Kind = 'goal' | 'project';

function useArchive(kind: Kind, id: string) {
  const [pending, startTransition] = useTransition();
  function save(archive: boolean, offerUndo = true) {
    startTransition(async () => {
      const form = new FormData();
      form.set('id', id);
      form.set('archive', archive ? 'yes' : 'no');
      if (archive) form.set('confirm', 'yes');
      const action = kind === 'goal' ? setGoalArchiveAction : setProjectArchiveAction;
      const result = await runAction(() => action({}, form));
      const name = kind === 'goal' ? 'Goal' : 'Project';
      if (result.error) toast({ title: result.error, tone: 'error' });
      else if (offerUndo)
        toast({
          title: `${name} ${archive ? 'archived' : 'restored'}`,
          action: { label: 'Undo', onClick: () => save(!archive, false) },
        });
    });
  }
  return { pending, save };
}

/** Hides a goal or project from the active list. Its tasks stay as they are. */
export function ArchiveButton({ kind, id }: { kind: Kind; id: string }) {
  const { pending, save } = useArchive(kind, id);
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={pending}
      onClick={() => save(true)}
      className="text-muted-foreground"
    >
      <Archive aria-hidden="true" className="size-4" />
      Archive {kind}
    </Button>
  );
}

export function RestoreButton({ kind, id }: { kind: Kind; id: string }) {
  const { pending, save } = useArchive(kind, id);
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={pending}
      onClick={() => save(false)}
    >
      Restore {kind}
    </Button>
  );
}
