/** Used until the browser reports the user's own zone at sign-up. */
export const DEFAULT_TIMEZONE = 'UTC';

export function isValidTimezone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}
