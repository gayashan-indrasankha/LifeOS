import { and, asc, eq, isNotNull } from 'drizzle-orm';
import { tasks } from '@/lib/db/schema';
import type { Executor } from './ownership';

const prioritiesOn = (userId: string, date: string) =>
  and(eq(tasks.userId, userId), eq(tasks.scheduledDate, date), isNotNull(tasks.dailyPriority));

/** Task ids holding a priority slot on a day, in slot order. */
export async function getPriorityOrder(tx: Executor, userId: string, date: string) {
  const rows = await tx
    .select({ id: tasks.id })
    .from(tasks)
    .where(prioritiesOn(userId, date))
    .orderBy(asc(tasks.dailyPriority));
  return rows.map((row) => row.id);
}

/** Empty every slot first, because a unique index allows one task per slot. */
export const clearPriorities = (tx: Executor, userId: string, date: string) =>
  tx.update(tasks).set({ dailyPriority: null }).where(prioritiesOn(userId, date));

/** Close the gap after a task leaves a day, so slots stay 1, 2, 3. */
export async function compactPriorities(tx: Executor, userId: string, date: string) {
  const order = await getPriorityOrder(tx, userId, date);
  await clearPriorities(tx, userId, date);
  for (const [index, id] of order.entries())
    await tx
      .update(tasks)
      .set({ dailyPriority: index + 1 })
      .where(and(eq(tasks.userId, userId), eq(tasks.id, id)));
}
