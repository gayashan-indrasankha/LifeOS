import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  user: { id: 'owner' } as { id: string } | null,
  getSession: vi.fn(),
  unsubscribe: vi.fn(),
}));
vi.mock('@/lib/auth/session', () => ({ getCurrentUser: async () => mocks.user }));
vi.mock('@/lib/auth/server', () => ({ auth: { api: { getSession: mocks.getSession } } }));
vi.mock('@/lib/realtime/change-hub', () => ({
  TooManyStreamsError: class extends Error {},
  changeHub: { subscribe: async () => mocks.unsubscribe },
}));

import { GET } from '@/app/api/realtime/route';

const HEARTBEAT = 25_000;

async function openStream() {
  const response = await GET(new Request('http://localhost/api/realtime'));
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  // The greeting and the first resync are queued before the response returns.
  await reader.read();
  await reader.read();
  return async () => {
    const { done, value } = await reader.read();
    return done ? 'closed' : decoder.decode(value);
  };
}

describe('realtime route', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mocks.user = { id: 'owner' };
    mocks.getSession.mockReset();
    mocks.unsubscribe.mockReset();
  });
  afterEach(() => vi.useRealTimers());

  it('requires a signed-in user', async () => {
    mocks.user = null;
    expect((await GET(new Request('http://localhost/api/realtime'))).status).toBe(401);
  });

  it('keeps the stream while the session is valid and never extends that session', async () => {
    mocks.getSession.mockResolvedValue({ user: { id: 'owner' } });
    const next = await openStream();
    await vi.advanceTimersByTimeAsync(HEARTBEAT);
    expect(await next()).toBe(': keep-alive\n\n');
    expect(mocks.getSession).toHaveBeenCalledWith(
      expect.objectContaining({ query: expect.objectContaining({ disableRefresh: true }) }),
    );
  });

  it('closes the stream after the session was revoked', async () => {
    mocks.getSession.mockResolvedValue(null);
    const next = await openStream();
    await vi.advanceTimersByTimeAsync(HEARTBEAT);
    expect(await next()).toBe('closed');
    expect(mocks.unsubscribe).toHaveBeenCalledOnce();
  });

  it('survives a short database problem', async () => {
    mocks.getSession.mockRejectedValue(new Error('timeout'));
    const next = await openStream();
    await vi.advanceTimersByTimeAsync(HEARTBEAT);
    expect(await next()).toBe(': keep-alive\n\n');
  });
});
