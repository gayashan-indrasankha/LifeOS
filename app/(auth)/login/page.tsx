import Link from 'next/link';
import { AuthShell } from '@/components/auth/auth-shell';
import { SignInForm } from '@/components/auth/sign-in-form';
import { safeNextPath } from '@/lib/auth/redirect';
import { emailEnabled } from '@/lib/auth/server';

export const metadata = { title: 'Log in' };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const nextPath = safeNextPath((await searchParams).next);

  return (
    <AuthShell
      eyebrow="Welcome back"
      title="Log in to LifeOS"
      description="Continue where you left off."
      aside={{
        heading: 'Build a rhythm you can keep.',
        text: 'A calm space to see your progress, one day at a time.',
        note: 'Your habits, your pace.',
        footer: 'Small actions add up.',
      }}
      footer={
        <>
          New to LifeOS?{' '}
          <Link
            href="/register"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Create an account
          </Link>
        </>
      }
    >
      <SignInForm nextPath={nextPath} canResetPassword={emailEnabled} />
    </AuthShell>
  );
}
