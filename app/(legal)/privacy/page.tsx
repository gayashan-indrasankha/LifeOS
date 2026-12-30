import type { Metadata } from 'next';
import Link from 'next/link';
import { ContactLink, LegalHeading, LegalSection } from '@/components/legal/legal-text';

export const metadata: Metadata = {
  title: 'Privacy policy',
  description: 'What LifeOS stores about you, why, who processes it, and how to delete it.',
  alternates: { canonical: '/privacy' },
};

export default function PrivacyPage() {
  return (
    <article>
      <LegalHeading title="Privacy policy">
        <p>
          LifeOS is a planning app made and run by one person, Gayashan Indrasankha. This policy
          covers the LifeOS website and the online LifeOS apps for Android and Windows.
        </p>
        <p className="mt-2 text-sm">Last updated: December 30, 2026</p>
      </LegalHeading>

      <LegalSection title="In short">
        <ul>
          <li>LifeOS stores what you type into it, so that it can show it back to you.</li>
          <li>It has no ads and no tracking, and your data is never sold.</li>
          <li>You can download your data or delete your account at any time in Settings.</li>
        </ul>
      </LegalSection>

      <LegalSection title="What is stored">
        <ul>
          <li>
            <strong>Your account:</strong> name, email address, time zone, and your password in a
            scrambled form that cannot be read back.
          </li>
          <li>
            <strong>What you add:</strong> goals, projects, tasks, habits, journal notes, reviews,
            study and interview practice, and job applications.
          </li>
          <li>
            <strong>Health and fitness details, only if you enter them:</strong> meals, body weight
            and workout habits.
          </li>
          <li>
            <strong>Sign-in records:</strong> the IP address and browser of each device you are
            signed in on, so you can recognise them and sign them out.
          </li>
          <li>
            <strong>Short-lived security records:</strong> emailed codes, which work for ten
            minutes, and counters that limit repeated sign-in attempts.
          </li>
        </ul>
        <p>
          LifeOS does not ask for your location, contacts, photos, camera or microphone. The Android
          app opens a file only when you choose one to restore a backup.
        </p>
      </LegalSection>

      <LegalSection title="How it is used">
        <p>
          Your data is used to run LifeOS for you: to show your plans, sign you in, send you codes
          and security notices, and stop abuse. It is not used for advertising or to train AI
          models.
        </p>
      </LegalSection>

      <LegalSection title="Cookies">
        <p>
          LifeOS sets only the cookies needed to sign you in and to remember a trusted device. Your
          light or dark theme is remembered in your browser.
        </p>
      </LegalSection>

      <LegalSection title="Who processes it">
        <p>These companies handle data for LifeOS, and only to provide their service:</p>
        <ul>
          <li>
            <strong>Vercel</strong> runs the website and keeps short-lived technical logs, which can
            include IP addresses.
          </li>
          <li>
            <strong>Neon</strong> hosts the database.
          </li>
          <li>
            <strong>Google (Gmail)</strong> delivers the emails LifeOS sends you.
          </li>
        </ul>
        <p>
          Their servers may be outside your country. Data is otherwise shared only when the law
          requires it.
        </p>
      </LegalSection>

      <LegalSection title="How it is protected">
        <p>
          Connections are encrypted, every request is limited to the signed-in account, and you can
          turn on an emailed code as a second step at sign-in. The person who runs LifeOS can
          technically access the database, and does so only to keep the service working or to answer
          your request.
        </p>
      </LegalSection>

      <LegalSection title="How long it is kept">
        <p>
          Your data is kept until you delete it or your account. Deleting your account removes it
          from the live database at once. Copies in database backups are gone within 30 days. Emails
          already sent to you can remain in the mailbox LifeOS sends from; you can ask for them to
          be deleted.
        </p>
      </LegalSection>

      <LegalSection title="Your choices">
        <ul>
          <li>
            <strong>See or take your data:</strong> use “Export your data” in Settings.
          </li>
          <li>
            <strong>Correct it:</strong> edit any entry, or your name and email in Settings.
          </li>
          <li>
            <strong>Delete it:</strong> follow the steps on{' '}
            <Link
              href="/delete-account"
              className="font-medium text-primary underline underline-offset-4"
            >
              Delete your account
            </Link>
            .
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="Children">
        <p>LifeOS is not made for children under 13, and they should not create an account.</p>
      </LegalSection>

      <LegalSection title="The offline apps">
        <p>
          The offline Windows and Android versions keep everything in a database on your own device.
          None of that data reaches the companies above or the person who runs LifeOS.
        </p>
      </LegalSection>

      <LegalSection title="Changes and questions">
        <p>
          If this policy changes, the new version and its date appear here. For questions and
          privacy requests, use <ContactLink />.
        </p>
      </LegalSection>
    </article>
  );
}
