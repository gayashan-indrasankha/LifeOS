'use client';

import { useActionState, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { applyLifeTemplateAction, previewLifeTemplateAction } from '@/lib/actions/template-actions';
import type { LifeActionState } from '@/lib/actions/shared';
import { PageHeader } from '@/components/shared/page-header';
import { runAction } from '@/components/shared/run-action';
import { Button } from '@/components/ui/button';
import { sectionLabels } from '@/lib/life-os/preset';
import { formatDay } from '@/components/shared/format-day';
import type { Plan } from '@/lib/life-os/install';

const sectionDetails: Record<keyof typeof sectionLabels, string> = {
  university: 'An education goal, five starter tasks and a study habit.',
  industry: 'A project goal and milestones you can assign to days in Week.',
  career: 'Software Engineering and AI Engineering goals, projects and milestones.',
  interview: 'A goal and three starter tasks. Record your practice in Career.',
  english: 'A speaking goal and habit. Record your practice in Career.',
  fitness: 'A weight goal and gym and weigh-in habits; record measurements on Today.',
  nutrition: 'Six blank meal slots to plan in Settings and log on Today.',
  recovery: 'Reading, meditation, sleep and attention routines.',
};

export function LifeOsSetup() {
  const formRef = useRef<HTMLFormElement>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [installedNeedsInput, setInstalledNeedsInput] = useState<string[]>([]);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [state, installAction, installing] = useActionState(
    async (previous: LifeActionState, form: FormData) => {
      const outcome = await runAction(() => applyLifeTemplateAction(previous, form));
      if (outcome.success) {
        setInstalledNeedsInput(plan?.needsInput ?? []);
        setPlan(null);
      }
      return outcome;
    },
    {},
  );

  function preview() {
    const form = formRef.current;
    if (!form) return;
    const confirmation = form.elements.namedItem('confirm');
    if (confirmation instanceof HTMLInputElement) confirmation.required = false;
    const valid = form.reportValidity();
    if (confirmation instanceof HTMLInputElement) confirmation.required = true;
    if (!valid) return;
    const data = new FormData(form);
    startTransition(async () => {
      const result = await runAction(() => previewLifeTemplateAction(data));
      setPlan(result.plan ?? null);
      setPreviewError(result.error ?? null);
    });
  }

  const grouped = plan
    ? Object.entries(sectionLabels)
        .map(([section, label]) => ({
          section,
          label,
          items: plan.items.filter((item) => item.section === section),
        }))
        .filter((group) => group.items.length)
    : [];
  const count = (status: string) =>
    plan?.items.filter((item) => item.status === status).length ?? 0;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Starter plan"
        description="Pick the areas you want. You see every goal, task and habit before anything is added, and what you already have stays as it is."
      />
      <form
        ref={formRef}
        action={installAction}
        onChange={(event) => {
          if (!(event.target instanceof HTMLInputElement) || event.target.name !== 'confirm') {
            setPlan(null);
            setPreviewError(null);
          }
        }}
        className="space-y-6"
      >
        <section className="rounded-2xl border bg-card p-4 sm:p-6 space-y-4">
          <h2 className="text-xl font-semibold">Choose sections</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {(Object.entries(sectionLabels) as [keyof typeof sectionLabels, string][]).map(
              ([value, label]) => (
                <label
                  key={value}
                  className="flex cursor-pointer gap-3 rounded-xl border p-4 focus-within:ring-2 focus-within:ring-primary"
                >
                  <input
                    type="checkbox"
                    name="section"
                    value={value}
                    defaultChecked
                    className="mt-0.5"
                  />
                  <span>
                    <strong className="block">{label}</strong>
                    <span className="text-sm text-muted-foreground">{sectionDetails[value]}</span>
                  </span>
                </label>
              ),
            )}
          </div>
          <Button type="button" onClick={preview} disabled={pending}>
            {pending ? 'Checking…' : 'Preview changes'}
          </Button>
          {previewError && (
            <p role="alert" className="text-sm text-destructive">
              {previewError}
            </p>
          )}
        </section>
        {plan && (
          <section
            className="rounded-2xl border bg-card p-4 sm:p-6 space-y-5"
            aria-label="Setup preview"
          >
            <div>
              <h2 className="text-xl font-semibold">What will be added</h2>
              <p className="text-sm text-muted-foreground">
                Starts {formatDay(plan.today)}. Nothing is added until you confirm below.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-sm" aria-label="Preview counts">
              <span className="rounded-full bg-primary/10 px-3 py-1">{count('new')} new</span>
              <span className="rounded-full bg-muted px-3 py-1">{count('existing')} existing</span>
              <span className="rounded-full bg-muted px-3 py-1">
                {count('archived') + count('deleted')} archived or removed
              </span>
              <span className="rounded-full bg-warning/10 px-3 py-1 text-warning">
                {count('duplicate') + count('conflict')} to review
              </span>
            </div>
            {grouped.map((group) => (
              <details
                key={group.section}
                className="rounded-xl border"
                open={group.items.some((item) => item.status === 'conflict')}
              >
                <summary className="cursor-pointer p-4 font-semibold">
                  {group.label}{' '}
                  <span className="font-normal text-muted-foreground">({group.items.length})</span>
                </summary>
                <ul className="divide-y border-t">
                  {group.items.map((item) => (
                    <li
                      key={item.type + item.key}
                      className="flex flex-col gap-1 p-3 text-sm sm:flex-row sm:justify-between sm:gap-4"
                    >
                      <span>
                        <strong>{item.name}</strong>
                        <span className="block text-muted-foreground">
                          {item.type} · {item.detail}
                        </span>
                        {item.reason && (
                          <span className="block text-muted-foreground">{item.reason}</span>
                        )}
                      </span>
                      <span className="shrink-0 capitalize font-semibold">{item.status}</span>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
            <div className="rounded-xl bg-muted/40 p-4">
              <h3 className="font-semibold">Complete later with your own details</h3>
              <ul className="mt-2 list-disc pl-5 text-sm text-muted-foreground">
                {plan.needsInput.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" name="confirm" value="yes" required className="mt-0.5" />
              <span>Add the new items above. Everything I already have stays unchanged.</span>
            </label>
            <Button type="submit" disabled={installing}>
              {installing ? 'Adding…' : 'Add to my LifeOS'}
            </Button>
          </section>
        )}
        {state.error && (
          <p
            role="alert"
            className="rounded-xl border border-destructive p-4 text-sm text-destructive"
          >
            {state.error}
          </p>
        )}
        {state.success && (
          <div role="status" className="rounded-xl border p-4 text-sm space-y-3">
            <h2 className="text-lg font-semibold">Your plan is ready to use</h2>
            <p>{state.success}</p>
            <p>
              A few first tasks may already be on Today. Give the others a day in Week when you are
              ready for them.
            </p>
            <Button asChild>
              <Link href="/today">Open Today</Link>
            </Button>
            {installedNeedsInput.length > 0 && (
              <details className="rounded-lg border p-3">
                <summary className="cursor-pointer font-semibold">
                  Personalize later ({installedNeedsInput.length})
                </summary>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
                  {installedNeedsInput.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        )}
      </form>
    </div>
  );
}
