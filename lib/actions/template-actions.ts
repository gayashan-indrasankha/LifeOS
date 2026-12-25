'use server';

import { z } from 'zod';
import { requireUser } from '@/lib/auth/session';
import {
  installPersonalLifeOs,
  previewPersonalLifeOs,
  type Plan,
  type SetupOptions,
} from '@/lib/life-os/install';
import { sectionLabels } from '@/lib/life-os/preset';
import { UserFacingError } from '@/lib/utils/user-facing-error';
import { runAction } from './run-action';
import { fail, refresh, refreshPlan, userAction } from './shared';

const section = z.enum(
  Object.keys(sectionLabels) as [keyof typeof sectionLabels, ...(keyof typeof sectionLabels)[]],
);

function parse(form: FormData): SetupOptions {
  const sections = z.array(section).min(1).safeParse(form.getAll('section'));
  if (!sections.success) throw new UserFacingError('Choose at least one section.');
  return { sections: sections.data, confirm: form.get('confirm') === 'yes' };
}

export async function previewLifeTemplateAction(
  form: FormData,
): Promise<{ plan?: Plan; error?: string }> {
  return runAction<{ plan?: Plan; error?: string }>('previewLifeTemplate', async () => ({
    plan: await previewPersonalLifeOs((await requireUser()).id, parse(form)),
  }));
}

export const applyLifeTemplateAction = userAction('applyLifeTemplate', async (userId, form) => {
  const options = parse(form);
  if (!options.confirm) return fail('Review the preview and confirm before installing.');
  const result = await installPersonalLifeOs(userId, options);
  refreshPlan();
  refresh('/habits', '/settings', '/settings/life-os');
  return {
    success: `Created ${result.created} items. Kept ${result.existing} existing or previously removed items. ${result.conflicts} need review.`,
  };
});
