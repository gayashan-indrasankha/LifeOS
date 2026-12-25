import { unstable_rethrow } from 'next/navigation';

export type ActionResult = { error?: string; success?: string };

/** A lost connection rejects the call instead of returning an error; report it the same way. */
export async function runAction<T extends { error?: string }>(call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (error) {
    // Redirects and not-found responses are thrown on purpose and belong to Next.
    unstable_rethrow(error);
    return { error: 'Could not save. Check your connection and try again.' } as T;
  }
}
