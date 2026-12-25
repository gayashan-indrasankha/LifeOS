import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { LandingPage } from '@/components/landing/landing-page';
import { getCurrentUser } from '@/lib/auth/session';

export const metadata: Metadata = {
  title: { absolute: 'LifeOS | Tasks, habits and goals in one private place' },
  alternates: { canonical: '/' },
};

export default async function RootPage() {
  if (await getCurrentUser()) redirect('/dashboard');

  // Someone who opened the installed app already has LifeOS.
  const userAgent = (await headers()).get('user-agent') ?? '';
  if (/LifeOSAndroid|Electron/.test(userAgent)) redirect('/login');

  return <LandingPage />;
}
