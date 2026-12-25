import { beforeEach, describe, expect, it, vi } from 'vitest';
import { redirect } from 'next/navigation';

const log = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock('@/lib/log', () => ({ logError: log.error }));

import { runAction, SAVE_FAILED } from '@/lib/actions/run-action';
import { UserFacingError } from '@/lib/utils/user-facing-error';

describe('runAction', () => {
  beforeEach(() => log.error.mockReset());

  it('returns a safe message and logs the details of an unexpected failure', async () => {
    const failure = new Error('connect ECONNREFUSED 10.0.0.1');
    const result = await runAction('saveTask', () => Promise.reject(failure));
    expect(result).toEqual({ error: SAVE_FAILED });
    expect(log.error).toHaveBeenCalledWith('action.failed', failure, { action: 'saveTask' });
  });

  it('shows a message that was written for the user, without logging it', async () => {
    const result = await runAction('saveTask', () =>
      Promise.reject(new UserFacingError('Task not found.')),
    );
    expect(result).toEqual({ error: 'Task not found.' });
    expect(log.error).not.toHaveBeenCalled();
  });

  it('lets a redirect through', async () => {
    await expect(runAction('createHabit', async () => redirect('/habits'))).rejects.toMatchObject({
      digest: expect.stringContaining('NEXT_REDIRECT'),
    });
  });
});
