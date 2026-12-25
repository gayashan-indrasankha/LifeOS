import Link from 'next/link';
import type { applicationStageHistory, internshipApplications } from '@/lib/db/schema';
import { saveApplicationAction } from '@/lib/actions/application-actions';
import { ActionForm } from '@/components/life/action-form';
import { ApplicationStageFields } from '@/components/life/application-stage-fields';
import { AddPanel } from '@/components/shared/disclosure';
import { Pagination } from '@/components/shared/pagination';
import { Button } from '@/components/ui/button';
import { ApplicationCard } from './application-card';
import { ApplicationFields } from './application-fields';
import { StatRow } from './stat-row';
import { applicationStages, roleTracks } from './stages';

type Pipeline = {
  total: number;
  submitted: number;
  active: number;
  interviews: number;
  offers: number;
  overdue: number;
};

export function ApplicationsView({
  applications,
  history,
  pipeline,
  page,
  pages,
  track,
  stage,
  today,
  timezone,
}: {
  applications: (typeof internshipApplications.$inferSelect)[];
  history: (typeof applicationStageHistory.$inferSelect)[];
  pipeline: Pipeline;
  page: number;
  pages: number;
  track: string;
  stage: string;
  today: string;
  timezone: string;
}) {
  const pageHref = (next: number) => {
    const params = new URLSearchParams({ tab: 'applications', page: String(next) });
    if (track) params.set('track', track);
    if (stage) params.set('stage', stage);
    return `/goals/evidence?${params}`;
  };
  return (
    <section id="applications" aria-label="Applications" className="space-y-4">
      <AddPanel
        label="Add an opportunity"
        description="Track a role before or after you apply. Add the application date once you have submitted it."
      >
        <ActionForm
          action={saveApplicationAction}
          submitLabel="Save opportunity"
          showSuccess={false}
          successConfirmation="Saved"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          <ApplicationFields>
            <ApplicationStageFields options={applicationStages} today={today} mode="create" />
          </ApplicationFields>
        </ActionForm>
      </AddPanel>
      {pipeline.total > 0 ? (
        <>
          <StatRow
            label="Application summary"
            stats={[
              { name: 'Tracked', value: pipeline.total },
              { name: 'Submitted', value: pipeline.submitted },
              { name: 'Active', value: pipeline.active },
              { name: 'Interview stage', value: pipeline.interviews },
              { name: 'Offers', value: pipeline.offers },
              ...(pipeline.overdue
                ? [{ name: 'Overdue follow-ups', value: pipeline.overdue, alert: true }]
                : []),
            ]}
          />
          <form method="get" className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="tab" value="applications" />
            <select
              name="track"
              aria-label="Track"
              defaultValue={track}
              className="field min-w-32 flex-1 sm:max-w-44"
            >
              <option value="">All tracks</option>
              {roleTracks.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
            <select
              name="stage"
              aria-label="Stage"
              defaultValue={stage}
              className="field min-w-32 flex-1 sm:max-w-52"
            >
              <option value="">All stages</option>
              {applicationStages.map(([key, text]) => (
                <option key={key} value={key}>
                  {text}
                </option>
              ))}
            </select>
            <Button type="submit" variant="outline">
              Apply filters
            </Button>
            {(track || stage) && (
              <Button asChild variant="ghost">
                <Link href="/goals/evidence?tab=applications">Clear</Link>
              </Button>
            )}
          </form>
          <div className="grid items-start gap-3 lg:grid-cols-2">
            {applications.map((application) => (
              <ApplicationCard
                key={application.id}
                application={application}
                history={history.filter((event) => event.applicationId === application.id)}
                today={today}
                timezone={timezone}
              />
            ))}
          </div>
          {!applications.length && (
            <p className="rounded-2xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
              No applications match this filter.
            </p>
          )}
          <Pagination label="Application pages" page={page} pages={pages} href={pageHref} />
        </>
      ) : (
        <p className="rounded-2xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
          No opportunities yet. Save the first role you want to apply for.
        </p>
      )}
    </section>
  );
}
