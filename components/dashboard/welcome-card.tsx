import Link from 'next/link';
import { Button } from '@/components/ui/button';

const steps = [
  {
    title: 'Set a goal',
    detail: 'Something you want to be true in a few months.',
    href: '/goals?view=goals',
    action: 'Add a goal',
  },
  {
    title: 'Add a habit',
    detail: 'The small thing you repeat to get there.',
    href: '/habits/new',
    action: 'Add a habit',
  },
  {
    title: 'Plan a task',
    detail: 'One concrete step you can do this week.',
    href: '/goals',
    action: 'Add a task',
  },
];

/** Replaces the empty charts until there is something to chart. */
export function WelcomeCard({ name }: { name: string | null }) {
  return (
    <section aria-labelledby="welcome-heading" className="rounded-2xl border bg-card p-5 sm:p-8">
      <h2 id="welcome-heading" className="text-xl font-bold tracking-tight sm:text-2xl">
        {name ? `Welcome, ${name}` : 'Welcome to LifeOS'}
      </h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
        Your progress shows up here once you have something to track. Start with any of these three,
        or preview the starter plan and change it to fit.
      </p>
      <ol className="mt-6 divide-y border-y">
        {steps.map((step, index) => (
          <li
            key={step.title}
            className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex gap-4">
              <span
                aria-hidden="true"
                className="w-5 shrink-0 text-lg font-semibold tabular-nums text-primary"
              >
                {index + 1}
              </span>
              <div>
                <h3 className="font-semibold">{step.title}</h3>
                <p className="mt-0.5 text-sm text-muted-foreground">{step.detail}</p>
              </div>
            </div>
            <Button asChild variant="outline" className="shrink-0">
              <Link href={step.href}>{step.action}</Link>
            </Button>
          </li>
        ))}
      </ol>
      <Button asChild className="mt-6 w-full sm:w-auto">
        <Link href="/settings/life-os">Preview the starter plan</Link>
      </Button>
    </section>
  );
}
