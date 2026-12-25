import { z } from '@/lib/validations/zod';
import { calendarDate, text } from './common';

export const NoteUpsertSchema = z.object({
  date: calendarDate,
  // Blank text removes a saved entry.
  content: text().max(10000, 'Keep the entry to 10,000 characters or fewer.'),
});

export type NoteUpsertInput = z.infer<typeof NoteUpsertSchema>;
