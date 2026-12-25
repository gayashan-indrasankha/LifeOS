'use server';

import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/lib/db';
import {
  milestoneCriteria,
  milestoneReviewHistory,
  milestoneReviews,
  taskChecklistCompletions,
  taskCompletions,
  tasks,
  users,
} from '@/lib/db/schema';
import { ownsGoal, ownsProject, type Executor } from '@/lib/dal/ownership';
import { compactPriorities } from '@/lib/dal/task-priorities';
import { getUserSettings, todayFor } from '@/lib/dal/user-settings';
import { checklistActiveOn, checklistFromForm, readChecklist } from '@/lib/planning/task-checklist';
import { dueDateAfterMove, isTaskFinished, occursOn } from '@/lib/planning/task-recurrence';
import { addCalendarDays } from '@/lib/planning/time-blocks';
import { serverNow, toDateString, toZonedTime } from '@/lib/utils/date';
import { isForeignKeyViolation } from '@/lib/utils/db-errors';
import { assertEditableDate } from '@/lib/utils/editable-date';
import { UserFacingError } from '@/lib/utils/user-facing-error';
import { calendarDate } from '@/lib/validations/common';
import { TaskSchema } from '@/lib/validations/life';
import {
  checked,
  fail,
  field,
  invalid,
  refresh,
  refreshPlan,
  userAction,
  weekdayMask,
} from './shared';

const TASK_MISSING = 'Task not found. Refresh and try again.';

/** Lock the user first, because priorities span several of their tasks. */
async function lockTask(tx: Executor, userId: string, id: string) {
  await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for('update');
  const [task] = await tx
    .select()
    .from(tasks)
    .where(and(eq(tasks.userId, userId), eq(tasks.id, id)))
    .limit(1);
  if (!task) throw new UserFacingError(TASK_MISSING);
  return task;
}

/** Validate the fields that adding and editing a task share. */
async function readTaskForm(userId: string, form: FormData) {
  const parsed = TaskSchema.safeParse({
    title: field(form, 'title'),
    details: field(form, 'details'),
    area: field(form, 'area'),
    priority: field(form, 'priority'),
    estimatedMinutes: field(form, 'estimatedMinutes'),
    dueDate: field(form, 'dueDate'),
    scheduledDate: field(form, 'scheduledDate'),
    recurrence: field(form, 'recurrence') || 'once',
    weekdays: form.has('weekdaySelection') ? weekdayMask(form) : null,
    goalId: field(form, 'goalId'),
    projectId: field(form, 'projectId'),
    isMilestone: checked(form, 'isMilestone'),
  });
  if (!parsed.success) throw new UserFacingError(invalid(parsed.error).error);
  const values = parsed.data;
  const checklistResetDaily = checked(form, 'checklistResetDaily');
  const checklist = checklistFromForm(
    checked(form, 'checklistEnabled'),
    field(form, 'checklistItems'),
  );
  if (checklist.error) throw new UserFacingError(checklist.error);
  if (checklist.items.length && (!values.scheduledDate || !values.dueDate))
    throw new UserFacingError('Checklist tasks need a start date and an end date.');
  if (checklistResetDaily && (values.recurrence !== 'daily' || !checklist.items.length))
    throw new UserFacingError(
      'Daily checklist reset needs an every-day task with checklist items.',
    );
  if (values.goalId && !(await ownsGoal(userId, values.goalId)))
    throw new UserFacingError('Goal not found.');
  if (values.projectId && !(await ownsProject(userId, values.projectId)))
    throw new UserFacingError('Project not found.');
  return { values: { ...values, checklistResetDaily }, checklist };
}

const savedChecklist = (items: unknown[]) => (items.length ? JSON.stringify(items) : null);

export const createTaskAction = userAction('createTask', async (userId, form) => {
  const { values, checklist } = await readTaskForm(userId, form);
  await db.insert(tasks).values({ userId, ...values, checklist: savedChecklist(checklist.items) });
  refreshPlan();
  return { success: 'Task added.' };
});

