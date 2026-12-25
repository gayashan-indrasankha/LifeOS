import { z } from '@/lib/validations/zod';
import { isValidTimezone } from '@/lib/utils/timezone';

export const UserSettingsSchema = z.object({
  timezone: z
    .string()
    .min(1, 'Timezone is required')
    .max(60)
    .refine(isValidTimezone, 'Choose a valid IANA timezone'),
  weekStartsOn: z.number().int().min(0, 'Week starts on must be 0 (Sun) to 6 (Sat)').max(6),
  theme: z.enum(['light', 'dark', 'system']),
});

export type UserSettingsInput = z.infer<typeof UserSettingsSchema>;
