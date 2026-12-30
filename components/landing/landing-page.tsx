import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { BrandLogo } from '@/components/layout/brand-logo';
import { LegalLinks } from '@/components/legal/legal-links';
import { Button } from '@/components/ui/button';
import { ProductShot } from './product-shot';

const REPOSITORY_URL = 'https://github.com/gayashan-indrasankha/LifeOS';

const FEATURES = [
  {
    title: 'A month of habits at a glance',
    text: 'Check off today or yesterday and see how close each habit is to its monthly goal. Schedules can be daily, on set weekdays, or a number of times a week.',
    shot: 'habits',
    height: 896,
    alt: 'Monthly habit tracker with six habits, their goals, progress and daily checks',
  },
  {
    title: 'A week you can still change',
    text: 'Give each task a day and move it when plans shift. Anything you did not finish is carried over to today, so it is never lost in last week.',
    shot: 'week',
    height: 840,
    alt: 'Week plan with tasks listed under Friday, one of them marked as carried over',
  },
  {
    title: 'Applications without a spreadsheet',
    text: 'Keep every internship application with its stage, history and next follow-up. Interview and English practice live beside it.',
    shot: 'career',
    height: 980,
    alt: 'Career page with counts by stage and cards for two internship applications',
  },
];

const STEPS = [
  {
    title: 'Add what matters',
    text: 'Write down a goal, split it into tasks, and pick a few habits. A starter plan can fill in the first ones.',
  },
  {
    title: 'Choose up to three focus tasks',
    text: 'Today shows those first, then your habits and everything else that is due.',
  },
  {
    title: 'Look back each month',
    text: 'Monthly insights show what you finished, which habits held, and which goals need a next step.',
  },
];

const ENGINEERING = [
  {
    term: 'Application',
    text: 'Next.js App Router, React and TypeScript. Pages load data on the server, and forms call validated server actions.',
  },
  {
    term: 'Data',
    text: 'PostgreSQL with Drizzle ORM and versioned migrations. Every query is limited to the signed-in user.',
  },
  {
    term: 'Accounts',
    text: 'Email codes for sign-up and password reset, a list of signed-in devices, and a strict content security policy.',
  },
  {
    term: 'Offline apps',
    text: 'The same build runs on Windows and Android with its own embedded PostgreSQL database.',
  },
  {
    term: 'Quality',
    text: 'Unit, integration and browser tests, with type checks and linting on every pull request.',
  },
];

function GitHubLink({ children }: { children: string }) {
  return (
    <a
      href={REPOSITORY_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary hover:underline"
    >
      {children}
      <ArrowUpRight aria-hidden="true" className="size-4" />
    </a>
  );
}

export function LandingPage() {
  return (
    <div className="overflow-x-clip">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <BrandLogo className="h-10 w-32 sm:h-12 sm:w-44" />
        <nav aria-label="Account" className="flex items-center gap-1 sm:gap-2">
          <Button asChild variant="ghost">
            <Link href="/login">Log in</Link>
          </Button>
          <Button asChild className="max-sm:hidden">
            <Link href="/register">Create account</Link>
          </Button>
        </nav>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-4 pt-10 sm:px-6 sm:pt-16">
          <h1 className="max-w-3xl text-balance text-4xl font-bold leading-[1.1] tracking-tight sm:text-6xl">
            Know what to do today, and why it matters.
          </h1>
          <p className="mt-5 max-w-xl text-pretty text-lg leading-8 text-muted-foreground">
            LifeOS keeps your tasks, habits, goals and internship applications in one private place,
            so each day starts with a short list.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Button asChild size="lg">
              <Link href="/register">Create account</Link>
            </Button>
            <GitHubLink>View the code on GitHub</GitHubLink>
          </div>

          <div className="relative mt-12 pb-10 sm:mt-16 sm:pb-16">
            <ProductShot
              name="today"
              alt="Today page with a suggested first task, three focus tasks and today’s habits"
              width={2240}
              height={1400}
              sizes="(min-width: 1152px) 1104px, 100vw"
              className="shadow-xl max-sm:hidden"
            />
            <ProductShot
              name="phone"
              alt="The same Today page on a phone, with a navigation bar at the bottom"
              width={780}
              height={1560}
              sizes="(min-width: 640px) 220px, 300px"
              className="mx-auto w-72 rounded-3xl shadow-xl sm:absolute sm:-right-2 sm:bottom-0 sm:w-44 lg:w-56"
            />
          </div>
        </section>

        <section aria-label="Features" className="mx-auto max-w-6xl px-4 sm:px-6">
          {FEATURES.map((feature) => (
            <div
              key={feature.shot}
              className="grid items-center gap-6 border-t py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-14 lg:py-20"
            >
              <div>
                <h2 className="text-balance text-2xl font-bold tracking-tight sm:text-3xl">
                  {feature.title}
                </h2>
                <p className="mt-3 max-w-lg leading-7 text-muted-foreground">{feature.text}</p>
              </div>
              <ProductShot
                name={feature.shot}
                alt={feature.alt}
                width={1708}
                height={feature.height}
                sizes="(min-width: 1024px) 700px, (min-width: 640px) 100vw, 190vw"
                zoomOnPhone
              />
            </div>
          ))}
        </section>

        <section className="border-y bg-card">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">How it works</h2>
            <ol className="mt-8 grid gap-8 md:grid-cols-3 md:gap-10">
              {STEPS.map((step, index) => (
                <li key={step.title} className="border-t-2 border-primary pt-4">
                  <h3 className="font-semibold">
                    {index + 1}. {step.title}
                  </h3>
                  <p className="mt-2 leading-7 text-muted-foreground">{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-14">
          <div>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">How it is built</h2>
            <p className="mt-3 leading-7 text-muted-foreground">
              LifeOS is a personal project, and all of its code is public.
            </p>
            <GitHubLink>Read the source</GitHubLink>
          </div>
          <dl className="divide-y border-y">
            {ENGINEERING.map((item) => (
              <div key={item.term} className="grid gap-1 py-4 sm:grid-cols-[9rem_1fr] sm:gap-6">
                <dt className="font-semibold">{item.term}</dt>
                <dd className="leading-7 text-muted-foreground">{item.text}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 sm:px-6">
          <p className="font-semibold">Start with one task for today.</p>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link href="/login">Log in</Link>
            </Button>
            <Button asChild>
              <Link href="/register">Create account</Link>
            </Button>
          </div>
        </div>
        <LegalLinks className="mx-auto max-w-6xl px-4 pb-6 sm:px-6" />
      </footer>
    </div>
  );
}
