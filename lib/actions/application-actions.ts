'use server';

import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/lib/db';
import { tasks, internshipApplications, applicationStageHistory } from '@/lib/db/schema';
import { todayFor } from '@/lib/dal/user-settings';
import {
  optionalDate,
  optionalId,
  optionalText,
  optionalUrl,
  title,
} from '@/lib/validations/common';
import { fail, field, invalid, refreshEvidence, userAction } from './shared';

const stages = z.enum([
  'saved',
  'applied',
  'online_assessment',
  'technical_interview',
  'hr_interview',
  'offer',
  'rejected',
  'withdrawn',
  'custom',
]);

export const saveApplicationAction = userAction('saveApplication', async (userId, form) => {
  const parsed = z
    .object({
      id: optionalId,
      company: title,
      roleTitle: title,
      roleTrack: z.enum(['SE', 'AI', 'DevOps', 'QA', 'Other']),
      stage: z.union([stages, z.literal('')]).transform((item) => item || null),
      stageOn: optionalDate,
      url: optionalUrl,
      location: optionalText(160),
      arrangement: z.enum(['', 'onsite', 'hybrid', 'remote']).transform((item) => item || null),
      appliedOn: optionalDate,
      followUpDate: optionalDate,
      contactName: optionalText(160),
      note: optionalText(2000),
    })
    .safeParse({
      id: field(form, 'id'),
      company: form.get('company'),
      roleTitle: form.get('roleTitle'),
      roleTrack: form.get('roleTrack'),
      stage: field(form, 'stage'),
      stageOn: field(form, 'stageOn'),
      url: field(form, 'url'),
      location: field(form, 'location'),
      arrangement: field(form, 'arrangement'),
      appliedOn: field(form, 'appliedOn'),
      followUpDate: field(form, 'followUpDate'),
      contactName: field(form, 'contactName'),
      note: field(form, 'note'),
    });
  if (!parsed.success) return invalid(parsed.error);
  const { id, stage: requestedStage, stageOn: requestedStageOn, ...input } = parsed.data;
  const today = await todayFor(userId);
  if (input.appliedOn && input.appliedOn > today)
    return fail('Application date cannot be in the future.');
  if (id) {
    const result = await db.transaction(async (tx) => {
      const [current] = await tx
        .select({ stage: internshipApplications.stage })
        .from(internshipApplications)
        .where(and(eq(internshipApplications.userId, userId), eq(internshipApplications.id, id)))
        .for('update');
      if (!current) return fail('Application not found.');
      if (current.stage === 'saved' && input.appliedOn)
        return fail('Use Update stage to mark this opportunity as applied.');
      if (!['saved', 'withdrawn'].includes(current.stage) && !input.appliedOn)
        return fail('Keep the actual application date for a submitted application.');
      if (input.appliedOn) {
        const events = await tx
          .select({
            stageOn: applicationStageHistory.stageOn,
            toStage: applicationStageHistory.toStage,
          })
          .from(applicationStageHistory)
          .where(
            and(
              eq(applicationStageHistory.userId, userId),
              eq(applicationStageHistory.applicationId, id),
            ),
          );
        if (
          events.some(
            (event) =>
              event.toStage !== 'applied' &&
              event.toStage !== 'saved' &&
              event.stageOn &&
              event.stageOn < input.appliedOn!,
          )
        ) {
          return fail('Application date cannot be after a recorded later stage date.');
        }
      }
      await tx
        .update(internshipApplications)
        .set({ ...input, updatedAt: new Date() })
        .where(and(eq(internshipApplications.userId, userId), eq(internshipApplications.id, id)));
      if (input.appliedOn) {
        await tx
          .update(applicationStageHistory)
          .set({ stageOn: input.appliedOn })
          .where(
            and(
              eq(applicationStageHistory.userId, userId),
              eq(applicationStageHistory.applicationId, id),
              eq(applicationStageHistory.toStage, 'applied'),
            ),
          );
      }
      return null;
    });
    if (result) return result;
  } else {
    const stage =
      requestedStage === 'saved' && input.appliedOn
        ? 'applied'
        : (requestedStage ?? (input.appliedOn ? 'applied' : 'saved'));
    if (!['saved', 'withdrawn'].includes(stage) && !input.appliedOn)
      return fail('Enter the actual application date for this stage.');
    const stageOn = stage === 'applied' ? input.appliedOn! : (requestedStageOn ?? today);
    if (stageOn > today) return fail('Stage date cannot be in the future.');
    if (input.appliedOn && stageOn < input.appliedOn)
      return fail('Stage date cannot be before the application submission date.');
    await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(internshipApplications)
        .values({ userId, ...input, stage })
        .returning({ id: internshipApplications.id });
      await tx
        .insert(applicationStageHistory)
        .values({ userId, applicationId: created.id, fromStage: null, toStage: stage, stageOn });
    });
  }
  refreshEvidence();
  return {
    success: id
      ? 'Application updated.'
      : requestedStage === 'withdrawn'
        ? 'Withdrawn opportunity recorded.'
        : input.appliedOn
          ? 'Submitted application recorded.'
          : 'Opportunity saved; it is not counted as submitted.',
  };
});

