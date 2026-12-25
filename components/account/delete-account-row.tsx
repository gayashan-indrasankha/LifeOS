'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { AccountRow } from '@/components/account/account-row';
import { PasswordField, SubmitButton } from '@/components/auth/form-parts';
import { deleteAccountAction } from '@/lib/actions/account-actions';

export function DeleteAccountRow() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get('password') ?? '');
    setPending(true);
    setError(undefined);
    try {
      const result = await deleteAccountAction(password);
      if (result.error) {
        setError(result.error);
        setPending(false);
        return;
      }
      router.replace('/');
      router.refresh();
    } catch {
      setError('Could not delete your account. Check your connection and try again.');
      setPending(false);
    }
  }

  return (
    <AccountRow
      title="Delete account"
      description="Removes your account and everything in it. This cannot be undone."
      actionLabel="Delete account"
      destructive
      open={open}
      onToggle={() => {
        setOpen((value) => !value);
        setError(undefined);
      }}
    >
      <form noValidate onSubmit={submit} className="space-y-4">
        <p className="text-sm">
          Want a copy first?{' '}
          <a href="/api/export" download className="font-medium text-primary underline">
            Download a backup
          </a>
          . Then enter your password to delete all goals, tasks, habits, notes and practice records.
        </p>
        <PasswordField
          label="Current password"
          name="password"
          autoComplete="current-password"
          error={error}
        />
        <SubmitButton
          variant="destructive"
          pending={pending}
          pendingLabel="Deleting…"
          className="w-auto"
        >
          Delete my account permanently
        </SubmitButton>
      </form>
    </AccountRow>
  );
}
