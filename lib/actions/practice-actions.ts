'use server';

import { and, eq, gte, lt } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/lib/db';
import { tasks, interviewPractices, englishPractices, grammarMistakes } from '@/lib/db/schema';
import { getUserSettings, todayFor } from '@/lib/dal/user-settings';
import { addCalendarDays } from '@/lib/planning/time-blocks';
import { fromZonedTime, getTodayInTimezone, serverNow, toDateString } from '@/lib/utils/date';
import { calendarDate, optionalMinutes, text, title } from '@/lib/validations/common';
import { fail, field, invalid, refreshEvidence, userAction } from './shared';

async function sameDayEditWindowFor(userId: string) {
  const settings = await getUserSettings(userId);
  const today = toDateString(getTodayInTimezone(settings.timezone));
  return {
    today,
    start: fromZonedTime(`${today}T00:00:00`, settings.timezone),
    end: fromZonedTime(`${addCalendarDays(today, 1)}T00:00:00`, settings.timezone),
  };
}

export const addInterviewPracticeAction = userAction(
  'addInterviewPractice',
  async (userId, form) => {
    const parsed = z
      .object({
        topic: text().min(1).max(160),
        date: calendarDate,
        roleTrack: z.enum(['SE', 'AI', 'DevOps', 'QA']),
        type: z.enum(['mock', 'technical_question', 'coding', 'explanation']),
        durationMinutes: z.coerce.number().int().min(1).max(1440),
      })
      .safeParse({
        topic: field(form, 'topic'),
        date: form.get('date'),
        roleTrack: form.get('roleTrack'),
        type: form.get('type'),
        durationMinutes: field(form, 'durationMinutes'),
      });
    if (!parsed.success) return invalid(parsed.error);
    const { topic, ...input } = parsed.data;
    if (input.date > (await todayFor(userId)))
      return fail('Practice date cannot be in the future.');
    await db
      .insert(interviewPractices)
      .values({ userId, topicText: topic, ...input, createdAt: serverNow() });
    refreshEvidence();
    return { success: 'Interview practice recorded.' };
  },
);

export const updateInterviewPracticeAction = userAction(
  'updateInterviewPractice',
  async (userId, form) => {
    const parsed = z
      .object({
        id: z.uuid(),
        date: calendarDate,
        topic: text().min(1).max(160),
        roleTrack: z.enum(['SE', 'AI', 'DevOps', 'QA']),
        type: z.enum(['mock', 'technical_question', 'coding', 'explanation']),
        durationMinutes: optionalMinutes,
      })
      .safeParse({
        id: form.get('id'),
        date: form.get('date'),
        topic: field(form, 'topic'),
        roleTrack: form.get('roleTrack'),
        type: form.get('type'),
        durationMinutes: field(form, 'durationMinutes'),
      });
    if (!parsed.success) return invalid(parsed.error);
    const { id, topic, ...input } = parsed.data;
    const { today, start, end } = await sameDayEditWindowFor(userId);
    if (input.date > today) return fail('Practice date cannot be in the future.');
    const [updated] = await db
      .update(interviewPractices)
      .set({ topicText: topic, ...input })
      .where(
        and(
          eq(interviewPractices.id, id),
          eq(interviewPractices.userId, userId),
          gte(interviewPractices.createdAt, start),
          lt(interviewPractices.createdAt, end),
        ),
      )
      .returning({ id: interviewPractices.id });
    if (!updated) return fail('This practice can only be edited on the day it was added.');
    refreshEvidence();
    return { success: 'Interview practice updated.' };
  },
);

export const deleteInterviewPracticeAction = userAction(
  'deleteInterviewPractice',
  async (userId, form) => {
    const id = z.uuid().safeParse(form.get('id'));
    if (!id.success) return invalid(id.error);
    const { start, end } = await sameDayEditWindowFor(userId);
    const [deleted] = await db
      .delete(interviewPractices)
      .where(
        and(
          eq(interviewPractices.id, id.data),
          eq(interviewPractices.userId, userId),
          gte(interviewPractices.createdAt, start),
          lt(interviewPractices.createdAt, end),
        ),
      )
      .returning({ id: interviewPractices.id });
    if (!deleted) return fail('This practice can only be deleted on the day it was added.');
    refreshEvidence();
    return { success: 'Interview practice deleted.' };
  },
);