export const changeApplicationStageAction = userAction(
  'changeApplicationStage',
  async (userId, form) => {
    const parsed = z
      .object({ id: z.uuid(), stage: stages, appliedOn: optionalDate, stageOn: optionalDate })
      .safeParse({
        id: form.get('id'),
        stage: form.get('stage'),
        appliedOn: field(form, 'appliedOn'),
        stageOn: field(form, 'stageOn'),
      });
    if (!parsed.success) return invalid(parsed.error);
    const input = parsed.data;
    // Read before the transaction: this query uses the pool, and the embedded
    // database has a single connection that the transaction already holds.
    const today = await todayFor(userId);
    const result = await db.transaction(async (tx) => {
      const current = (
        await tx
          .select()
          .from(internshipApplications)
          .where(
            and(eq(internshipApplications.userId, userId), eq(internshipApplications.id, input.id)),
          )
          .for('update')
          .limit(1)
      )[0];
      if (!current) return fail('Application not found.');
      if (input.stage === 'saved' && current.appliedOn)
        return fail('A submitted application cannot return to Not applied yet.');
      const appliedOn =
        current.appliedOn ??
        (['saved', 'withdrawn'].includes(input.stage) ? null : input.appliedOn);
      if (!['saved', 'withdrawn'].includes(input.stage) && !appliedOn)
        return fail('Enter the date you first submitted the application.');
      if (!current.appliedOn && appliedOn && appliedOn > today)
        return fail('Application date cannot be in the future.');
      const stageOn = input.stage === 'applied' ? appliedOn! : (input.stageOn ?? today);
      if (stageOn > today) return fail('Stage date cannot be in the future.');
      if (appliedOn && stageOn < appliedOn)
        return fail('Stage date cannot be before the application submission date.');
      if (current.stage === input.stage) {
        const latest = (
          await tx
            .select()
            .from(applicationStageHistory)
            .where(
              and(
                eq(applicationStageHistory.userId, userId),
                eq(applicationStageHistory.applicationId, input.id),
              ),
            )
            .orderBy(desc(applicationStageHistory.changedAt), desc(applicationStageHistory.id))
            .limit(1)
        )[0];
        if (latest?.stageOn === stageOn) return fail('This stage date is already recorded.');
        if (latest && latest.toStage === current.stage) {
          await tx
            .update(applicationStageHistory)
            .set({ stageOn })
            .where(
              and(
                eq(applicationStageHistory.userId, userId),
                eq(applicationStageHistory.id, latest.id),
              ),
            );
        } else {
          await tx.insert(applicationStageHistory).values({
            userId,
            applicationId: input.id,
            fromStage: null,
            toStage: current.stage,
            stageOn,
          });
        }
        await tx
          .update(internshipApplications)
          .set({ updatedAt: new Date() })
          .where(
            and(eq(internshipApplications.userId, userId), eq(internshipApplications.id, input.id)),
          );
        return { success: 'Stage date saved.' };
      }
      await tx
        .update(internshipApplications)
        .set({ stage: input.stage, appliedOn, updatedAt: new Date() })
        .where(
          and(eq(internshipApplications.userId, userId), eq(internshipApplications.id, input.id)),
        );
      await tx.insert(applicationStageHistory).values({
        userId,
        applicationId: input.id,
        fromStage: current.stage,
        toStage: input.stage,
        stageOn,
      });
      return { success: 'Application stage recorded in history.' };
    });
    if (result.success) refreshEvidence();
    return result;
  },
);

export const deleteApplicationAction = userAction('deleteApplication', async (userId, form) => {
  const id = z.uuid().safeParse(form.get('id'));
  if (!id.success) return fail('Choose a valid opportunity to delete.');
  const deleted = await db
    .delete(internshipApplications)
    .where(and(eq(internshipApplications.userId, userId), eq(internshipApplications.id, id.data)))
    .returning({ id: internshipApplications.id });
  if (!deleted.length) return fail('Opportunity not found.');
  refreshEvidence();
  return { success: 'Opportunity deleted.' };
});

export const createApplicationFollowUpAction = userAction(
  'createApplicationFollowUp',
  async (userId, form) => {
    const id = z.uuid().safeParse(form.get('id'));
    if (!id.success) return invalid(id.error);
    const result = await db.transaction(async (tx) => {
      const application = (
        await tx
          .select()
          .from(internshipApplications)
          .where(
            and(eq(internshipApplications.userId, userId), eq(internshipApplications.id, id.data)),
          )
          .for('update')
          .limit(1)
      )[0];
      if (!application) return fail('Application not found.');
      if (!application.followUpDate) return fail('Choose a follow-up date first.');
      if (application.followUpTaskId) return fail('Follow-up task already exists.');
      const [task] = await tx
        .insert(tasks)
        .values({
          userId,
          title: `Follow up: ${application.company}`.slice(0, 160),
          area: 'Career',
          dueDate: application.followUpDate,
          status: 'todo',
          details: `${application.roleTitle} (${application.roleTrack})`,
        })
        .returning({ id: tasks.id });
      await tx
        .update(internshipApplications)
        .set({ followUpTaskId: task.id, updatedAt: new Date() })
        .where(
          and(eq(internshipApplications.userId, userId), eq(internshipApplications.id, id.data)),
        );
      return { success: 'Ordinary follow-up task created.' };
    });
    if (result.success) refreshEvidence();
    return result;
  },
);
