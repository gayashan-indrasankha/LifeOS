type LogContext = Record<string, string | number | boolean | null | undefined>;

interface ErrorDetails {
  name: string;
  code?: string;
  constraint?: string;
  digest?: string;
  message?: string;
}

const text = (value: unknown) => (typeof value === 'string' ? value : undefined);

/**
 * Describe an error without its private parts. Drizzle puts the SQL and every
 * bound value in `message`, which would copy journal text or an email address
 * into the hosting provider's logs, so database errors keep only their code.
 */
export function describeError(error: unknown): ErrorDetails {
  if (!(error instanceof Error)) return { name: typeof error };
  const cause = error.cause as Record<string, unknown> | undefined;
  const source = error as unknown as Record<string, unknown>;
  const code = text(source.code) ?? text(cause?.code);
  const constraint = text(source.constraint_name) ?? text(cause?.constraint_name);
  const fromDatabase = 'query' in source || 'query' in (cause ?? {}) || Boolean(constraint);
  return {
    name: error.name,
    code,
    constraint,
    digest: text(source.digest),
    message: fromDatabase ? undefined : error.message,
  };
}

/** One JSON line per event, so the host's log search can filter on fields. */
export function logError(event: string, error: unknown, context: LogContext = {}) {
  console.error(JSON.stringify({ level: 'error', event, ...context, error: describeError(error) }));
}

export function logWarning(event: string, context: LogContext = {}) {
  console.warn(JSON.stringify({ level: 'warn', event, ...context }));
}
