import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';

const upsertNoteAction = vi.hoisted(() => vi.fn());
vi.mock('@/lib/actions/note-actions', () => ({ upsertNoteAction }));

import { DailyNoteEditor } from '@/components/notes/daily-note-editor';

beforeEach(() => upsertNoteAction.mockReset().mockResolvedValue({ success: true }));

it('says that saving a cleared entry deletes it', async () => {
  render(<DailyNoteEditor date="2026-10-09" initialContent="A good day" />);
  const entry = screen.getByRole('textbox');

  fireEvent.change(entry, { target: { value: 'A better day' } });
  expect(screen.getByRole('button', { name: 'Save entry' })).toBeEnabled();

  fireEvent.change(entry, { target: { value: '  ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Delete entry' }));
  await waitFor(() =>
    expect(screen.getByRole('status')).toHaveTextContent('Journal entry deleted'),
  );
  expect(upsertNoteAction).toHaveBeenCalledOnce();
});

it('does not offer to delete an entry that was never written', () => {
  render(<DailyNoteEditor date="2026-10-09" initialContent="" />);
  fireEvent.change(screen.getByRole('textbox'), { target: { value: ' ' } });
  expect(screen.queryByRole('button', { name: 'Delete entry' })).not.toBeInTheDocument();
});
