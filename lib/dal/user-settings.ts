import { cache } from 'react';
import { eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { userSettings } from '@/lib/db/schema';
import type { UserSettingsInput } from '@/lib/validations/settings';
import { getTodayInTimezone, toDateString } from '@/lib/utils/date';
import { DEFAULT_TIMEZONE, isValidTimezone } from '@/lib/utils/timezone';

/**
 * Get settings for a user. Returns defaults if not set.
 */
export const getUserSettings = cache(async (userId: string) => {
  const result = await db
    .select()
    .from(userSettings)
    .where(eq(userSettings.userId, userId))
    .limit(1);

  const settings = result[0] ?? {
    userId,
    timezone: DEFAULT_TIMEZONE,
    weekStartsOn: 1,
    theme: 'system',
    flexibleCapacityMinutes: null,
    nutritionEnabled: false,
  };
  // An unknown zone would make every page that asks for "today" fail.
  return isValidTimezone(settings.timezone)
    ? settings
    : { ...settings, timezone: DEFAULT_TIMEZONE };
});

/** The user's current calendar day. Never call this inside a transaction: it uses the pool. */
export async function todayFor(userId: string) {
  const { timezone } = await getUserSettings(userId);
  return toDateString(getTodayInTimezone(timezone));
}

/** Store the browser's zone for a new account. An existing choice is never changed. */
export async function initializeUserSettings(userId: string, timezone: string) {
  await db
    .insert(userSettings)
    .values({ userId, timezone: isValidTimezone(timezone) ? timezone : DEFAULT_TIMEZONE })
    .onConflictDoNothing();
}

/** Save only the theme, so that it cannot overwrite a settings change made elsewhere. */
export async function saveTheme(userId: string, theme: UserSettingsInput['theme']) {
  await db
    .insert(userSettings)
    .values({ userId, theme })
    .onConflictDoUpdate({ target: userSettings.userId, set: { theme } });
}

/**
 * Upsert user settings.
 */
export async function upsertUserSettings(userId: string, input: UserSettingsInput) {
  const result = await db
    .insert(userSettings)
    .values({ userId, ...input })
    .onConflictDoUpdate({
      target: userSettings.userId,
      set: { ...input },
    })
    .returning();
  return result[0];
}
