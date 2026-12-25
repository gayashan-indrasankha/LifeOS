import Link from 'next/link';
import { ArrowRight, CircleAlert, Lightbulb } from 'lucide-react';
import type { NextStep } from '@/lib/analytics/monthly-review';
import { ReviewSection } from './review-section';

export function AdjustSection({ steps }: { steps: NextStep[] }) {
  return (
    <ReviewSection id="adjust" title="Adjust what comes next">
      <p className="text-sm text-muted-foreground">
        Suggestions based on what is recorded, not a judgment of your effort.
      </p>
      <ul className="grid gap-3 md:grid-cols-3">
        {steps.map((step) => (
          <li key={step.title} className="flex flex-col rounded-xl border bg-card p-4">
            <div className="flex items-start gap-2">
              {step.urgent ? (
                <CircleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
              ) : (
                <Lightbulb className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
              )}
              <div>
                <h3 className="text-sm font-bold">{step.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{step.detail}</p>
              </div>
            </div>
            <Link
              href={step.href}
              className="mt-auto inline-flex min-h-11 items-center gap-1 self-start pt-2 text-sm font-semibold text-primary hover:underline"
            >
              {step.cta} <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </ReviewSection>
  );
}
