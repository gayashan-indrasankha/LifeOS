import Link from 'next/link';
import { AuthShell } from '@/components/auth/auth-shell';
import { ForgotPasswordForm } from '@/components/auth/forgot-password-form';
import { FormMessage } from '@/components/auth/form-parts';
import { emailEnabled } from '@/lib/auth/server';

export const metadata = { title: 'Reset your password' };

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      eyebrow="Account recovery"
      title="Reset your password"
      description="We will email you a code to choose a new one."
      aside={{
        heading: 'Back to your plan in a minute.',
        text: 'Your goals, habits and notes stay exactly as you left them.',
        note: 'Codes expire after 10 minutes and work once.',
        footer: 'Never share a code with anyone.',
      }}
      footer={
        <Link href="/login" className="font-medium text-primary underline-offset-4 hover:underline">
          Back to log in
        </Link>
      }
    >
      {emailEnabled ? (
        <ForgotPasswordForm />
      ) : (
        <FormMessage tone="info">
          This copy of LifeOS keeps everything on your device and cannot send email, so a password
          cannot be reset here.
        </FormMessage>
      )}
    </AuthShell>
  );
}