export const editTaskAction = userAction('editTask', async (userId, form) => {
  const id = z.uuid().safeParse(form.get('id'));
  if (!id.success) return fail(TASK_MISSING);
  const { values } = await readTaskForm(userId, form);
  const { timezone } = await getUserSettings(userId);
  await db.transaction(async (tx) => {
    const previous = await lockTask(tx, userId, id.data);
    const checklist = checklistFromForm(
      checked(form, 'checklistEnabled'),
      field(form, 'checklistItems'),
      readChecklist(previous.checklist),
    );
    const repeats = values.recurrence !== 'once';
    // A repeating task records each finished day separately, so a one-time
    // completion moves there instead of being lost.
    if (repeats && previous.recurrence === 'once' && previous.status === 'done') {
      const date = previous.completedAt
        ? toDateString(toZonedTime(previous.completedAt, timezone))
        : previous.scheduledDate;
      if (date)
        await tx
          .insert(taskCompletions)
          .values({
            userId,
            taskId: previous.id,
            date,
            completedAt: previous.completedAt ?? undefined,
          })
          .onConflictDoNothing();
    }
    const moved =
      values.scheduledDate !== previous.scheduledDate || values.recurrence !== previous.recurrence;
    await tx
      .update(tasks)
      .set({
        ...values,
        checklist: savedChecklist(checklist.items),
        ...(repeats
          ? { status: previous.status === 'cancelled' ? 'cancelled' : 'todo', completedAt: null }
          : {}),
        ...(moved ? { dailyPriority: null } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(tasks.userId, userId), eq(tasks.id, previous.id)));
    if (moved && previous.scheduledDate && previous.dailyPriority)
      await compactPriorities(tx, userId, previous.scheduledDate);
  });
  refreshPlan();
  return { success: 'Task edited.' };
});

export const updateTaskAction = userAction('updateTask', async (userId, form) => {
  const parsed = z
    .object({
      id: z.uuid(),
      status: z.enum(['todo', 'in_progress', 'done', 'cancelled']),
      scheduledDate: z.union([calendarDate, z.literal('')]).optional(),
      actualMinutes: z.union([z.literal(''), z.coerce.number().int().min(0).max(1440)]).optional(),
    })
    .safeParse({
      id: form.get('id'),
      status: form.get('status'),
      scheduledDate: form.get('scheduledDate') ?? undefined,
      actualMinutes: form.get('actualMinutes') ?? undefined,
    });
  if (!parsed.success) return invalid(parsed.error);
  const { id, status, scheduledDate, actualMinutes } = parsed.data;
  await db.transaction(async (tx) => {
    const previous = await lockTask(tx, userId, id);
    if (
      previous.recurrence !== 'once' &&
      (status === 'done' || scheduledDate !== undefined || actualMinutes !== undefined)
    )
      throw new UserFacingError(
        'Mark each day of a repeating task separately, or edit the task to change its dates.',
      );
    const nextDate = scheduledDate === undefined ? previous.scheduledDate : scheduledDate || null;
    const moved = nextDate !== previous.scheduledDate;
    await tx
      .update(tasks)
      .set({
        status,
        ...(moved
          ? {
              scheduledDate: nextDate,
              dueDate: dueDateAfterMove(previous.dueDate, nextDate),
              dailyPriority: null,
            }
          : {}),
        ...(actualMinutes === undefined
          ? {}
          : { actualMinutes: actualMinutes === '' ? null : actualMinutes }),
        completedAt: status === 'done' ? (previous.completedAt ?? serverNow()) : null,
        updatedAt: new Date(),
      })
      .where(and(eq(tasks.userId, userId), eq(tasks.id, id)));
    if (moved && previous.scheduledDate && previous.dailyPriority)
      await compactPriorities(tx, userId, previous.scheduledDate);
  });
  refreshPlan();
  return { success: 'Task updated.' };
});

/** Stop a repeating task from today on. Its recorded days stay in the history. */
export const endTaskSeriesAction = userAction('endTaskSeries', async (userId, form) => {
  const id = z.uuid().safeParse(form.get('id'));
  if (!id.success) return fail(TASK_MISSING);
  const today = await todayFor(userId);
  await db.transaction(async (tx) => {
    const task = await lockTask(tx, userId, id.data);
    if (task.recurrence === 'once') throw new UserFacingError('This task does not repeat.');
    if (isTaskFinished(task, today)) throw new UserFacingError('This series has already ended.');
    const [doneToday] = await tx
      .select({ date: taskCompletions.date })
      .from(taskCompletions)
      .where(
        and(
          eq(taskCompletions.userId, userId),
          eq(taskCompletions.taskId, task.id),
          eq(taskCompletions.date, today),
        ),
      )
      .limit(1);
    const lastDay = doneToday ? today : addCalendarDays(today, -1);
    const started = task.scheduledDate !== null && task.scheduledDate <= lastDay;
    await tx
      .update(tasks)
      .set({ ...(started ? { dueDate: lastDay } : { status: 'cancelled' }), updatedAt: new Date() })
      .where(and(eq(tasks.userId, userId), eq(tasks.id, task.id)));
  });
  refreshPlan();
  return { success: 'Series ended. Recorded days are kept.' };
});

export const deleteTaskAction = userAction('deleteTask', async (userId, form) => {
  const id = z.uuid().safeParse(form.get('id'));
  if (!id.success) return fail('Choose a valid task to delete.');
  await db.transaction(async (tx) => {
    const task = await lockTask(tx, userId, id.data);
    // Repeating tasks record each finished day in their own tables, which
    // cascade on delete, so check them alongside the milestone history.
    const records = [
      milestoneCriteria,
      milestoneReviews,
      milestoneReviewHistory,
      taskCompletions,
      taskChecklistCompletions,
    ];
    let hasHistory =
      !['todo', 'in_progress'].includes(task.status) ||
      task.completedAt !== null ||
      task.actualMinutes !== null;
    for (const table of records) {
      if (hasHistory) break;
      const rows = await tx
        .select({ taskId: table.taskId })
        .from(table)
        .where(and(eq(table.userId, userId), eq(table.taskId, task.id)))
        .limit(1);
      hasHistory = rows.length > 0;
    }
    if (hasHistory)
      throw new UserFacingError(
        'This task has recorded work or review history and cannot be deleted.',
      );
    try {
      await tx.delete(tasks).where(and(eq(tasks.userId, userId), eq(tasks.id, task.id)));
    } catch (error) {
      if (!isForeignKeyViolation(error)) throw error;
      throw new UserFacingError(
        'This task is linked to another record. Unlink it there before deleting.',
      );
    }
    if (task.dailyPriority && task.scheduledDate)
      await compactPriorities(tx, userId, task.scheduledDate);
  });
  refreshPlan();
  refresh('/goals/evidence');
  return { success: 'Task deleted.' };
});

export const planUnscheduledTaskAction = userAction('planUnscheduledTask', async (userId, form) => {
  const parsed = z
    .object({ id: z.uuid(), date: calendarDate })
    .safeParse({ id: form.get('id'), date: form.get('date') });
  if (!parsed.success) return fail('Choose a task and a day.');
  const { id, date } = parsed.data;
  const changed = await db
    .update(tasks)
    .set({
      scheduledDate: date,
      // Same rule as dueDateAfterMove; a missing end date stays missing.
      dueDate: sql`CASE WHEN ${tasks.dueDate} < ${date}::date THEN ${date}::date ELSE ${tasks.dueDate} END`,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(tasks.userId, userId),
        eq(tasks.id, id),
        isNull(tasks.scheduledDate),
        inArray(tasks.status, ['todo', 'in_progress']),
      ),
    )
    .returning({ id: tasks.id });
  if (!changed.length) return fail('This task was already planned or is no longer available.');
  refreshPlan();
  return { success: 'Task added to the week.' };
});

export const toggleTaskOccurrenceAction = userAction(
  'toggleTaskOccurrence',
  async (userId, form) => {
    const parsed = z
      .object({ id: z.uuid(), date: calendarDate, completed: z.enum(['yes', 'no']) })
      .safeParse({
        id: form.get('id'),
        date: form.get('date'),
        completed: form.get('completed'),
      });
    if (!parsed.success) return invalid(parsed.error);
    const { id, date } = parsed.data;
    const completed = parsed.data.completed === 'yes';
    assertEditableDate(date, await todayFor(userId));
    const [task] = await db
      .select()
      .from(tasks)
      .where(and(eq(tasks.userId, userId), eq(tasks.id, id)))
      .limit(1);
    if (!task || task.status === 'cancelled' || task.recurrence === 'once')
      return fail('This task is not scheduled for that day.');
    if (completed) {
      if (!occursOn(task, date)) return fail('This task is not scheduled for that day.');
      await db.insert(taskCompletions).values({ userId, taskId: id, date }).onConflictDoNothing();
    } else {
      await db
        .delete(taskCompletions)
        .where(
          and(
            eq(taskCompletions.userId, userId),
            eq(taskCompletions.taskId, id),
            eq(taskCompletions.date, date),
          ),
        );
    }
    refreshPlan();
    return { success: completed ? 'Occurrence completed.' : 'Occurrence reopened.' };
  },
);

export const toggleTaskChecklistItemAction = userAction(
  'toggleTaskChecklistItem',
  async (userId, form) => {
    const parsed = z
      .object({ taskId: z.uuid(), itemId: z.uuid(), done: z.enum(['yes', 'no']) })
      .safeParse({
        taskId: form.get('taskId'),
        itemId: form.get('itemId'),
        done: form.get('done'),
      });
    if (!parsed.success) return invalid(parsed.error);
    const { taskId, itemId } = parsed.data;
    const done = parsed.data.done === 'yes';
    const today = await todayFor(userId);
    await db.transaction(async (tx) => {
      const task = await lockTask(tx, userId, taskId);
      const items = readChecklist(task.checklist);
      const item = items.find((entry) => entry.id === itemId);
      if (!item || !checklistActiveOn(task, today))
        throw new UserFacingError('This checklist item is unavailable today.');
      if (!task.checklistResetDaily || task.recurrence !== 'daily') {
        item.done = done;
        await tx
          .update(tasks)
          .set({ checklist: JSON.stringify(items), updatedAt: new Date() })
          .where(and(eq(tasks.userId, userId), eq(tasks.id, taskId)));
      } else if (done) {
        await tx
          .insert(taskChecklistCompletions)
          .values({ userId, taskId, itemId, date: today })
          .onConflictDoNothing();
      } else {
        await tx
          .delete(taskChecklistCompletions)
          .where(
            and(
              eq(taskChecklistCompletions.userId, userId),
              eq(taskChecklistCompletions.taskId, taskId),
              eq(taskChecklistCompletions.itemId, itemId),
              eq(taskChecklistCompletions.date, today),
            ),
          );
      }
    });
    refreshPlan();
    return { success: 'Checklist updated.' };
  },
);
