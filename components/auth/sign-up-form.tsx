'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormField, FormMessage, PasswordField, SubmitButton } from '@/components/auth/form-parts';
import { VerifyEmailStep } from '@/components/auth/verify-email-step';
import { signUp } from '@/lib/auth/client';
import { authErrorMessage } from '@/lib/auth/errors';
import { RegisterSchema, type RegisterValues } from '@/lib/validations/auth';

export function SignUpForm() {
  const router = useRouter();
  const [verifying, setVerifying] = useState(false);
  const [serverError, setServerError] = useState<string>();
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(RegisterSchema),
    defaultValues: { name: '', email: '', password: '', confirmPassword: '' },
  });

  function finish() {
    router.replace('/dashboard');
    router.refresh();
  }

  async function onSubmit({ name, email, password }: RegisterValues) {
    setServerError(undefined);
    try {
      const { data, error } = await signUp.email({
        name,
        email,
        password,
        // Days start and lock at midnight where the person lives.
        fetchOptions: {
          headers: { 'x-timezone': Intl.DateTimeFormat().resolvedOptions().timeZone },
        },
      });
      if (error) {
        setServerError(
          error.status === 422
            ? 'An account with this email already exists.'
            : authErrorMessage(error, 'Unable to create your account. Please try again.'),
        );
      } else if (data?.token) {
        finish();
      } else {
        setVerifying(true);
      }
    } catch {
      setServerError('Unable to create your account right now. Please try again.');
    }
  }

  if (verifying) {
    const { email, password } = getValues();
    return (
      <VerifyEmailStep
        email={email}
        password={password}
        onSignedIn={finish}
        onBack={() => setVerifying(false)}
      />
    );
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <FormField
        id="register-name"
        label="Your name"
        autoComplete="name"
        placeholder="Alex Morgan"
        error={errors.name?.message}
        {...register('name')}
      />
      <FormField
        id="register-email"
        label="Email address"
        type="email"
        autoComplete="email"
        placeholder="you@example.com"
        error={errors.email?.message}
        {...register('email')}
      />
      <PasswordField
        id="register-password"
        label="Password"
        autoComplete="new-password"
        hint="Use at least 8 characters."
        error={errors.password?.message}
        {...register('password')}
      />
      <PasswordField
        id="register-confirm-password"
        label="Confirm password"
        autoComplete="new-password"
        revealable={false}
        error={errors.confirmPassword?.message}
        {...register('confirmPassword')}
      />
      <FormMessage>{serverError}</FormMessage>
      <SubmitButton pending={isSubmitting} pendingLabel="Creating account…">
        Create account
      </SubmitButton>
    </form>
  );
}
