import { unstable_rethrow } from 'next/navigation';
import { logError } from '@/lib/log';
import { UserFacingError } from '@/lib/utils/user-facing-error';

export const SAVE_FAILED = 'Could not save. Check your connection and try again.';

/**
 * Run the body of a Server Action so that an unexpected failure becomes a
 * message in the form instead of replacing the page. Redirects and other
 * Next.js control-flow errors must keep propagating.
 */
export async function runAction<State extends { error?: string }>(
  name: string,
  body: () => Promise<State>,
): Promise<State | { error: string }> {
  try {
    return await body();
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof UserFacingError) return { error: error.message };
    logError('action.failed', error, { action: name });
    return { error: SAVE_FAILED };
  }
}
