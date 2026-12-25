'use client';

import { useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { ConfirmDialog } from './confirm-dialog';
import { toast } from './toaster';
import type { ActionResult } from './run-action';

interface DeleteButtonProps {
  id: string;
  /** Accessible name of the icon button, for example "Delete Read chapter 3". */
  label: string;
  title: string;
  description: string;
  confirmLabel: string;
  success: string;
  action: (state: ActionResult, form: FormData) => Promise<ActionResult>;
}

export function DeleteButton({
  id,
  label,
  title,
  description,
  confirmLabel,
  success,
  action,
}: DeleteButtonProps) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        title={label}
        onClick={() => setOpen(true)}
        className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive sm:size-9"
      >
        <Trash2 aria-hidden="true" className="size-4" />
      </button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={title}
        description={description}
        confirmLabel={confirmLabel}
        returnFocusTo={buttonRef}
        onConfirm={async (form) => {
          const result = await action({}, form);
          if (!result.error) toast({ title: success });
          return result;
        }}
      >
        <input type="hidden" name="id" value={id} />
      </ConfirmDialog>
    </>
  );
}
