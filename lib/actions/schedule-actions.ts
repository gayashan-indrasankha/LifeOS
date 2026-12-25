'use server';

import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/lib/db';
import { tasks, timeBlocks, timeBlockRevisions, timeBlockExceptions } from '@/lib/db/schema';
import { getUserSettings } from '@/lib/dal/user-settings';
import { ownsGoal, ownsProject, ownsTask } from '@/lib/dal/ownership';
import { scheduledInstant, statusTimeError } from '@/lib/planning/occurrence-time';
import {
  expandBlocks,
  futureBoundaryDates,
  occursOn,
  overlaps,
  ruleOn,
  sameOccurrence,
  weekdayIndex,
} from '@/lib/planning/time-blocks';
import { getTodayInTimezone, serverNow, toDateString } from '@/lib/utils/date';
import { calendarDate } from '@/lib/validations/common';
import { BlockSchema, ExceptionSchema } from '@/lib/validations/life';
import {
  checked,
  fail,
  field,
  invalid,
  refreshPlan,
  userAction,
  weekdayMask,
  type LifeActionState,
} from './shared';

export const createBlockAction = userAction('createBlock', async (userId, form) => {
  const oneOff = checked(form, 'oneOff');
  const startDate = field(form, 'startDate');
  if (oneOff && !calendarDate.safeParse(startDate).success)
    return fail('Choose a valid one-off date.');
  const mask = oneOff
    ? Array.from({ length: 7 }, (_, index) => (index === weekdayIndex(startDate) ? '1' : '0')).join(
        '',
      )
    : weekdayMask(form);
  const parsed = BlockSchema.safeParse({
    title: field(form, 'title'),
    category: field(form, 'category'),
    localStartTime: field(form, 'localStartTime'),
    localEndTime: field(form, 'localEndTime'),
    weekdayMask: mask,
    startDate,
    endDate: oneOff ? startDate : field(form, 'endDate'),
    isFixed: checked(form, 'isFixed'),
    taskId: field(form, 'taskId'),
    goalId: field(form, 'goalId'),
    projectId: field(form, 'projectId'),
    allowOverlap: checked(form, 'allowOverlap'),
  });
  if (!parsed.success) return invalid(parsed.error);
  const result = await db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtextextended(${`lifeos-schedule:${userId}`}, 0))`,
    );
    if (parsed.data.taskId && !(await ownsTask(userId, parsed.data.taskId, tx)))
      return fail('Task not found.');
    if (parsed.data.goalId && !(await ownsGoal(userId, parsed.data.goalId, tx)))
      return fail('Goal not found.');
    if (parsed.data.projectId && !(await ownsProject(userId, parsed.data.projectId, tx)))
      return fail('Project not found.');
    const { allowOverlap, ...values } = parsed.data;
    const [rules, revisions] = await Promise.all([
      tx.select().from(timeBlocks).where(eq(timeBlocks.userId, userId)),
      tx.select().from(timeBlockRevisions).where(eq(timeBlockRevisions.userId, userId)),
    ]);
    const allExceptions = await tx
      .select()
      .from(timeBlockExceptions)
      .where(eq(timeBlockExceptions.userId, userId));
    const candidate = { ...values, id: '__new__', status: 'active' };
    const conflict = futureBoundaryDates(values.startDate, rules, revisions, allExceptions).flatMap(
      (date) =>
        occursOn(candidate, date)
          ? expandBlocks(rules, allExceptions, date, date, revisions).filter(
              (item) => item.occurrenceStatus !== 'skipped' && overlaps(item, candidate),
            )
          : [],
    )[0];
    if (conflict && (conflict.isFixed || values.isFixed || !allowOverlap))
      return fail(
        `Overlaps ${conflict.title}. Choose another time${conflict.isFixed ? '.' : ' or confirm a flexible overlap.'}`,
      );
    const [created] = await tx
      .insert(timeBlocks)
      .values({ userId, ...values })
      .returning({ id: timeBlocks.id });
    await tx.insert(timeBlockRevisions).values({
      userId,
      blockId: created.id,
      effectiveDate: values.startDate,
      title: values.title,
      category: values.category,
      localStartTime: values.localStartTime,
      localEndTime: values.localEndTime,
      weekdayMask: values.weekdayMask,
      status: 'active',
      endDate: values.endDate,
      isFixed: values.isFixed,
      taskId: values.taskId,
      goalId: values.goalId,
      projectId: values.projectId,
    });
    return { success: 'Time block added.' };
  });
  if (result.success) refreshPlan();
  return result;
});

export const updateBlockStatusAction = userAction('updateBlockStatus', async (userId, form) => {
  const parsed = z
    .object({
      id: z.uuid(),
      status: z.enum(['active', 'paused', 'archived']),
      effectiveDate: calendarDate.optional(),
    })
    .safeParse({
      id: form.get('id'),
      status: form.get('status'),
      effectiveDate: form.get('effectiveDate') || undefined,
    });
  if (!parsed.success) return invalid(parsed.error);
  const settings = await getUserSettings(userId);
  const today = toDateString(getTodayInTimezone(settings.timezone));
  const effectiveDate = parsed.data.effectiveDate ?? today;
  if (effectiveDate < today) return fail('Changes must begin today or later.');
  const result = await db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtextextended(${`lifeos-schedule:${userId}`}, 0))`,
    );
    const [block] = await tx
      .select()
      .from(timeBlocks)
      .where(and(eq(timeBlocks.userId, userId), eq(timeBlocks.id, parsed.data.id)))
      .limit(1);
    if (!block) return fail('Time block not found.');
    const revisions = await tx
      .select()
      .from(timeBlockRevisions)
      .where(and(eq(timeBlockRevisions.userId, userId), eq(timeBlockRevisions.blockId, block.id)));
    const current = ruleOn(block, revisions, effectiveDate);
    if (current.isFixed && !checked(form, 'confirmFixed'))
      return fail('Confirm this fixed commitment change before saving.');
    if (effectiveDate === today && occursOn(current, today, true)) {
      const start = scheduledInstant(today, current.localStartTime, settings.timezone);
      if (!start || start <= serverNow())
        return fail('Today’s session has begun. Choose a later effective date.');
    }
    await tx
      .insert(timeBlockRevisions)
      .values({
        userId,
        blockId: block.id,
        effectiveDate,
        title: current.title,
        category: current.category,
        localStartTime: current.localStartTime,
        localEndTime: current.localEndTime,
        weekdayMask: current.weekdayMask,
        status: parsed.data.status,
        endDate: current.endDate,
        isFixed: current.isFixed,
        taskId: current.taskId,
        goalId: current.goalId,
        projectId: current.projectId,
      })
      .onConflictDoUpdate({
        target: [timeBlockRevisions.blockId, timeBlockRevisions.effectiveDate],
        set: { status: parsed.data.status },
      });
    await tx
      .update(timeBlocks)
      .set({ status: parsed.data.status, updatedAt: new Date() })
      .where(and(eq(timeBlocks.userId, userId), eq(timeBlocks.id, block.id)));
    return { success: 'Time block updated.' };
  });
  if (result.success) refreshPlan();
  return result;
});

