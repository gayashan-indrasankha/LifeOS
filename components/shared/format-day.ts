function parts(date: string) {
  return new Date(`${date}T12:00:00Z`);
}

function format(date: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }).format(parts(date));
}

/** "Thu, Oct 8". With `today`, nearby days read as words and other years show the year. */
export function formatDay(date: string, today?: string) {
  if (today) {
    const distance = Math.round((parts(date).getTime() - parts(today).getTime()) / 86_400_000);
    if (distance === 0) return 'Today';
    if (distance === 1) return 'Tomorrow';
    if (distance === -1) return 'Yesterday';
    if (date.slice(0, 4) !== today.slice(0, 4)) return formatDate(date);
  }
  return format(date, { weekday: 'short', month: 'short', day: 'numeric' });
}

/** "Oct 8, 2026" */
export function formatDate(date: string) {
  return format(date, { month: 'short', day: 'numeric', year: 'numeric' });
}

/** "Oct 8" */
export function formatShortDay(date: string) {
  return format(date, { month: 'short', day: 'numeric' });
}
