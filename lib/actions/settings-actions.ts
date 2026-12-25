'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth/session';
import { UserSettingsSchema } from '@/lib/validations/settings';
import { saveTheme, upsertUserSettings } from '@/lib/dal/user-settings';
import { runAction } from './run-action';

export type SettingsActionState = {
  error?: string;
  fieldErrors?: Record<string, string[]>;
  success?: boolean;
};

export async function updateSettingsAction(
  _prevState: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  return runAction<SettingsActionState>('updateSettings', async () => {
    const user = await getCurrentUser();
    if (!user) return { error: 'Unauthorized' };

    const parsed = UserSettingsSchema.safeParse({
      timezone: formData.get('timezone'),
      // Number(null) is 0, which would silently mean Sunday.
      weekStartsOn: Number(formData.get('weekStartsOn') ?? NaN),
      theme: formData.get('theme'),
    });
    if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };

    await upsertUserSettings(user.id, parsed.data);
    // The timezone and week start decide what every page shows as "today".
    revalidatePath('/', 'layout');
    return { success: true };
  });
}

export async function updateThemePreferenceAction(theme: string): Promise<SettingsActionState> {
  return runAction<SettingsActionState>('updateTheme', async () => {
    const user = await getCurrentUser();
    if (!user) return { error: 'Unauthorized' };
    if (theme !== 'light' && theme !== 'dark') return { error: 'Invalid theme.' };
    await saveTheme(user.id, theme);
    return { success: true };
  });
}
