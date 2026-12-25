'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CodeForm } from '@/components/auth/code-form';
import { FormField, FormMessage, PasswordField, SubmitButton } from '@/components/auth/form-parts';
import { VerifyEmailStep } from '@/components/auth/verify-email-step';
import { Button } from '@/components/ui/button';
import { authClient, signIn } from '@/lib/auth/client';
import { authErrorMessage } from '@/lib/auth/errors';
import { LoginSchema, type LoginValues } from '@/lib/validations/auth';

type Step = 'password' | 'verify-email' | 'two-factor';

interface SignInFormProps {
  nextPath?: string;
  /** Off in the offline apps, which cannot send a reset code. */
  canResetPassword?: boolean;
}

export function SignInForm({ nextPath = '/dashboard', canResetPassword = true }: SignInFormProps) {
  const router = useRouter();
  const [step, setStep] = useState<Step>('password');
  const [serverError, setServerError] = useState<string>();
  const [trustDevice, setTrustDevice] = useState(false);
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(LoginSchema),
    defaultValues: { email: '', password: '' },
  });

  function finish() {
    router.replace(nextPath);
    router.refresh();
  }

  async function sendSignInCode() {
    const { error } = await authClient.twoFactor.sendOtp();
    if (error) return authErrorMessage(error, 'Could not send a code. Try again.');
  }

  async function onSubmit(values: LoginValues) {
    setServerError(undefined);
    try {
      const { data, error } = await signIn.email(values);
      if (error?.code === 'EMAIL_NOT_VERIFIED') {
        setStep('verify-email');
      } else if (error) {
        setServerError(
          authErrorMessage(error, 'Something went wrong while logging in. Please try again.'),
        );
      } else if (data && 'twoFactorRedirect' in data) {
        const problem = await sendSignInCode();
        if (problem) setServerError(problem);
        else setStep('two-factor');
      } else {
        finish();
      }
    } catch {
      setServerError('Unable to log in right now. Please try again.');
    }
  }

  async function verifySignInCode(code: string) {
    const { error } = await authClient.twoFactor.verifyOtp({ code, trustDevice });
    if (error) return authErrorMessage(error, 'Could not check the code. Try again.');
    finish();
  }

  if (step === 'verify-email') {
    const { email, password } = getValues();
    return (
      <VerifyEmailStep
        email={email}
        password={password}
        onSignedIn={finish}
        onBack={() => setStep('password')}
      />
    );
  }

  if (step === 'two-factor') {
    return (
      <div className="space-y-4">
        <CodeForm
          email={getValues('email')}
          submitLabel="Log in"
          onSubmit={verifySignInCode}
          onResend={sendSignInCode}
        >
          <label className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={trustDevice}
              onChange={(event) => setTrustDevice(event.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            Do not ask again on this device for 30 days
          </label>
        </CodeForm>
        <Button type="button" variant="link" className="w-full" onClick={() => setStep('password')}>
          Back to log in
        </Button>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <FormField
        id="login-email"
        label="Email address"
        type="email"
        autoComplete="email"
        placeholder="you@example.com"
        error={errors.email?.message}
        {...register('email')}
      />
      <PasswordField
        id="login-password"
        label="Password"
        autoComplete="current-password"
        error={errors.password?.message}
        {...register('password')}
      />
      {canResetPassword && (
        <p className="-mt-2 text-right text-sm">
          <Link
            href="/forgot-password"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Forgot password?
          </Link>
        </p>
      )}
      <FormMessage>{serverError}</FormMessage>
      <SubmitButton pending={isSubmitting} pendingLabel="Logging in…">
        Log in
      </SubmitButton>
    </form>
  );
}
