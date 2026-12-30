import type { Metadata } from 'next';
import Link from 'next/link';
import { ContactLink, LegalHeading, LegalSection } from '@/components/legal/legal-text';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = {
  title: 'Delete your account',
  description: 'How to delete your LifeOS account and everything in it.',
  alternates: { canonical: '/delete-account' },
};

export default function DeleteAccountPage() {
  return (
    <article>
      <LegalHeading title="Delete your LifeOS account">
        <p>
          You can delete your account and all of its data yourself, in the app or on this website.
          You do not need to have the app installed.
        </p>
      </LegalHeading>

      <LegalSection title="Steps">
        <ol>
          <li>Log in and open Settings.</li>
          <li>Under “Account and security”, find “Delete account” and choose it.</li>
          <li>Download a backup first if you want to keep a copy.</li>
          <li>Enter your password and choose “Delete my account permanently”.</li>
        </ol>
        <Button asChild className="mt-2">
          <Link href="/settings">Go to Settings</Link>
        </Button>
      </LegalSection>

      <LegalSection title="What is deleted">
        <p>
          Your name, email address, password and sign-in records, and everything you added: goals,
          projects, tasks, habits, notes, reviews, meals, weight, practice records and job
          applications. This happens at once and cannot be undone.
        </p>
      </LegalSection>

      <LegalSection title="What can remain for a while">
        <ul>
          <li>Copies in database backups, which are gone within 30 days.</li>
          <li>
            Emails already sent to you, in the mailbox LifeOS sends from. You can ask for them to be
            deleted.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="Delete only some data">
        <p>
          You do not have to delete the account. Goals, tasks, habits and notes can each be removed
          where you added them.
        </p>
      </LegalSection>

      <LegalSection title="If you cannot log in">
        <p>
          <Link
            href="/forgot-password"
            className="font-medium text-primary underline underline-offset-4"
          >
            Reset your password
          </Link>{' '}
          first, then follow the steps above. If that does not work, ask for the deletion through{' '}
          <ContactLink />. Say which email address the account uses, but never send your password.
        </p>
      </LegalSection>
    </article>
  );
}
