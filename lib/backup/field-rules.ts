import { z } from 'zod';
import { ChecklistItemSchema } from '@/lib/planning/task-checklist';
import { isValidTimezone } from '@/lib/utils/timezone';
import { calendarDate, time } from '@/lib/validations/common';
import { isValidSchedule } from '@/lib/validations/habit';

type Rule = (value: unknown) => boolean;

const matches =
  (schema: z.ZodType): Rule =>
  (value) =>
    schema.safeParse(value).success;
const oneOf = (...values: string[]): Rule => matches(z.enum(values as [string, ...string[]]));

const isChecklist: Rule = (value) => {
  try {
    return z.array(ChecklistItemSchema).safeParse(JSON.parse(String(value))).success;
  } catch {
    return false;
  }
};

const byType: Record<string, Rule> = {
  uuid: matches(z.guid()),
  date: matches(calendarDate),
  smallint: matches(z.int().min(-32768).max(32767)),
  integer: matches(z.int32()),
};

const clock = matches(time);
const weekdays = matches(z.string().regex(/^[01]{7}$/));
const lifecycle = oneOf('active', 'paused', 'completed', 'cancelled', 'archived');
const blockStatus = oneOf('active', 'paused', 'archived');

// Only values that a page or a calculation depends on. Free text stays free.
const byField: Record<string, Rule> = {
  'userSettings.timezone': (value) => typeof value === 'string' && isValidTimezone(value),
  'userSettings.weekStartsOn': matches(z.int().min(0).max(6)),
  'userSettings.theme': oneOf('light', 'dark', 'system'),
  'habits.schedule': matches(z.string().refine(isValidSchedule)),
  'habitScheduleRevisions.schedule': matches(z.string().refine(isValidSchedule)),
  'habitScheduleRevisions.status': blockStatus,
  'goals.status': lifecycle,
  'projects.status': lifecycle,
  'tasks.status': oneOf('todo', 'in_progress', 'done', 'cancelled'),
  'tasks.recurrence': oneOf('once', 'daily', 'weekly'),
  'tasks.weekdays': weekdays,
  'tasks.checklist': isChecklist,
  'mealTemplates.preferredTime': clock,
  'mealLogs.status': oneOf('followed', 'not_followed', 'missed'),
  'dayPlans.mode': oneOf('normal', 'reduced', 'minimum'),
  'timeBlocks.status': blockStatus,
  'timeBlocks.weekdayMask': weekdays,
  'timeBlocks.localStartTime': clock,
  'timeBlocks.localEndTime': clock,
  'timeBlockRevisions.status': blockStatus,
  'timeBlockRevisions.weekdayMask': weekdays,
  'timeBlockRevisions.localStartTime': clock,
  'timeBlockRevisions.localEndTime': clock,
};

/** The check for one non-null backup field, on top of its basic type. */
export function fieldRules(section: string, field: string, sqlType: string): Rule | undefined {
  return byField[`${section}.${field}`] ?? byType[sqlType];
}
