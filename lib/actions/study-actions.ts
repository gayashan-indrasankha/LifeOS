'use server';

import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/lib/db';
import {
  tasks,
  weeklyReviews,
  metricEntries,
  subjects,
  subjectAssessments,
  subjectTopics,
  topicPractices,
  milestoneCriteria,
  milestoneReviews,
  milestoneReviewHistory,
  englishPractices,
  grammarMistakes,
} from '@/lib/db/schema';
import { todayFor } from '@/lib/dal/user-settings';
import { getReview } from '@/lib/dal/life';
import { ownsSubject } from '@/lib/dal/ownership';
import { canAcceptMilestone, validScoredAttempt } from '@/lib/evidence/summary';
import { revalidatePath } from 'next/cache';
import {
  calendarDate,
  optionalDate,
  optionalId,
  optionalMinutes,
  optionalRating,
  optionalText,
  optionalUrl,
  text,
  title,
} from '@/lib/validations/common';
import { MetricSchema, SubjectSchema } from '@/lib/validations/life';
import { fail, field, invalid, refreshEvidence, refreshPlan, userAction } from './shared';

export const saveSubjectAction = userAction('saveSubject', async (userId, form) => {
  const parsed = SubjectSchema.safeParse({
    slot: form.get('slot'),
    name: field(form, 'name'),
    targetGrade: field(form, 'targetGrade'),
    actualGrade: field(form, 'actualGrade'),
  });
  if (!parsed.success) return invalid(parsed.error);
  await db
    .insert(subjects)
    .values({ userId, ...parsed.data })
    .onConflictDoUpdate({
      target: [subjects.userId, subjects.slot],
      set: { ...parsed.data, updatedAt: new Date() },
    });
  refreshPlan();
  revalidatePath('/goals/evidence');
  return { success: 'Subject saved.' };
});

export const addAssessmentAction = userAction('addAssessment', async (userId, form) => {
  const parsed = z
    .object({
      subjectId: z.uuid(),
      title: text().min(1).max(160),
      dueDate: z.union([calendarDate, z.literal('')]).transform((value) => value || null),
    })
    .safeParse({
      subjectId: form.get('subjectId'),
      title: form.get('title'),
      dueDate: field(form, 'dueDate'),
    });
  if (!parsed.success) return invalid(parsed.error);
  if (!(await ownsSubject(userId, parsed.data.subjectId))) return fail('Subject not found.');
  await db.insert(subjectAssessments).values({ userId, ...parsed.data });
  refreshPlan();
  return { success: 'Assessment added.' };
});

export const updateAssessmentAction = userAction('updateAssessment', async (userId, form) => {
  const parsed = z
    .object({ id: z.uuid(), status: z.enum(['todo', 'done']), actualGrade: z.string().max(20) })
    .safeParse({
      id: form.get('id'),
      status: form.get('status'),
      actualGrade: field(form, 'actualGrade'),
    });
  if (!parsed.success) return invalid(parsed.error);
  const changed = await db
    .update(subjectAssessments)
    .set({
      status: parsed.data.status,
      actualGrade: parsed.data.actualGrade || null,
      updatedAt: new Date(),
    })
    .where(and(eq(subjectAssessments.userId, userId), eq(subjectAssessments.id, parsed.data.id)))
    .returning({ id: subjectAssessments.id });
  if (!changed.length) return fail('Assessment not found.');
  refreshPlan();
  return { success: 'Assessment updated.' };
});

export const saveTopicAction = userAction('saveTopic', async (userId, form) => {
  const parsed = z
    .object({
      id: optionalId,
      subjectId: z.uuid(),
      title,
      priority: z.coerce.number().int().min(1).max(3),
      status: z.enum([
        'not_started',
        'learning',
        'practising',
        'demonstrated_mastery',
        'needs_revision',
      ]),
      nextRevisionDate: optionalDate,
    })
    .safeParse({
      id: field(form, 'id'),
      subjectId: form.get('subjectId'),
      title: form.get('title'),
      priority: form.get('priority'),
      status: form.get('status'),
      nextRevisionDate: field(form, 'nextRevisionDate'),
    });
  if (!parsed.success) return invalid(parsed.error);
  const input = parsed.data;
  if (!(await ownsSubject(userId, input.subjectId))) return fail('Subject not found.');
  if (input.id) {
    const changed = await db
      .update(subjectTopics)
      .set({
        subjectId: input.subjectId,
        title: input.title,
        priority: input.priority,
        status: input.status,
        nextRevisionDate: input.nextRevisionDate,
        updatedAt: new Date(),
      })
      .where(and(eq(subjectTopics.userId, userId), eq(subjectTopics.id, input.id)))
      .returning({ id: subjectTopics.id });
    if (!changed.length) return fail('Topic not found.');
  } else
    await db.insert(subjectTopics).values({
      userId,
      subjectId: input.subjectId,
      title: input.title,
      priority: input.priority,
      status: input.status,
      nextRevisionDate: input.nextRevisionDate,
    });
  refreshEvidence();
  return { success: 'Topic saved. Practice evidence remains separate from grades.' };
});

