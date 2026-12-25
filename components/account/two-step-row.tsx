'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { AccountRow } from '@/components/account/account-row';
import { PasswordField, SubmitButton } from '@/components/auth/form-parts';
import { authClient } from '@/lib/auth/client';
import { authErrorMessage } from '@/lib/auth/errors';

interface TwoStepRowProps {
  enabled: boolean;
  emailVerified: boolean;
}

export function TwoStepRow({ enabled, emailVerified }: TwoStepRowProps) {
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
      const result = enabled
        ? await authClient.twoFactor.disable({ password })
        : await authClient.twoFactor.enable({ password, method: 'otp' });
      if (result.error) {
        setError(authErrorMessage(result.error, 'Could not save this change. Try again.'));
        return;
      }
      setOpen(false);
      router.refresh();
    } catch {
      setError('Could not save this change. Check your connection and try again.');
    } finally {
      setPending(false);
    }
  }

  return (
    <AccountRow
      title="Two-step sign-in"
      description={
        enabled
          ? 'On. After your password, we email you a code to finish signing in.'
          : emailVerified
            ? 'Off. Turn it on to need an emailed code as well as your password.'
            : 'Verify your email to turn this on.'
      }
      actionLabel={enabled ? 'Turn off' : emailVerified ? 'Turn on' : undefined}
      open={open}
      onToggle={() => {
        setOpen((value) => !value);
        setError(undefined);
      }}
    >
      <form noValidate onSubmit={submit} className="space-y-4">
        <PasswordField
          label="Current password"
          name="password"
          autoComplete="current-password"
          error={error}
        />
        <SubmitButton pending={pending} pendingLabel="Saving…" className="w-auto">
          {enabled ? 'Turn off two-step sign-in' : 'Turn on two-step sign-in'}
        </SubmitButton>
      </form>
    </AccountRow>
  );
}
