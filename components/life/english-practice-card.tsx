'use client';

import { useEffect, useState } from 'react';
import { formatInTimeZone } from 'date-fns-tz';
import {
  deleteEnglishPracticeAction,
  updateEnglishPracticeAction,
} from '@/lib/actions/practice-actions';
import { DeleteButton } from '@/components/shared/delete-button';
import { formatDate } from '@/components/shared/format-day';
import { ActionForm } from './action-form';
import { EditPracticeButton } from './edit-practice-button';

type Practice = {
  id: string;
  date: string;
  createdAt: string;
  type: string;
  topic: string;
  durationMinutes: number;
};

const types: Record<string, string> = {
  free_speaking: 'Free speaking',
  technical_explanation: 'Technical explanation',
  mock_interview: 'Mock interview',
  conversation: 'Conversation',
  grammar: 'Grammar practice',
  pronunciation: 'Pronunciation',
};
const field = 'field mt-1.5';
const label = 'block text-sm font-semibold text-foreground';

export function EnglishPracticeCard({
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
      <p className="text-xs font-medium text-muted-foreground">{formatDate(practice.date)}</p>
      <h2 className="mt-1 font-semibold">{practice.topic}</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        {types[practice.type] ?? practice.type.replaceAll('_', ' ')} · {practice.durationMinutes}{' '}
        min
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
            action={deleteEnglishPracticeAction}
          />
        </div>
      )}
      {canChange && editing && (
        <ActionForm
          action={updateEnglishPracticeAction}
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
            Type
            <select name="type" defaultValue={practice.type} className={field}>
              {Object.entries(types).map(([value, text]) => (
                <option key={value} value={value}>
                  {text}
                </option>
              ))}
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
            Minutes
            <input
              type="number"
              name="durationMinutes"
              defaultValue={practice.durationMinutes}
              min="1"
              max="1440"
              required
              className={field}
            />
          </label>
        </ActionForm>
      )}
    </article>
  );
}