export const editBlockAction = userAction('editBlock', async (userId, form) => {
  const id = z.uuid().safeParse(form.get('id'));
  if (!id.success) return fail('Time block not found.');
  const block = (
    await db
      .select()
      .from(timeBlocks)
      .where(and(eq(timeBlocks.userId, userId), eq(timeBlocks.id, id.data)))
      .limit(1)
  )[0];
  if (!block) return fail('Time block not found.');
  const parsed = BlockSchema.safeParse({
    title: field(form, 'title'),
    category: field(form, 'category'),
    localStartTime: field(form, 'localStartTime'),
    localEndTime: field(form, 'localEndTime'),
    weekdayMask: weekdayMask(form),
    startDate: block.startDate,
    endDate: field(form, 'endDate'),
    isFixed: checked(form, 'isFixed'),
    taskId: field(form, 'taskId'),
    goalId: field(form, 'goalId'),
    projectId: field(form, 'projectId'),
    allowOverlap: checked(form, 'allowOverlap'),
  });
  if (!parsed.success) return invalid(parsed.error);
  const { allowOverlap, startDate: _startDate, ...values } = parsed.data;
  void _startDate;
  const settings = await getUserSettings(userId);
  const today = toDateString(getTodayInTimezone(settings.timezone));
  const date = calendarDate.safeParse(form.get('effectiveDate') || today);
  if (!date.success) return fail('Choose a valid effective date.');
  const effectiveDate = date.data;
  if (effectiveDate < today) return fail('Changes must begin today or later.');
  if (values.endDate && values.endDate < effectiveDate)
    return fail('End date must be on or after the effective date.');
  const result = await db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtextextended(${`lifeos-schedule:${userId}`}, 0))`,
    );
    const [block] = await tx
      .select()
      .from(timeBlocks)
      .where(and(eq(timeBlocks.userId, userId), eq(timeBlocks.id, id.data)))
      .limit(1);
    if (!block) return fail('Time block not found.');
    const rules = await tx.select().from(timeBlocks).where(eq(timeBlocks.userId, userId));
    const revisions = await tx
      .select()
      .from(timeBlockRevisions)
      .where(eq(timeBlockRevisions.userId, userId));
    const exceptions = await tx
      .select()
      .from(timeBlockExceptions)
      .where(eq(timeBlockExceptions.userId, userId));
    const current = ruleOn(block, revisions, effectiveDate);
    if (effectiveDate === today && occursOn(current, today, true)) {
      const start = scheduledInstant(today, current.localStartTime, settings.timezone);
      if (!start || start <= serverNow())
        return fail('Today’s session has begun. Choose a later effective date.');
    }
    const proposed = { ...current, ...values };
    if ((current.isFixed || proposed.isFixed) && !checked(form, 'confirmFixed'))
      return fail('Confirm this fixed commitment change before saving.');
    if (values.taskId && !(await ownsTask(userId, values.taskId, tx)))
      return fail('Task not found.');
    if (values.goalId && !(await ownsGoal(userId, values.goalId, tx)))
      return fail('Goal not found.');
    if (values.projectId && !(await ownsProject(userId, values.projectId, tx)))
      return fail('Project not found.');
    const proposedRevisions = [
      ...revisions.filter(
        (item) => !(item.blockId === id.data && item.effectiveDate === effectiveDate),
      ),
      {
        blockId: id.data,
        effectiveDate,
        title: proposed.title,
        category: proposed.category,
        localStartTime: proposed.localStartTime,
        localEndTime: proposed.localEndTime,
        weekdayMask: proposed.weekdayMask,
        status: proposed.status,
        endDate: proposed.endDate,
        isFixed: proposed.isFixed,
        taskId: proposed.taskId,
        goalId: proposed.goalId,
        projectId: proposed.projectId,
      },
    ];
    const conflict = futureBoundaryDates(effectiveDate, rules, revisions, exceptions).flatMap(
      (date) => {
        const changed = expandBlocks(rules, exceptions, date, date, proposedRevisions);
        const candidates = changed.filter(
          (item) =>
            item.id === id.data &&
            item.originalDate >= effectiveDate &&
            item.occurrenceStatus !== 'skipped',
        );
        const others = expandBlocks(rules, exceptions, date, date, revisions).filter(
          (item) =>
            item.occurrenceStatus !== 'skipped' &&
            !candidates.some((own) => sameOccurrence(own, item)),
        );
        return [...others, ...candidates].filter((item) =>
          candidates.some((own) => !sameOccurrence(own, item) && overlaps(own, item)),
        );
      },
    )[0];
    if (conflict && (conflict.isFixed || proposed.isFixed || !allowOverlap))
      return fail(
        `Overlaps ${conflict.title}. Choose another time${conflict.isFixed ? '.' : ' or confirm a flexible overlap.'}`,
      );
    if (form.get('preview') === 'yes')
      return {
        success: conflict
          ? `Flexible overlap with ${conflict.title} is permitted. No change was saved.`
          : 'No conflicts detected. No change was saved.',
      };
    await tx
      .insert(timeBlockRevisions)
      .values({
        userId,
        blockId: id.data,
        effectiveDate,
        title: proposed.title,
        category: proposed.category,
        localStartTime: proposed.localStartTime,
        localEndTime: proposed.localEndTime,
        weekdayMask: proposed.weekdayMask,
        status: proposed.status,
        endDate: proposed.endDate,
        isFixed: proposed.isFixed,
        taskId: proposed.taskId,
        goalId: proposed.goalId,
        projectId: proposed.projectId,
      })
      .onConflictDoUpdate({
        target: [timeBlockRevisions.blockId, timeBlockRevisions.effectiveDate],
        set: {
          title: proposed.title,
          category: proposed.category,
          localStartTime: proposed.localStartTime,
          localEndTime: proposed.localEndTime,
          weekdayMask: proposed.weekdayMask,
          endDate: proposed.endDate,
          isFixed: proposed.isFixed,
          taskId: proposed.taskId,
          goalId: proposed.goalId,
          projectId: proposed.projectId,
        },
      });
    await tx
      .update(timeBlocks)
      .set({ ...values, updatedAt: new Date() })
      .where(and(eq(timeBlocks.userId, userId), eq(timeBlocks.id, id.data)));
    return { success: 'Time block edited.' };
  });
  if (result.success && form.get('preview') !== 'yes') refreshPlan();
  return result;
});

export async function previewBlockEditAction(
  state: LifeActionState,
  form: FormData,
): Promise<LifeActionState> {
  form.set('preview', 'yes');
  return editBlockAction(state, form);
}

export const updateOccurrenceAction = userAction('updateOccurrence', async (userId, form) => {
  const parsed = ExceptionSchema.safeParse({
    blockId: form.get('blockId'),
    occurrenceDate: form.get('occurrenceDate'),
    status: form.get('status'),
    overrideDate: field(form, 'overrideDate'),
    overrideStartTime: field(form, 'overrideStartTime'),
    overrideEndTime: field(form, 'overrideEndTime'),
    reason: field(form, 'reason'),
    allowOverlap: checked(form, 'allowOverlap'),
  });
  if (!parsed.success) return invalid(parsed.error);
  const completeLinkedTask = form.get('completeLinkedTask') === 'yes';
  if (completeLinkedTask && parsed.data.status !== 'completed')
    return fail('A linked task can only be completed with its session.');
  const settings = await getUserSettings(userId);
  const result = await db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtextextended(${`lifeos-schedule:${userId}`}, 0))`,
    );
    const block = (
      await tx
        .select()
        .from(timeBlocks)
        .where(and(eq(timeBlocks.userId, userId), eq(timeBlocks.id, parsed.data.blockId)))
        .limit(1)
    )[0];
    if (!block) return fail('Scheduled occurrence not found.');
    const revisions = await tx
      .select()
      .from(timeBlockRevisions)
      .where(and(eq(timeBlockRevisions.userId, userId), eq(timeBlockRevisions.blockId, block.id)));
    const previous = (
      await tx
        .select()
        .from(timeBlockExceptions)
        .where(
          and(
            eq(timeBlockExceptions.userId, userId),
            eq(timeBlockExceptions.blockId, block.id),
            eq(timeBlockExceptions.occurrenceDate, parsed.data.occurrenceDate),
          ),
        )
        .limit(1)
    )[0];
    const rule = ruleOn(block, revisions, parsed.data.occurrenceDate);
    const linkedTask =
      completeLinkedTask && rule.taskId
        ? (
            await tx
              .select()
              .from(tasks)
              .where(and(eq(tasks.userId, userId), eq(tasks.id, rule.taskId)))
              .limit(1)
          )[0]
        : null;
    if (completeLinkedTask && !linkedTask)
      return fail('The linked task is no longer available. Complete this session separately.');
    if (linkedTask?.status === 'cancelled')
      return fail('Restore the cancelled task before completing it.');
    if (
      (!occursOn(rule, parsed.data.occurrenceDate, true) && !previous) ||
      (rule.status !== 'active' &&
        parsed.data.occurrenceDate >= toDateString(getTodayInTimezone(settings.timezone)))
    )
      return fail('Scheduled occurrence not found.');
    if (rule.isFixed && ['skipped', 'rescheduled'].includes(parsed.data.status))
      return fail(
        'Fixed commitments cannot be skipped or moved here. Edit the series intentionally.',
      );
    if (parsed.data.status === 'rescheduled' && !parsed.data.overrideDate)
      return fail('Choose a new date.');
    if (
      parsed.data.status === 'planned' &&
      !['skipped', 'excused', 'rescheduled'].includes(previous?.status ?? '')
    )
      return fail('Only a skipped, excused, or moved session can be restored.');
    if (
      ['skipped', 'excused'].includes(previous?.status ?? '') &&
      ['started', 'completed'].includes(parsed.data.status)
    )
      return fail('Restore this session before recording progress.');
    if (previous?.status === 'completed' && parsed.data.status === 'skipped')
      return fail('A completed session cannot be skipped.');
    const retained =
      ['started', 'completed'].includes(parsed.data.status) && previous
        ? {
            ...parsed.data,
            overrideDate: previous.overrideDate,
            overrideStartTime: previous.overrideStartTime,
            overrideEndTime: previous.overrideEndTime,
          }
        : parsed.data;
    const startTime = retained.overrideStartTime ?? rule.localStartTime;
    const endTime = retained.overrideEndTime ?? rule.localEndTime;
    if (endTime <= startTime) return fail('End time must be after start time.');
    if (parsed.data.status === 'started' || parsed.data.status === 'completed') {
      const error = statusTimeError(
        parsed.data.status,
        retained.overrideDate ?? parsed.data.occurrenceDate,
        startTime,
        endTime,
        settings.timezone,
        serverNow(),
      );
      if (error) return fail(error);
    }
    if (parsed.data.status === 'rescheduled' || parsed.data.status === 'planned') {
      const targetDate = retained.overrideDate ?? retained.occurrenceDate;
      const rules = await tx.select().from(timeBlocks).where(eq(timeBlocks.userId, userId));
      const exceptions = await tx
        .select()
        .from(timeBlockExceptions)
        .where(eq(timeBlockExceptions.userId, userId));
      const allRevisions = await tx
        .select()
        .from(timeBlockRevisions)
        .where(eq(timeBlockRevisions.userId, userId));
      const conflict = expandBlocks(rules, exceptions, targetDate, targetDate, allRevisions).find(
        (item) =>
          !['skipped', 'excused'].includes(item.occurrenceStatus) &&
          !sameOccurrence(item, { id: block.id, originalDate: parsed.data.occurrenceDate }) &&
          overlaps(item, { localStartTime: startTime, localEndTime: endTime }),
      );
      if (conflict && (conflict.isFixed || !parsed.data.allowOverlap))
        return fail(
          `Overlaps ${conflict.title}. Choose another time${conflict.isFixed ? '.' : ' or confirm a flexible overlap.'}`,
        );
    }
    const { allowOverlap: _allowOverlap, ...values } = retained;
    void _allowOverlap;
    if (parsed.data.status === 'planned' || parsed.data.status === 'skipped') {
      values.overrideDate = null;
      values.overrideStartTime = null;
      values.overrideEndTime = null;
    }
    if (form.get('preview') === 'yes')
      return { success: 'No conflicts detected. No change was saved.' };
    await tx
      .insert(timeBlockExceptions)
      .values({ userId, ...values })
      .onConflictDoUpdate({
        target: [timeBlockExceptions.blockId, timeBlockExceptions.occurrenceDate],
        set: { ...values, timeOffId: null, updatedAt: new Date() },
      });
    if (linkedTask && linkedTask.status !== 'done')
      await tx
        .update(tasks)
        .set({
          status: 'done',
          completedAt: linkedTask.completedAt ?? serverNow(),
          updatedAt: new Date(),
        })
        .where(and(eq(tasks.userId, userId), eq(tasks.id, linkedTask.id)));
    return { success: linkedTask ? 'Session and linked task completed.' : 'Occurrence updated.' };
  });
  if (result.success && form.get('preview') !== 'yes') refreshPlan();
  return result;
});

export async function previewOccurrenceAction(
  state: LifeActionState,
  form: FormData,
): Promise<LifeActionState> {
  form.set('preview', 'yes');
  return updateOccurrenceAction(state, form);
}
