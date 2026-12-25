import { and, eq } from 'drizzle-orm';
import { db, type DB } from '@/lib/db';
import { goals, habits, projects, subjects, tasks } from '@/lib/db/schema';

/** The pool, or the transaction that a caller already holds. */
export type Executor = Pick<DB, 'select' | 'insert' | 'update' | 'delete'>;

const owns =
  (table: typeof goals | typeof habits | typeof projects | typeof subjects | typeof tasks) =>
  async (userId: string, id: string, executor: Executor = db) =>
    (
      await executor
        .select({ id: table.id })
        .from(table)
        .where(and(eq(table.userId, userId), eq(table.id, id)))
        .limit(1)
    ).length > 0;

export const ownsGoal = owns(goals);
export const ownsHabit = owns(habits);
export const ownsProject = owns(projects);
export const ownsSubject = owns(subjects);
export const ownsTask = owns(tasks);