export const createInterviewFollowUpAction = userAction(
  'createInterviewFollowUp',
  async (userId, form) => {
    const id = z.uuid().safeParse(form.get('id'));
    if (!id.success) return invalid(id.error);
    const result = await db.transaction(async (tx) => {
      const practice = (
        await tx
          .select()
          .from(interviewPractices)
          .where(and(eq(interviewPractices.userId, userId), eq(interviewPractices.id, id.data)))
          .for('update')
          .limit(1)
      )[0];
      if (!practice) return fail('Practice not found.');
      if (!practice.nextAction) return fail('Add a next action to this practice first.');
      if (practice.followUpTaskId) return fail('Follow-up task already exists.');
      const [task] = await tx
        .insert(tasks)
        .values({
          userId,
          title: practice.nextAction.slice(0, 160),
          area: 'Career',
          details: practice.weaknesses,
          status: 'todo',
        })
        .returning({ id: tasks.id });
      await tx
        .update(interviewPractices)
        .set({ followUpTaskId: task.id })
        .where(and(eq(interviewPractices.userId, userId), eq(interviewPractices.id, id.data)));
      return { success: 'Ordinary follow-up task created.' };
    });
    if (result.success) refreshEvidence();
    return result;
  },
);

export const addEnglishPracticeAction = userAction('addEnglishPractice', async (userId, form) => {
  const parsed = z
    .object({
      date: calendarDate,
      type: z.enum([
        'free_speaking',
        'technical_explanation',
        'mock_interview',
        'conversation',
        'grammar',
        'pronunciation',
      ]),
      topic: title,
      durationMinutes: z.coerce.number().int().min(1).max(1440),
    })
    .safeParse({
      date: form.get('date'),
      type: form.get('type'),
      topic: form.get('topic'),
      durationMinutes: form.get('durationMinutes'),
    });
  if (!parsed.success) return invalid(parsed.error);
  if (parsed.data.date > (await todayFor(userId)))
    return fail('Practice date cannot be in the future.');
  await db.insert(englishPractices).values({ userId, ...parsed.data, createdAt: serverNow() });
  refreshEvidence();
  return { success: 'English practice recorded.' };
});

export const updateEnglishPracticeAction = userAction(
  'updateEnglishPractice',
  async (userId, form) => {
    const parsed = z
      .object({
        id: z.uuid(),
        date: calendarDate,
        type: z.enum([
          'free_speaking',
          'technical_explanation',
          'mock_interview',
          'conversation',
          'grammar',
          'pronunciation',
        ]),
        topic: title,
        durationMinutes: z.coerce.number().int().min(1).max(1440),
      })
      .safeParse({
        id: form.get('id'),
        date: form.get('date'),
        type: form.get('type'),
        topic: form.get('topic'),
        durationMinutes: form.get('durationMinutes'),
      });
    if (!parsed.success) return invalid(parsed.error);
    const { id, ...input } = parsed.data;
    const { today, start, end } = await sameDayEditWindowFor(userId);
    if (input.date > today) return fail('Practice date cannot be in the future.');
    const [updated] = await db
      .update(englishPractices)
      .set(input)
      .where(
        and(
          eq(englishPractices.id, id),
          eq(englishPractices.userId, userId),
          gte(englishPractices.createdAt, start),
          lt(englishPractices.createdAt, end),
        ),
      )
      .returning({ id: englishPractices.id });
    if (!updated) return fail('This practice can only be edited on the day it was added.');
    refreshEvidence();
    return { success: 'English practice updated.' };
  },
);

export const deleteEnglishPracticeAction = userAction(
  'deleteEnglishPractice',
  async (userId, form) => {
    const id = z.uuid().safeParse(form.get('id'));
    if (!id.success) return invalid(id.error);
    const { start, end } = await sameDayEditWindowFor(userId);
    const deleted = await db.transaction(async (tx) => {
      const [eligible] = await tx
        .select({ id: englishPractices.id })
        .from(englishPractices)
        .where(
          and(
            eq(englishPractices.id, id.data),
            eq(englishPractices.userId, userId),
            gte(englishPractices.createdAt, start),
            lt(englishPractices.createdAt, end),
          ),
        )
        .for('update')
        .limit(1);
      if (!eligible) return false;
      await tx
        .update(grammarMistakes)
        .set({ practiceId: null })
        .where(and(eq(grammarMistakes.userId, userId), eq(grammarMistakes.practiceId, id.data)));
      await tx
        .delete(englishPractices)
        .where(and(eq(englishPractices.id, id.data), eq(englishPractices.userId, userId)));
      return true;
    });
    if (!deleted) return fail('This practice can only be deleted on the day it was added.');
    refreshEvidence();
    return { success: 'English practice deleted.' };
  },
);
