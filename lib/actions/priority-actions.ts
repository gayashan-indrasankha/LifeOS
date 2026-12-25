'use server';

import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/lib/db';
import { dayPlans, tasks, users } from '@/lib/db/schema';
import { clearPriorities, compactPriorities, getPriorityOrder } from '@/lib/dal/task-priorities';
import { todayFor } from '@/lib/dal/user-settings';
import { planPriorityOrder } from '@/lib/planning/priorities';
import { dueDateAfterMove } from '@/lib/planning/task-recurrence';
import { UserFacingError } from '@/lib/utils/user-facing-error';
import { calendarDate } from '@/lib/validations/common';
import { DayModeSchema } from '@/lib/validations/life';
import { fail, invalid, refreshPlan, userAction } from './shared';

export const managePriorityAction = userAction('managePriority', async (userId, form) => {
  const parsed = z
    .object({
      id: z.uuid(),
      date: calendarDate,
      operation: z.enum(['assign', 'move', 'replace', 'remove']),
      rank: z.coerce.number().int().min(1).max(3).optional(),
      confirm: z.string().optional(),
    })
    .safeParse({
      id: form.get('id'),
      date: form.get('date'),
      operation: form.get('operation'),
      rank: form.get('rank') || undefined,
      confirm: form.get('confirm') || undefined,
    });
  if (!parsed.success) return invalid(parsed.error);
  const { id, date, operation, rank, confirm } = parsed.data;
  if (operation === 'replace' && confirm !== 'yes')
    return fail('Confirm which priority to replace.');
  await db.transaction(async (tx) => {
    await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for('update');
    const [target] = await tx
      .select()
      .from(tasks)
      .where(and(eq(tasks.userId, userId), eq(tasks.id, id)))
      .limit(1);
    if (!target || (target.status === 'cancelled' && operation !== 'remove'))
      throw new UserFacingError('Task is unavailable.');
    // Assigning a priority moves scheduledDate, which is a repeating task's
    // series start, so only one-off tasks can hold a daily slot.
    if (target.recurrence !== 'once' && operation !== 'remove')
      throw new UserFacingError('Repeating tasks cannot be daily priorities.');
    const order = planPriorityOrder(
      await getPriorityOrder(tx, userId, date),
      target.id,
      operation,
      rank,
    );
    await clearPriorities(tx, userId, date);
    if (operation !== 'remove' && target.scheduledDate !== date) {
      await tx
        .update(tasks)
        .set({
          scheduledDate: date,
          dueDate: dueDateAfterMove(target.dueDate, date),
          dailyPriority: null,
        })
        .where(and(eq(tasks.userId, userId), eq(tasks.id, target.id)));
      if (target.dailyPriority && target.scheduledDate)
        await compactPriorities(tx, userId, target.scheduledDate);
    }
    for (const [index, taskId] of order.entries())
      await tx
        .update(tasks)
        .set({ dailyPriority: index + 1, updatedAt: new Date() })
        .where(and(eq(tasks.userId, userId), eq(tasks.id, taskId)));
  });
  refreshPlan();
  return { success: 'Priorities saved.' };
});

export const setDayModeAction = userAction('setDayMode', async (userId, form) => {
  const date = calendarDate.safeParse(form.get('date'));
  const mode = DayModeSchema.safeParse(form.get('mode'));
  if (!date.success || !mode.success) return fail('Choose a valid date and day mode.');
  if (date.data !== (await todayFor(userId)))
    return fail('Day mode can only be changed for today.');
  await db
    .insert(dayPlans)
    .values({ userId, date: date.data, mode: mode.data })
    .onConflictDoUpdate({
      target: [dayPlans.userId, dayPlans.date],
      set: { mode: mode.data, updatedAt: new Date() },
    });
  refreshPlan();
  return { success: 'Day mode saved.' };
});
