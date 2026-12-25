'use server';

import { revalidatePath } from 'next/cache';
import { getCurrentUser } from '@/lib/auth/session';
import { NoteUpsertSchema } from '@/lib/validations/note';
import { deleteNote, upsertNote } from '@/lib/dal/notes';
import { todayFor } from '@/lib/dal/user-settings';
import { runAction } from './run-action';

export type NoteActionState = {
  error?: string;
  success?: boolean;
};

export async function upsertNoteAction(
  _prevState: NoteActionState,
  formData: FormData,
): Promise<NoteActionState> {
  return runAction<NoteActionState>('upsertNote', async () => {
    const user = await getCurrentUser();
    if (!user) return { error: 'Unauthorized' };
    const parsed = NoteUpsertSchema.safeParse({
      date: formData.get('date'),
      content: formData.get('content'),
    });
    if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
    const { date, content } = parsed.data;
    if (date !== (await todayFor(user.id))) return { error: 'Past journal entries are read-only.' };

    if (content) await upsertNote(user.id, date, content);
    else if (!(await deleteNote(user.id, date))) return { error: 'Write something before saving.' };
    for (const path of ['/notes', '/dashboard', '/today', '/review']) revalidatePath(path);
    return { success: true };
  });
}
