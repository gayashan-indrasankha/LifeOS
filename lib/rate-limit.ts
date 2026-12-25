import { createHmac } from 'node:crypto';
import { lt, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { requestLimits } from '@/lib/db/schema';

export interface RateLimit {
  max: number;
  windowSeconds: number;
}

/**
 * Count one use of `key` and report whether it is still within the limit.
 *
 * The counter lives in PostgreSQL because serverless instances do not share
 * memory. One upsert both reads and writes it, so parallel requests cannot
 * slip past the limit together.
 */
export async function consumeRateLimit(key: string, { max, windowSeconds }: RateLimit) {
  const resetsAt = sql`now() + make_interval(secs => ${windowSeconds})`;
  const expired = sql`${requestLimits.resetsAt} <= now()`;
  const [row] = await db
    .insert(requestLimits)
    .values({ key, count: 1, resetsAt })
    .onConflictDoUpdate({
      target: requestLimits.key,
      set: {
        count: sql`CASE WHEN ${expired} THEN 1 ELSE ${requestLimits.count} + 1 END`,
        resetsAt: sql`CASE WHEN ${expired} THEN ${resetsAt} ELSE ${requestLimits.resetsAt} END`,
      },
    })
    .returning({
      count: requestLimits.count,
      retryAfter: sql<number>`ceil(extract(epoch from ${requestLimits.resetsAt} - now()))::int`,
    });

  // Occasional cleanup keeps the table small without a scheduled job.
  if (Math.random() < 0.01)
    await db.delete(requestLimits).where(lt(requestLimits.resetsAt, sql`now()`));

  return { allowed: row.count <= max, retryAfter: Math.max(1, row.retryAfter) };
}

/** Identify an email address in a counter without storing the address itself. */
export function emailLimitKey(scope: string, email: string) {
  const digest = createHmac('sha256', process.env.BETTER_AUTH_SECRET ?? '')
    .update(email.trim().toLowerCase())
    .digest('hex');
  return `${scope}:${digest}`;
}
