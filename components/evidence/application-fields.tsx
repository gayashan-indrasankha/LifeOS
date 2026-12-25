import type { ReactNode } from 'react';
import type { internshipApplications } from '@/lib/db/schema';
import { roleTracks } from './stages';

type Application = typeof internshipApplications.$inferSelect;

const label = 'block text-sm font-medium';
const field = 'field mt-1.5';

/** The fields of an application, shared by the add and edit forms. */
export function ApplicationFields({
  application,
  children,
}: {
  application?: Application;
  /** Stage and date fields, which differ between adding and editing. */
  children: ReactNode;
}) {
  return (
    <>
      <label className={label}>
        Company
        <input
          name="company"
          maxLength={160}
          required
          defaultValue={application?.company}
          className={field}
        />
      </label>
      <label className={label}>
        Role title
        <input
          name="roleTitle"
          maxLength={160}
          required
          defaultValue={application?.roleTitle}
          className={field}
        />
      </label>
      <label className={label}>
        Track
        <select name="roleTrack" defaultValue={application?.roleTrack} className={field}>
          {roleTracks.map((track) => (
            <option key={track}>{track}</option>
          ))}
        </select>
      </label>
      {children}
      <label className={label}>
        Follow-up date
        <input
          type="date"
          name="followUpDate"
          defaultValue={application?.followUpDate ?? ''}
          className={field}
        />
      </label>
      <label className={label}>
        Application URL
        <input
          type="url"
          name="url"
          defaultValue={application?.url ?? ''}
          placeholder="https://…"
          className={field}
        />
      </label>
      <label className={label}>
        Location
        <input
          name="location"
          maxLength={160}
          defaultValue={application?.location ?? ''}
          className={field}
        />
      </label>
      <label className={label}>
        Arrangement
        <select name="arrangement" defaultValue={application?.arrangement ?? ''} className={field}>
          <option value="">Unspecified</option>
          <option value="onsite">On site</option>
          <option value="hybrid">Hybrid</option>
          <option value="remote">Remote</option>
        </select>
      </label>
      <label className={label}>
        Contact name
        <input
          name="contactName"
          maxLength={160}
          defaultValue={application?.contactName ?? ''}
          className={field}
        />
      </label>
      <label className={`${label} col-span-full`}>
        Private note
        <textarea
          name="note"
          maxLength={2000}
          rows={3}
          defaultValue={application?.note ?? ''}
          className={field}
        />
      </label>
    </>
  );
}
