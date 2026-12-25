import { afterEach, describe, expect, it, vi } from 'vitest';
import { onRequestError } from '@/instrumentation';
import { describeError, logError, logWarning } from '@/lib/log';

function capture(method: 'error' | 'warn') {
  return vi.spyOn(console, method).mockImplementation(() => {});
}

afterEach(() => vi.restoreAllMocks());

describe('describeError', () => {
  it('keeps the code but not the text of a database error', () => {
    const cause = Object.assign(new Error('duplicate key: owner@example.test'), {
      code: '23505',
      constraint_name: 'user_email_unique',
      query: 'insert into "user"',
    });
    const error = new Error('Failed query: insert ... params: owner@example.test', { cause });

    const details = describeError(error);

    expect(details).toMatchObject({ code: '23505', constraint: 'user_email_unique' });
    expect(JSON.stringify(details)).not.toContain('owner@example.test');
  });

  it('keeps the message of an ordinary error', () => {
    expect(describeError(new TypeError('Not a function'))).toMatchObject({
      name: 'TypeError',
      message: 'Not a function',
    });
  });

  it('does not log the content of a thrown value that is not an error', () => {
    expect(describeError('private text')).toEqual({ name: 'string' });
  });
});

describe('log lines', () => {
  it('writes one JSON line with the event and its fields', () => {
    const error = capture('error');
    const warn = capture('warn');

    logError('import_failed', new Error('Broken\nfile'), { records: 3 });
    logWarning('slow_query', { ms: 900 });

    const line = error.mock.calls[0][0] as string;
    expect(line).not.toContain('\n');
    expect(JSON.parse(line)).toMatchObject({ level: 'error', event: 'import_failed', records: 3 });
    expect(JSON.parse(warn.mock.calls[0][0] as string)).toEqual({
      level: 'warn',
      event: 'slow_query',
      ms: 900,
    });
  });
});

describe('onRequestError', () => {
  it('logs the route and digest without the query string or headers', async () => {
    const spy = capture('error');
    const error = Object.assign(new Error('Render failed'), { digest: '12345' });

    await onRequestError(
      error,
      {
        path: '/habits/secret-id/edit?token=private',
        method: 'GET',
        headers: { cookie: 'session=private' },
      },
      {
        routerKind: 'App Router',
        routePath: '/habits/[id]/edit',
        routeType: 'render',
        renderSource: 'react-server-components',
        revalidateReason: undefined,
      },
    );

    const line = spy.mock.calls[0][0] as string;
    expect(JSON.parse(line)).toMatchObject({
      event: 'request_failed',
      method: 'GET',
      route: '/habits/[id]/edit',
      error: { digest: '12345' },
    });
    expect(line).not.toMatch(/private|secret-id/);
  });
});
