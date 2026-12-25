'use client';

import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { LoaderCircle } from 'lucide-react';
import { runAction, type ActionResult } from '@/components/shared/run-action';
import { toast } from '@/components/shared/toaster';
import { cn } from '@/lib/utils/cn';

type FormAction = (state: ActionResult, form: FormData) => Promise<ActionResult>;

const variantClass = {
  primary: 'bg-primary text-primary-foreground hover:bg-primary/90',
  secondary: 'border border-input/70 bg-card text-foreground hover:bg-accent',
  danger: 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
};

export function ActionForm({
  action,
  children,
  className = '',
  submitLabel = 'Save',
  submitAriaLabel,
  submitClassName,
  pendingSpinner = false,
  previewAction,
  previewLabel = 'Check conflicts',
  showSuccess = true,
  successConfirmation,
  successToast,
  buttonVariant = 'primary',
  submitDisabled = false,
}: {
  action: FormAction;
  children: ReactNode;
  className?: string;
  submitLabel?: ReactNode;
  submitAriaLabel?: string;
  submitClassName?: string;
  pendingSpinner?: boolean;
  previewAction?: FormAction;
  previewLabel?: string;
  showSuccess?: boolean;
  successConfirmation?: string;
  /** Use when the form disappears after saving, so an inline message would never be seen. */
  successToast?: string;
  buttonVariant?: 'primary' | 'secondary' | 'danger';
  submitDisabled?: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    async (previous: ActionResult, form: FormData): Promise<ActionResult> => {
      const result = await runAction(() => action(previous, form));
      if (result.success && successToast) toast({ title: successToast });
      return result;
    },
    {},
  );
  const formRef = useRef<HTMLFormElement>(null);
  const [previewState, setPreviewState] = useState<ActionResult | null>(null);
  const [previewPending, setPreviewPending] = useState(false);
  const [changedSinceSubmit, setChangedSinceSubmit] = useState(false);
  const [dismissedSuccess, setDismissedSuccess] = useState<ActionResult | null>(null);

  useEffect(() => {
    if (state.success) formRef.current?.reset();
  }, [state]);

  useEffect(() => {
    if (!successConfirmation || !state.success) return;
    const timeout = window.setTimeout(() => setDismissedSuccess(state), 3000);
    return () => window.clearTimeout(timeout);
  }, [state, successConfirmation]);

  function submit(event: FormEvent<HTMLFormElement>) {
    // React clears a form after its action, even when the action failed. Sending the
    // data ourselves keeps what was typed until the save has worked.
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPreviewState(null);
    setChangedSinceSubmit(false);
    startTransition(() => formAction(form));
  }

  async function preview() {
    if (!previewAction || !formRef.current) return;
    if (!formRef.current.reportValidity()) return;
    const form = new FormData(formRef.current);
    setPreviewPending(true);
    setPreviewState(await runAction(() => previewAction({}, form)));
    setPreviewPending(false);
  }

  const submitButton = (
    <button
      type="submit"
      aria-label={submitAriaLabel}
      aria-busy={pending}
      disabled={pending || submitDisabled}
      className={cn(
        'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-50 sm:min-h-10',
        successConfirmation && 'min-w-32',
        variantClass[buttonVariant],
        submitClassName,
      )}
    >
      {pending ? (
        pendingSpinner ? (
          <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
        ) : (
          'Saving…'
        )
      ) : (
        submitLabel
      )}
    </button>
  );
  const error = previewState?.error ?? (!changedSinceSubmit && !pending ? state.error : undefined);
  const success = !changedSinceSubmit && !pending ? state.success : undefined;

  return (
    <form
      ref={formRef}
      action={formAction}
      className={className}
      onChange={() => {
        setPreviewState(null);
        setChangedSinceSubmit(true);
      }}
      onSubmit={submit}
    >
      {children}
      {error && (
        <p
          role="alert"
          className="col-span-full rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      {previewState?.success && (
        <p role="status" className="col-span-full text-sm text-success">
          {previewState.success}
        </p>
      )}
      {success && (
        <p role="status" className={showSuccess ? 'col-span-full text-sm text-success' : 'sr-only'}>
          {success}
        </p>
      )}
      {successConfirmation ? (
        <div className="col-span-full flex flex-wrap items-center justify-end gap-3">
          {success && dismissedSuccess !== state && (
            <span aria-hidden="true" className="text-sm font-medium text-success">
              ✓ {successConfirmation}
            </span>
          )}
          {submitButton}
        </div>
      ) : (
        submitButton
      )}
      {previewAction && (
        <button
          type="button"
          disabled={pending || previewPending}
          onClick={preview}
          className="inline-flex min-h-11 items-center justify-center rounded-lg border px-4 py-2 text-sm font-semibold text-primary disabled:opacity-50 sm:min-h-10"
        >
          {previewPending ? 'Checking…' : previewLabel}
        </button>
      )}
    </form>
  );
}
