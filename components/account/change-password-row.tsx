'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AccountRow } from '@/components/account/account-row';
import { FormMessage, PasswordField, SubmitButton } from '@/components/auth/form-parts';
import { authClient } from '@/lib/auth/client';
import { authErrorMessage } from '@/lib/auth/errors';
import { ChangePasswordSchema, type ChangePasswordValues } from '@/lib/validations/auth';

export function ChangePasswordRow() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const [serverError, setServerError] = useState<string>();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(ChangePasswordSchema),
    defaultValues: { currentPassword: '', password: '', confirmPassword: '' },
  });

  function toggle() {
    setOpen((value) => !value);
    setSaved(false);
    setServerError(undefined);
    reset();
  }

  async function onSubmit({ currentPassword, password }: ChangePasswordValues) {
    setServerError(undefined);
    try {
      const { error } = await authClient.changePassword({
        currentPassword,
        newPassword: password,
        revokeOtherSessions: true,
      });
      if (error) {
        setServerError(authErrorMessage(error, 'Could not change your password. Try again.'));
        return;
      }
      toggle();
      setSaved(true);
      router.refresh();
    } catch {
      setServerError('Could not change your password. Check your connection and try again.');
    }
  }

  return (
    <AccountRow
      title="Password"
      description={
        saved ? (
          <span role="status">Password changed. Other devices were signed out.</span>
        ) : (
          'Changing it signs out every other device.'
        )
      }
      actionLabel="Change password"
      open={open}
      onToggle={toggle}
    >
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <PasswordField
          label="Current password"
          autoComplete="current-password"
          error={errors.currentPassword?.message}
          {...register('currentPassword')}
        />
        <PasswordField
          label="New password"
          autoComplete="new-password"
          hint="Use at least 8 characters."
          error={errors.password?.message}
          {...register('password')}
        />
        <PasswordField
          label="Confirm new password"
          autoComplete="new-password"
          revealable={false}
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />
        <FormMessage>{serverError}</FormMessage>
        <SubmitButton pending={isSubmitting} pendingLabel="Saving…" className="w-auto">
          Save new password
        </SubmitButton>
      </form>
    </AccountRow>
  );
}
