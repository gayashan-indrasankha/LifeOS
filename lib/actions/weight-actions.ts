'use server';

import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/lib/db';
import { metricEntries } from '@/lib/db/schema';
import { todayFor } from '@/lib/dal/user-settings';
import { calendarDate, optionalText } from '@/lib/validations/common';
import { fail, field, invalid, refreshEvidence, userAction } from './shared';

export const addWeightAction = userAction('addWeight', async (userId, form) => {
  const parsed = z
    .object({
      date: calendarDate,
      value: z.coerce.number().finite().min(20).max(500),
      note: optionalText(500),
    })
    .safeParse({ date: form.get('date'), value: form.get('value'), note: field(form, 'note') });
  if (!parsed.success) return invalid(parsed.error);
  if (parsed.data.date > (await todayFor(userId)))
    return fail('Measurement date cannot be in the future.');
  await db.insert(metricEntries).values({
    userId,
    date: parsed.data.date,
    type: 'Body weight',
    unit: 'kg',
    value: parsed.data.value,
    note: parsed.data.note,
  });
  refreshEvidence();
  return { success: 'Actual body weight recorded.' };
});

export const changeWeightAction = userAction('changeWeight', async (userId, form) => {
  const parsed = z
    .object({
      id: z.uuid(),
      operation: z.enum(['edit', 'delete']),
      date: calendarDate,
      value: z.coerce.number().finite().min(20).max(500),
      note: optionalText(500),
      confirm: z.boolean(),
    })
    .safeParse({
      id: form.get('id'),
      operation: form.get('operation'),
      date: form.get('date'),
      value: form.get('value'),
      note: field(form, 'note'),
      confirm: form.get('confirm') === 'on',
    });
  if (!parsed.success) return invalid(parsed.error);
  const input = parsed.data;
  if (input.operation === 'delete') {
    if (!input.confirm) return fail('Confirm removal of this measurement.');
    const removed = await db
      .delete(metricEntries)
      .where(
        and(
          eq(metricEntries.userId, userId),
          eq(metricEntries.id, input.id),
          eq(metricEntries.type, 'Body weight'),
          eq(metricEntries.unit, 'kg'),
        ),
      )
      .returning({ id: metricEntries.id });
    if (!removed.length) return fail('Weight measurement not found.');
  } else {
    if (input.date > (await todayFor(userId)))
      return fail('Measurement date cannot be in the future.');
    const changed = await db
      .update(metricEntries)
      .set({ date: input.date, value: input.value, note: input.note })
      .where(
        and(
          eq(metricEntries.userId, userId),
          eq(metricEntries.id, input.id),
          eq(metricEntries.type, 'Body weight'),
          eq(metricEntries.unit, 'kg'),
        ),
      )
      .returning({ id: metricEntries.id });
    if (!changed.length) return fail('Weight measurement not found.');
  }
  refreshEvidence();
  return {
    success:
      input.operation === 'delete' ? 'Erroneous weight entry removed.' : 'Weight entry corrected.',
  };
});