export const addTopicPracticeAction = userAction('addTopicPractice', async (userId, form) => {
  const score = z.union([z.literal(''), z.coerce.number().int().min(0).max(10000)]);
  const parsed = z
    .object({
      topicId: z.uuid(),
      date: calendarDate,
      type: z.enum(['active_recall', 'quiz', 'past_paper', 'problem_solving', 'explanation']),
      correct: score,
      total: score,
      confidence: optionalRating,
      durationMinutes: optionalMinutes,
      note: optionalText(1000),
    })
    .safeParse({
      topicId: form.get('topicId'),
      date: form.get('date'),
      type: form.get('type'),
      correct: field(form, 'correct'),
      total: field(form, 'total'),
      confidence: field(form, 'confidence'),
      durationMinutes: field(form, 'durationMinutes'),
      note: field(form, 'note'),
    });
  if (!parsed.success) return invalid(parsed.error);
  const input = parsed.data;
  if (
    !validScoredAttempt(
      input.correct === '' ? null : input.correct,
      input.total === '' ? null : input.total,
    )
  )
    return fail('Enter both score fields with 0 ≤ correct ≤ total and total above zero.');
  if (input.date > (await todayFor(userId))) return fail('Practice date cannot be in the future.');
  if (
    !(
      await db
        .select({ id: subjectTopics.id })
        .from(subjectTopics)
        .where(and(eq(subjectTopics.userId, userId), eq(subjectTopics.id, input.topicId)))
        .limit(1)
    )[0]
  )
    return fail('Topic not found.');
  await db.insert(topicPractices).values({
    userId,
    topicId: input.topicId,
    date: input.date,
    type: input.type,
    correct: input.correct === '' ? null : input.correct,
    total: input.total === '' ? null : input.total,
    confidence: input.confidence,
    durationMinutes: input.durationMinutes,
    note: input.note,
  });
  refreshEvidence();
  return { success: 'Practice evidence recorded.' };
});

export const saveCriterionAction = userAction('saveCriterion', async (userId, form) => {
  const parsed = z
    .object({
      id: optionalId,
      taskId: z.uuid(),
      title: text().min(1).max(200),
      met: z.boolean(),
    })
    .safeParse({
      id: field(form, 'id'),
      taskId: form.get('taskId'),
      title: form.get('title'),
      met: form.get('met') === 'on',
    });
  if (!parsed.success) return invalid(parsed.error);
  const input = parsed.data;
  const result = await db.transaction(async (tx) => {
    const milestone = (
      await tx
        .select({ id: tasks.id })
        .from(tasks)
        .where(
          and(eq(tasks.userId, userId), eq(tasks.id, input.taskId), eq(tasks.isMilestone, true)),
        )
        .for('update')
        .limit(1)
    )[0];
    if (!milestone) return fail('Milestone not found.');
    if (input.id) {
      const changed = await tx
        .update(milestoneCriteria)
        .set({ title: input.title, met: input.met, updatedAt: new Date() })
        .where(
          and(
            eq(milestoneCriteria.userId, userId),
            eq(milestoneCriteria.id, input.id),
            eq(milestoneCriteria.taskId, input.taskId),
          ),
        )
        .returning({ id: milestoneCriteria.id });
      if (!changed.length) return fail('Criterion not found.');
    } else
      await tx
        .insert(milestoneCriteria)
        .values({ userId, taskId: input.taskId, title: input.title, met: input.met });
    return { success: 'Quality criterion saved.' };
  });
  if (result.success) refreshEvidence();
  return result;
});

