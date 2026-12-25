'use server';

import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/lib/db';
import { projects } from '@/lib/db/schema';
import { ownsGoal } from '@/lib/dal/ownership';
import { ProjectSchema } from '@/lib/validations/life';
import { fail, field, invalid, refreshPlan, userAction } from './shared';

export const createProjectAction = userAction('createProject', async (userId, form) => {
  const parsed = ProjectSchema.safeParse({
    name: field(form, 'name'),
    description: field(form, 'description'),
    type: field(form, 'type'),
    goalId: field(form, 'goalId'),
    deadline: field(form, 'deadline'),
    repositoryUrl: field(form, 'repositoryUrl'),
  });
  if (!parsed.success) return invalid(parsed.error);
  if (parsed.data.goalId && !(await ownsGoal(userId, parsed.data.goalId)))
    return fail('Goal not found.');
  await db.insert(projects).values({ userId, ...parsed.data });
  refreshPlan();
  return { success: 'Project created.' };
});

export const editProjectAction = userAction('editProject', async (userId, form) => {
  const id = z.uuid().safeParse(form.get('id'));
  if (!id.success) return fail('Project not found.');
  const [current] = await db
    .select()
    .from(projects)
    .where(and(eq(projects.userId, userId), eq(projects.id, id.data)))
    .limit(1);
  if (!current) return fail('Project not found.');
  const keep = (key: string, saved: string | null) =>
    form.has(key) ? field(form, key) : (saved ?? '');
  const parsed = ProjectSchema.safeParse({
    name: keep('name', current.name),
    description: keep('description', current.description),
    type: keep('type', current.type),
    goalId: keep('goalId', current.goalId),
    deadline: keep('deadline', current.deadline),
    repositoryUrl: keep('repositoryUrl', current.repositoryUrl),
  });
  const status = z
    .enum(['active', 'paused', 'completed', 'cancelled'])
    .safeParse(form.has('status') ? form.get('status') : current.status);
  if (!parsed.success) return invalid(parsed.error);
  if (!status.success) return invalid(status.error);
  if (parsed.data.goalId && !(await ownsGoal(userId, parsed.data.goalId)))
    return fail('Goal not found.');
  await db
    .update(projects)
    .set({ ...parsed.data, status: status.data, updatedAt: new Date() })
    .where(and(eq(projects.userId, userId), eq(projects.id, id.data)));
  refreshPlan();
  return { success: 'Project saved.' };
});

export const setProjectArchiveAction = userAction('setProjectArchive', async (userId, form) => {
  const parsed = z
    .object({ id: z.uuid(), archive: z.enum(['yes', 'no']) })
    .safeParse({ id: form.get('id'), archive: form.get('archive') });
  if (!parsed.success) return invalid(parsed.error);
  if (parsed.data.archive === 'yes' && form.get('confirm') !== 'yes')
    return fail('Confirm archiving this project.');
  const changed = await db
    .update(projects)
    .set({ archivedAt: parsed.data.archive === 'yes' ? new Date() : null, updatedAt: new Date() })
    .where(and(eq(projects.userId, userId), eq(projects.id, parsed.data.id)))
    .returning({ id: projects.id });
  if (!changed.length) return fail('Project not found.');
  refreshPlan();
  return { success: parsed.data.archive === 'yes' ? 'Project archived.' : 'Project restored.' };
});

export const updateProjectStatusAction = userAction('updateProjectStatus', async (userId, form) => {
  const parsed = z
    .object({ id: z.uuid(), status: z.enum(['active', 'paused', 'completed', 'cancelled']) })
    .safeParse({ id: form.get('id'), status: form.get('status') });
  if (!parsed.success) return invalid(parsed.error);
  const changed = await db
    .update(projects)
    .set({ status: parsed.data.status, updatedAt: new Date() })
    .where(and(eq(projects.userId, userId), eq(projects.id, parsed.data.id)))
    .returning({ id: projects.id });
  if (!changed.length) return fail('Project not found.');
  refreshPlan();
  return { success: 'Project updated.' };
});
