'use client';

import { useEffect, useState } from 'react';
import { formatInTimeZone } from 'date-fns-tz';
import {
  deleteInterviewPracticeAction,
  updateInterviewPracticeAction,
} from '@/lib/actions/practice-actions';
import { DeleteButton } from '@/components/shared/delete-button';
import { formatDate } from '@/components/shared/format-day';
import { ActionForm } from './action-form';
import { EditPracticeButton } from './edit-practice-button';

type Practice = {
  id: string;
  date: string;
  createdAt: string;
  roleTrack: string;
  topic: string;
  type: string;
  durationMinutes: number | null;
};

const types: Record<string, string> = {
  mock: 'Mock interview',
  technical_question: 'Technical question',
  coding: 'Coding',
  explanation: 'Project explanation',
};
const field = 'field mt-1.5';
const label = 'block text-sm font-semibold text-foreground';

export function InterviewPracticeCard({
  practice,
  today,
  renderedAt,
  timezone,
}: {
  practice: Practice;
  today: string;
  renderedAt: string;
  timezone: string;
}) {
  const [localToday, setLocalToday] = useState(today);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    const mountedAt = Date.now();
    const appClockAtMount = new Date(renderedAt).getTime();
    const updateDay = () =>
      setLocalToday(
        formatInTimeZone(
          new Date(appClockAtMount + Date.now() - mountedAt),
          timezone,
          'yyyy-MM-dd',
        ),
      );
    updateDay();
    const timer = window.setInterval(updateDay, 1000);
    return () => window.clearInterval(timer);
  }, [renderedAt, timezone]);

  const canChange =
    formatInTimeZone(new Date(practice.createdAt), timezone, 'yyyy-MM-dd') === localToday;

  return (
    <article className="rounded-xl border bg-card p-4 text-sm">
      <p className="text-xs font-medium text-muted-foreground">
        {formatDate(practice.date)} · {practice.roleTrack}
      </p>
      <h2 className="mt-1 font-semibold">{practice.topic}</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        {types[practice.type] ?? practice.type.replaceAll('_', ' ')} ·{' '}
        {practice.durationMinutes == null ? 'Time not recorded' : `${practice.durationMinutes} min`}
      </p>
      {canChange && (
        <div className="-mb-2 mt-3 flex items-center justify-between gap-3 border-t pt-2">
          <EditPracticeButton expanded={editing} onClick={() => setEditing((open) => !open)} />
          <DeleteButton
            id={practice.id}
            label={`Delete ${practice.topic}`}
            title="Delete this practice?"
            description={`This removes “${practice.topic}” from your practice log. You cannot undo this.`}
            confirmLabel="Delete practice"
            success="Practice deleted"
            action={deleteInterviewPracticeAction}
          />
        </div>
      )}
      {canChange && editing && (
        <ActionForm
          action={updateInterviewPracticeAction}
          submitLabel="Save changes"
          className="mt-4 grid gap-3 border-t pt-4 sm:grid-cols-2"
        >
          <input type="hidden" name="id" value={practice.id} />
          <label className={label}>
            Date
            <input
              type="date"
              name="date"
              defaultValue={practice.date}
              max={localToday}
              required
              className={field}
            />
          </label>
          <label className={label}>
            Target role
            <select name="roleTrack" defaultValue={practice.roleTrack} className={field}>
              <option value="SE">SE</option>
              <option value="AI">AI</option>
              <option value="DevOps">DevOps</option>
              <option value="QA">QA</option>
            </select>
          </label>
          <label className={label}>
            Topic
            <input
              name="topic"
              defaultValue={practice.topic}
              maxLength={160}
              required
              className={field}
            />
          </label>
          <label className={label}>
            Practice type
            <select name="type" defaultValue={practice.type} className={field}>
              <option value="mock">Mock interview</option>
              <option value="technical_question">Technical question</option>
              <option value="coding">Coding</option>
              <option value="explanation">Project explanation</option>
            </select>
          </label>
          <label className={label}>
            Minutes
            <input
              type="number"
              name="durationMinutes"
              defaultValue={practice.durationMinutes ?? ''}
              min="1"
              max="1440"
              placeholder="e.g. 30"
              className={field}
            />
          </label>
        </ActionForm>
      )}
    </article>
  );
}
