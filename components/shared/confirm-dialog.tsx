'use client';

import { useRef, useState, type FormEvent, type ReactNode, type RefObject } from 'react';
import * as AlertDialog from '@radix-ui/react-alert-dialog';
import { Button } from '@/components/ui/button';
import { runAction, type ActionResult } from './run-action';

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  pendingLabel?: string;
  /** Receives the dialog's form data. The dialog stays open when an error comes back. */
  onConfirm: (form: FormData) => Promise<ActionResult>;
  /** Where focus goes on cancel, when the opener was a menu item that no longer exists. */
  returnFocusTo?: RefObject<HTMLElement | null>;
  /** Hidden inputs to send along. */
  children?: ReactNode;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  pendingLabel = 'Deleting…',
  onConfirm,
  returnFocusTo,
  children,
}: ConfirmDialogProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const confirmed = useRef(false);

  function changeOpen(next: boolean) {
    if (pending) return;
    if (next) confirmed.current = false;
    setError('');
    onOpenChange(next);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError('');
    const result = await runAction(() => onConfirm(form));
    setPending(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    confirmed.current = true;
    onOpenChange(false);
  }

  return (
    <AlertDialog.Root open={open} onOpenChange={changeOpen}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
        <AlertDialog.Content
          onCloseAutoFocus={(event) => {
            // The deleted item took its button with it, so continue from the page content.
            const target = confirmed.current
              ? document.getElementById('main')
              : returnFocusTo?.current;
            confirmed.current = false;
            if (!target) return;
            event.preventDefault();
            target.focus({ preventScroll: true });
          }}
          className="fixed left-1/2 top-1/2 z-50 w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border bg-card p-5 text-left shadow-xl sm:p-6"
        >
          <AlertDialog.Title className="break-words text-lg font-bold">{title}</AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-sm leading-6 text-muted-foreground">
            {description}
          </AlertDialog.Description>
          <form onSubmit={submit} className="mt-5">
            {children}
            {error && (
              <p
                role="alert"
                className="mb-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {error}
              </p>
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <AlertDialog.Cancel asChild>
                <Button type="button" variant="outline" disabled={pending}>
                  Cancel
                </Button>
              </AlertDialog.Cancel>
              <Button type="submit" variant="destructive" disabled={pending}>
                {pending ? pendingLabel : confirmLabel}
              </Button>
            </div>
          </form>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
