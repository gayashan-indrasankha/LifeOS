'use client';

import Link from 'next/link';
import { useState } from 'react';
import { CodeForm } from '@/components/auth/code-form';
import { FormMessage } from '@/components/auth/form-parts';
import { Button } from '@/components/ui/button';
import { authClient, signIn } from '@/lib/auth/client';
import { authErrorMessage } from '@/lib/auth/errors';

interface VerifyEmailStepProps {
  email: string;
  password: string;
  onSignedIn: () => void;
  onBack: () => void;
}

/** Prove the inbox belongs to this person, then finish the sign-in they started. */
export function VerifyEmailStep({ email, password, onSignedIn, onBack }: VerifyEmailStepProps) {
  const [differentPassword, setDifferentPassword] = useState(false);

  async function verify(otp: string) {
    const verified = await authClient.$fetch('/email-otp/verify-email', {
      method: 'POST',
      body: { email, otp, password },
    });
    if (verified.error) {
      setDifferentPassword((verified.error as { code?: string }).code === 'PASSWORD_MISMATCH');
      return authErrorMessage(verified.error, 'Could not verify your email. Try again.');
    }
    const result = await signIn.email({ email, password });
    if (result.error) return 'Your email is verified. Go back and log in.';
    onSignedIn();
  }

  async function resend() {
    const { error } = await authClient.emailOtp.sendVerificationOtp({
      email,
      type: 'email-verification',
    });
    if (error) return authErrorMessage(error, 'Could not send a new code. Try again.');
  }

  return (
    <div className="space-y-4">
      <CodeForm email={email} submitLabel="Verify email" onSubmit={verify} onResend={resend} />
      {differentPassword && (
        <FormMessage tone="info">
          <Link href="/forgot-password" className="font-medium underline underline-offset-4">
            Reset the password
          </Link>{' '}
          to take over this account with your inbox.
        </FormMessage>
      )}
      <Button type="button" variant="link" className="w-full" onClick={onBack}>
        Use a different email
      </Button>
    </div>
  );
}
