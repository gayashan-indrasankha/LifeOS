'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AccountRow } from '@/components/account/account-row';
import { CodeForm } from '@/components/auth/code-form';
import { FormField, FormMessage, PasswordField, SubmitButton } from '@/components/auth/form-parts';
import { authClient } from '@/lib/auth/client';
import { authErrorMessage } from '@/lib/auth/errors';
import { ChangeEmailSchema, type ChangeEmailValues } from '@/lib/validations/auth';

interface ChangeEmailRowProps {
  email: string;
  verified: boolean;
  canSendEmail: boolean;
}

export function ChangeEmailRow({ email, verified, canSendEmail }: ChangeEmailRowProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [request, setRequest] = useState<ChangeEmailValues>();
  const [serverError, setServerError] = useState<string>();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangeEmailValues>({
    resolver: zodResolver(ChangeEmailSchema),
    // Confirming the address already on the account is the same step.
    defaultValues: { newEmail: verified ? '' : email, password: '' },
  });

  const confirmingCurrent = request?.newEmail.toLowerCase() === email.toLowerCase();

  function close() {
    setOpen(false);
    setRequest(undefined);
    setServerError(undefined);
    reset();
  }

  async function sendCode(values: ChangeEmailValues) {
    const { error } =
      values.newEmail.toLowerCase() === email.toLowerCase()
        ? await authClient.emailOtp.sendVerificationOtp({ email, type: 'email-verification' })
        : await authClient.$fetch('/email-otp/request-email-change', {
            method: 'POST',
            body: values,
          });
    if (error) return authErrorMessage(error, 'Could not send a code. Try again.');
  }

  async function onSubmit(values: ChangeEmailValues) {
    setServerError(undefined);
    if (verified && values.newEmail.toLowerCase() === email.toLowerCase()) {
      setServerError('That is already your email address.');
      return;
    }
    try {
      const problem = await sendCode(values);
      if (problem) setServerError(problem);
      else setRequest(values);
    } catch {
      setServerError('Could not send a code. Check your connection and try again.');
    }
  }

  async function confirm(otp: string) {
    if (!request) return;
    const { error } = confirmingCurrent
      ? await authClient.$fetch('/email-otp/verify-email', {
          method: 'POST',
          body: { email, otp, password: request.password },
        })
      : await authClient.emailOtp.changeEmail({ newEmail: request.newEmail, otp });
    if (error) {
      const code = (error as { code?: string }).code;
      if (code === 'PASSWORD_MISMATCH') return 'That is not your current password.';
      return authErrorMessage(error, 'This address cannot be used. Try a different one.');
    }
    close();
    router.refresh();
  }

  return (
    <AccountRow
      title="Email"
      description={
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="min-w-0 break-all">{email}</span>
          {canSendEmail && (
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                verified ? 'bg-success/10 text-success' : 'bg-warning/10 text-warning'
              }`}
            >
              {verified ? 'Verified' : 'Not verified'}
            </span>
          )}
        </span>
      }
      actionLabel={canSendEmail ? (verified ? 'Change email' : 'Verify email') : undefined}
      open={open}
      onToggle={() => (open ? close() : setOpen(true))}
    >
      {request ? (
        <CodeForm
          email={request.newEmail}
          submitLabel={confirmingCurrent ? 'Verify email' : 'Use this email'}
          onSubmit={confirm}
          onResend={() => sendCode(request)}
        />
      ) : (
        <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <FormField
            label={verified ? 'New email address' : 'Email address'}
            type="email"
            autoComplete="email"
            hint={verified ? undefined : 'Keep it, or enter another one you can open.'}
            error={errors.newEmail?.message}
            {...register('newEmail')}
          />
          <PasswordField
            label="Current password"
            autoComplete="current-password"
            error={errors.password?.message}
            {...register('password')}
          />
          <FormMessage>{serverError}</FormMessage>
          <SubmitButton pending={isSubmitting} pendingLabel="Sending…" className="w-auto">
            Send code
          </SubmitButton>
        </form>
      )}
    </AccountRow>
  );
}
