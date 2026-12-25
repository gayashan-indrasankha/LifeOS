'use client';

import { useState, type FormEvent } from 'react';
import { AccountRow } from '@/components/account/account-row';
import { FormField, SubmitButton } from '@/components/auth/form-parts';
import { updateProfileNameAction } from '@/lib/actions/account-actions';

export function NameRow({ name }: { name: string }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get('name') ?? '');
    setPending(true);
    setError(undefined);
    try {
      const result = await updateProfileNameAction(value);
      if (result.error) setError(result.error);
      else setOpen(false);
    } catch {
      setError('Could not save your name. Check your connection and try again.');
    } finally {
      setPending(false);
    }
  }

  return (
    <AccountRow
      title="Name"
      description={name}
      actionLabel="Edit name"
      open={open}
      onToggle={() => setOpen((value) => !value)}
    >
      <form noValidate onSubmit={submit} className="space-y-4">
        <FormField
          label="Your name"
          name="name"
          autoComplete="name"
          defaultValue={name}
          maxLength={80}
          error={error}
        />
        <SubmitButton pending={pending} pendingLabel="Saving…" className="w-auto">
          Save name
        </SubmitButton>
      </form>
    </AccountRow>
  );
}
