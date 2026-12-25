'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormField, FormMessage, PasswordField, SubmitButton } from '@/components/auth/form-parts';
import { Button } from '@/components/ui/button';
import { authClient } from '@/lib/auth/client';
import { authErrorMessage } from '@/lib/auth/errors';
import {
  ForgotPasswordSchema,
  ResetPasswordSchema,
  type ForgotPasswordValues,
  type ResetPasswordValues,
} from '@/lib/validations/auth';

const OFFLINE = 'Could not reach LifeOS. Check your connection and try again.';

function requestCode(email: string) {
  return authClient.emailOtp.requestPasswordReset({ email });
}

function EmailStep({ onSent }: { onSent: (email: string) => void }) {
  const [serverError, setServerError] = useState<string>();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(ForgotPasswordSchema),
    defaultValues: { email: '' },
  });

  async function onSubmit({ email }: ForgotPasswordValues) {
    setServerError(undefined);
    try {
      const { error } = await requestCode(email);
      if (error) setServerError(authErrorMessage(error, 'Could not send a code. Try again.'));
      else onSent(email);
    } catch {
      setServerError(OFFLINE);
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <FormField
        label="Email address"
        type="email"
        autoComplete="email"
        placeholder="you@example.com"
        error={errors.email?.message}
        {...register('email')}
      />
      <FormMessage>{serverError}</FormMessage>
      <SubmitButton pending={isSubmitting} pendingLabel="Sending…">
        Send code
      </SubmitButton>
    </form>
  );
}

function ResetStep({ email, onDone }: { email: string; onDone: () => void }) {
  const [serverError, setServerError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(ResetPasswordSchema),
    defaultValues: { code: '', password: '', confirmPassword: '' },
  });

  async function onSubmit({ code, password }: ResetPasswordValues) {
    setServerError(undefined);
    setNotice(undefined);
    try {
      const { error } = await authClient.emailOtp.resetPassword({ email, otp: code, password });
      if (error)
        setServerError(authErrorMessage(error, 'Could not reset your password. Try again.'));
      else onDone();
    } catch {
      setServerError(OFFLINE);
    }
  }

  async function resend() {
    setServerError(undefined);
    try {
      const { error } = await requestCode(email);
      if (error) setServerError(authErrorMessage(error, 'Could not send a new code. Try again.'));
      else setNotice('If an account exists, a new code is on its way.');
    } catch {
      setServerError(OFFLINE);
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <p className="text-sm text-muted-foreground">
        If <strong className="break-all font-medium text-foreground">{email}</strong> has an
        account, we sent it a 6-digit code. It can take a minute. Check your spam folder too.
      </p>
      <FormField
        label="6-digit code"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        className="h-12 text-center text-xl font-semibold tracking-[0.5em]"
        error={errors.code?.message}
        {...register('code')}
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
      <FormMessage tone="info">{notice}</FormMessage>
      <SubmitButton pending={isSubmitting} pendingLabel="Saving…">
        Save new password
      </SubmitButton>
      <Button type="button" variant="ghost" className="w-full" onClick={resend}>
        Send a new code
      </Button>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [email, setEmail] = useState<string>();
  const [done, setDone] = useState(false);

  if (done) {
    return (
      <div className="space-y-5">
        <FormMessage tone="info">
          Your password is saved and every other device was signed out.
        </FormMessage>
        <Button asChild className="w-full">
          <Link href="/login">Log in</Link>
        </Button>
      </div>
    );
  }
  if (email) return <ResetStep email={email} onDone={() => setDone(true)} />;
  return <EmailStep onSent={setEmail} />;
}
