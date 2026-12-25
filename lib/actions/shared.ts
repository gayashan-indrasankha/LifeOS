import { revalidatePath } from 'next/cache';
import type { z } from 'zod';
import { requireUser } from '@/lib/auth/session';
import { runAction } from './run-action';

export type LifeActionState = { error?: string; success?: string };

/** Build a form action that knows the signed-in user and never throws to the client. */
export function userAction<State extends LifeActionState = LifeActionState>(
  name: string,
  handler: (userId: string, form: FormData) => Promise<NoInfer<State>>,
) {
  return async (_: State, form: FormData): Promise<State> =>
    (await runAction(name, async () => handler((await requireUser()).id, form))) as State;
}

export const fail = (error: string): LifeActionState => ({ error });
export const invalid = (error: z.ZodError): LifeActionState =>
  fail(error.issues[0]?.message ?? 'Check the form fields.');

export const field = (form: FormData, key: string) => String(form.get(key) ?? '').trim();
export const checked = (form: FormData, key: string) => form.get(key) === 'on';
export const weekdayMask = (form: FormData) =>
  form.has('weekdaySelection')
    ? Array.from({ length: 7 }, (_, index) =>
        form.getAll('weekday').includes(String(index)) ? '1' : '0',
      ).join('')
    : field(form, 'weekdayMask');

export function refresh(...paths: string[]) {
  for (const path of paths) revalidatePath(path);
}
export const refreshPlan = () => refresh('/dashboard', '/today', '/week', '/goals', '/review');
export const refreshEvidence = () =>
  refresh('/dashboard', '/today', '/goals', '/goals/evidence', '/review');
