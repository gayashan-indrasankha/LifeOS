import type { applicationStageHistory, internshipApplications } from '@/lib/db/schema';
import {
  changeApplicationStageAction,
  createApplicationFollowUpAction,
  saveApplicationAction,
} from '@/lib/actions/application-actions';
import { toDateString, toZonedTime } from '@/lib/utils/date';
import { ActionForm } from '@/components/life/action-form';
import { ApplicationActionPanels } from '@/components/life/application-action-panels';
import { ApplicationStageFields } from '@/components/life/application-stage-fields';
import { DeleteApplicationButton } from '@/components/life/delete-application-button';
import { formatDate, formatDay } from '@/components/shared/format-day';
import { ApplicationFields } from './application-fields';
import { applicationStages, stageLabel } from './stages';

type Application = typeof internshipApplications.$inferSelect;
type StageEvent = typeof applicationStageHistory.$inferSelect;

function stageTone(stage: string) {
  if (stage === 'rejected' || stage === 'withdrawn') return 'bg-destructive/10 text-destructive';
  if (stage === 'offer') return 'bg-success/10 text-success';
  if (stage === 'saved') return 'bg-muted text-muted-foreground';
  return 'bg-primary/10 text-primary';
}

export function ApplicationCard({
  application,
  history,
  today,
  timezone,
}: {
  application: Application;
  history: StageEvent[];
  today: string;
  timezone: string;
}) {
  // The applied stage always shares the submission date, which can be corrected later.
  const stageDate = (event: StageEvent) =>
    (event.toStage === 'applied' ? application.appliedOn : null) ?? event.stageOn;
  const stageSince = history[0] ? stageDate(history[0]) : null;
  const overdue = Boolean(application.followUpDate && application.followUpDate < today);
  const facts = [
    application.roleTrack,
    application.location,
    application.arrangement &&
      { onsite: 'On site', hybrid: 'Hybrid', remote: 'Remote' }[application.arrangement],
  ].filter(Boolean);

  return (
    <article className="min-w-0 rounded-2xl border bg-card p-4 text-sm sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="break-words text-base font-semibold leading-snug">
            {application.company}
          </h2>
          <p className="mt-0.5 break-words">{application.roleTitle}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{facts.join(' · ')}</p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${stageTone(application.stage)}`}
        >
          {stageLabel(application.stage)}
        </span>
      </div>
      <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1">
        <dt className="text-muted-foreground">Application</dt>
        <dd>
          {application.appliedOn
            ? `Submitted ${formatDate(application.appliedOn)}`
            : 'Not submitted'}
        </dd>
        {stageSince && (
          <>
            <dt className="text-muted-foreground">Current stage since</dt>
            <dd>{formatDate(stageSince)}</dd>
          </>
        )}
        {application.followUpDate && (
          <>
            <dt className="text-muted-foreground">Follow-up</dt>
            <dd className={overdue ? 'font-semibold text-destructive' : ''}>
              {formatDay(application.followUpDate, today)}
              {overdue && ' · Overdue'}
              {application.followUpTaskId && (
                <span className="font-normal text-muted-foreground"> · Task created</span>
              )}
            </dd>
          </>
        )}
      </dl>
      {application.followUpDate && !application.followUpTaskId && (
        <ActionForm
          action={createApplicationFollowUpAction}
          submitLabel="Create follow-up task"
          buttonVariant="secondary"
          showSuccess={false}
          successToast="Follow-up task created"
          className="mt-3"
        >
          <input type="hidden" name="id" value={application.id} />
        </ActionForm>
      )}
      <ApplicationActionPanels
        edit={
          <ActionForm
            action={saveApplicationAction}
            submitLabel="Save application"
            showSuccess={false}
            successConfirmation="Updated"
            className="grid gap-4 sm:grid-cols-2"
          >
            <input type="hidden" name="id" value={application.id} />
            <ApplicationFields application={application}>
              <label className="block text-sm font-medium">
                Application date
                <input
                  type="date"
                  name="appliedOn"
                  defaultValue={application.appliedOn ?? ''}
                  max={today}
                  className="field mt-1.5"
                />
              </label>
            </ApplicationFields>
          </ActionForm>
        }
        stage={
          <ActionForm
            action={changeApplicationStageAction}
            submitLabel="Record stage"
            showSuccess={false}
            successConfirmation="Stage recorded"
            className="grid gap-4"
          >
            <input type="hidden" name="id" value={application.id} />
            <ApplicationStageFields
              key={`${application.stage}-${application.appliedOn ?? ''}`}
              options={applicationStages.filter(
                ([key]) => key !== 'saved' || !application.appliedOn,
              )}
              today={today}
              mode="update"
              initialStage={application.stage}
              submittedOn={application.appliedOn}
            />
          </ActionForm>
        }
        history={
          <ol className="space-y-2">
            {history.map((event) => {
              const date = stageDate(event) ?? toDateString(toZonedTime(event.changedAt, timezone));
              return (
                <li key={event.id} className="flex flex-wrap justify-between gap-x-3">
                  <span>
                    {stageLabel(event.fromStage)} → {stageLabel(event.toStage)}
                  </span>
                  <span className="text-muted-foreground">{formatDate(date)}</span>
                </li>
              );
            })}
          </ol>
        }
        remove={<DeleteApplicationButton id={application.id} company={application.company} />}
      />
    </article>
  );
}
