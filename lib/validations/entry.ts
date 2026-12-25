import { z } from '@/lib/validations/zod';
import { calendarDate } from './common';

export const ToggleEntrySchema = z.object({
  habitId: z.string().uuid('Invalid habit ID'),
  date: calendarDate,
  completed: z.boolean(),
});

export type ToggleEntryInput = z.infer<typeof ToggleEntrySchema>;