export const saveMilestoneReviewAction = userAction('saveMilestoneReview', async (userId, form) => {
  const parsed = z
    .object({
      taskId: z.uuid(),
      state: z.enum(['not_reviewed', 'needs_improvements', 'meets_criteria']),
      reviewer: text().min(1).max(80),
      reviewedOn: optionalDate,
      repositoryUrl: optionalUrl,
      testReference: optionalText(500),
      documentationUrl: optionalUrl,
      note: optionalText(2000),
    })
    .safeParse({
      taskId: form.get('taskId'),
      state: form.get('state'),
      reviewer: form.get('reviewer'),
      reviewedOn: field(form, 'reviewedOn'),
      repositoryUrl: field(form, 'repositoryUrl'),
      testReference: field(form, 'testReference'),
      documentationUrl: field(form, 'documentationUrl'),
      note: field(form, 'note'),
    });
  if (!parsed.success) return invalid(parsed.error);
  const input = parsed.data;
  const result = await db.transaction(async (tx) => {
    const task = (
      await tx
        .select()
        .from(tasks)
        .where(
          and(eq(tasks.userId, userId), eq(tasks.id, input.taskId), eq(tasks.isMilestone, true)),
        )
        .for('update')
        .limit(1)
    )[0];
    if (!task) return fail('Milestone not found.');
    const criteria = await tx
      .select()
      .from(milestoneCriteria)
      .where(and(eq(milestoneCriteria.userId, userId), eq(milestoneCriteria.taskId, input.taskId)));
    if (input.state === 'meets_criteria' && !canAcceptMilestone(criteria))
      return fail('Define and meet each criterion before marking acceptance.');
    if (input.state === 'meets_criteria' && !input.reviewedOn)
      return fail('Record the review date.');
    await tx
      .insert(milestoneReviews)
      .values({ userId, ...input })
      .onConflictDoUpdate({
        target: [milestoneReviews.userId, milestoneReviews.taskId],
        set: { ...input, updatedAt: new Date() },
      });
    await tx.insert(milestoneReviewHistory).values({
      userId,
      ...input,
      criteriaSnapshot: JSON.stringify(
        criteria.map((item) => ({ title: item.title, met: item.met })),
      ),
    });
    return { success: 'Milestone review saved separately from task completion.' };
  });
  if (result.success) refreshEvidence();
  return result;
});

export const addGrammarMistakeAction = userAction('addGrammarMistake', async (userId, form) => {
  const parsed = z
    .object({
      practiceId: optionalId,
      original: text().min(1).max(1000),
      corrected: text().min(1).max(1000),
      category: text().min(1).max(80),
      note: optionalText(1000),
    })
    .safeParse({
      practiceId: field(form, 'practiceId'),
      original: form.get('original'),
      corrected: form.get('corrected'),
      category: form.get('category'),
      note: field(form, 'note'),
    });
  if (!parsed.success) return invalid(parsed.error);
  if (
    parsed.data.practiceId &&
    !(
      await db
        .select({ id: englishPractices.id })
        .from(englishPractices)
        .where(
          and(eq(englishPractices.userId, userId), eq(englishPractices.id, parsed.data.practiceId)),
        )
        .limit(1)
    )[0]
  )
    return fail('Practice not found.');
  await db.insert(grammarMistakes).values({ userId, ...parsed.data });
  refreshEvidence();
  return { success: 'Correction recorded.' };
});

export const reviewGrammarMistakeAction = userAction(
  'reviewGrammarMistake',
  async (userId, form) => {
    const id = z.uuid().safeParse(form.get('id'));
    if (!id.success) return invalid(id.error);
    const changed = await db
      .update(grammarMistakes)
      .set({ reviewedAt: new Date() })
      .where(and(eq(grammarMistakes.userId, userId), eq(grammarMistakes.id, id.data)))
      .returning({ id: grammarMistakes.id });
    if (!changed.length) return fail('Correction not found.');
    refreshEvidence();
    return { success: 'Correction marked reviewed.' };
  },
);

export const addMetricAction = userAction('addMetric', async (userId, form) => {
  const parsed = MetricSchema.safeParse({
    date: form.get('date'),
    type: field(form, 'type'),
    value: form.get('value'),
    unit: field(form, 'unit'),
    note: field(form, 'note'),
  });
  if (!parsed.success) return invalid(parsed.error);
  if (parsed.data.date > (await todayFor(userId)))
    return fail('Measurement date cannot be in the future.');
  await db.insert(metricEntries).values({ userId, ...parsed.data });
  refreshPlan();
  return { success: 'Measurement recorded.' };
});

export const saveReviewAction = userAction('saveReview', async (userId, form) => {
  const weekStart = calendarDate.safeParse(form.get('weekStart'));
  if (!weekStart.success) return fail('Choose a valid week.');
  const note = field(form, 'nextWins').trim();
  if (note.length > 2000) return fail('Keep your note under 2,000 characters.');
  const existing = await getReview(userId, weekStart.data);
  let answers: Record<string, string> = {};
  if (existing?.answers) {
    try {
      answers = JSON.parse(existing.answers) as Record<string, string>;
    } catch {
      answers = {};
    }
  }
  answers.nextWins = note;
  await db
    .insert(weeklyReviews)
    .values({ userId, weekStart: weekStart.data, answers: JSON.stringify(answers) })
    .onConflictDoUpdate({
      target: [weeklyReviews.userId, weeklyReviews.weekStart],
      set: { answers: JSON.stringify(answers), updatedAt: new Date() },
    });
  refreshPlan();
  return { success: 'Note saved.' };
});
