/**
 * What a call leaves: a ring a mock; a masked read with secrets as
 * markers and no body, a raw read as it came; bodies bounded across
 * every mock, the oldest given up first.
 */

import { describe, expect, it } from 'vitest';
import { createMockCallLogs, type MockCallExchange } from '../../src/mock/call-log';

const TOKEN = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJKb2huIERvZSJ9.c2lnbmF0dXJlMTIz';

function fact(path = '/notes') {
  return { at: 1_700_000_000_000, method: 'GET', path, status: 200, routeUid: 'route001', answerUid: 'answer01' };
}

function exchange(overrides: Partial<MockCallExchange> = {}): MockCallExchange {
  return {
    query: [],
    callHeaders: [],
    replyHeaders: [],
    bodies: { call: '', reply: '[]' },
    ...overrides,
  };
}

describe('the ring', () => {
  it('numbers a mock’s calls from one, each mock its own', () => {
    const logs = createMockCallLogs(10, 1000);
    expect(logs.record('a', fact(), exchange()).seq).toBe(1);
    expect(logs.record('a', fact(), exchange()).seq).toBe(2);
    expect(logs.record('b', fact(), exchange()).seq).toBe(1);
    expect(logs.rows('a').map((row) => row.seq)).toEqual([1, 2]);
    expect(logs.rows('none')).toEqual([]);
  });

  it('keeps the latest calls and lets the oldest go', () => {
    const logs = createMockCallLogs(2, 1000);
    for (const path of ['/1', '/2', '/3']) logs.record('a', fact(path), exchange());
    expect(logs.rows('a').map((row) => row.path)).toEqual(['/2', '/3']);
    expect(logs.detail('a', 1, 'raw')).toBeNull();
  });

  it('is emptied when its mock starts again, and numbers from one', () => {
    const logs = createMockCallLogs(10, 1000);
    logs.record('a', fact(), exchange());
    logs.open('a', 1_700_000_000_500);
    expect(logs.rows('a')).toEqual([]);
    expect(logs.record('a', fact(), exchange()).seq).toBe(1);
  });

  it('gives the rows after a number, and all of them from none', () => {
    const logs = createMockCallLogs(3, 1000);
    for (const path of ['/1', '/2', '/3', '/4']) logs.record('a', fact(path), exchange());
    expect(logs.rows('a', 2).map((row) => row.seq)).toEqual([3, 4]);
    expect(logs.rows('a', 0).map((row) => row.seq)).toEqual([2, 3, 4]);
    expect(logs.rows('a', 4)).toEqual([]);
    expect(logs.rows('a', 9)).toEqual([]);
  });

  it('says when it was opened: at its mock’s start, and at each start again', () => {
    const logs = createMockCallLogs(10, 1000);
    expect(logs.openedAt('a')).toBeNull();
    logs.open('a', 1_700_000_000_100);
    logs.record('a', fact(), exchange());
    expect(logs.openedAt('a')).toBe(1_700_000_000_100);
    logs.open('a', 1_700_000_000_900);
    expect(logs.openedAt('a')).toBe(1_700_000_000_900);
  });
});

describe('a read', () => {
  const logs = createMockCallLogs(10, 1000);
  logs.record(
    'a',
    fact(),
    exchange({
      query: [
        { key: 'tag', value: 'home' },
        { key: 'access_token', value: TOKEN },
      ],
      callHeaders: [
        { key: 'Authorization', value: `Bearer ${TOKEN}` },
        { key: 'Cookie', value: 'sid=abc123; theme=dark' },
        { key: 'Accept', value: 'application/json' },
      ],
      replyHeaders: [{ key: 'Set-Cookie', value: 'sid=abc123; Path=/; HttpOnly' }],
      bodies: { call: '{"password":"hunter2"}', reply: '{"ok":true}' },
    }),
  );

  it('gives everything as it came, raw', () => {
    const raw = logs.detail('a', 1, 'raw');
    expect(raw?.callHeaders[0]).toEqual({ key: 'Authorization', value: `Bearer ${TOKEN}` });
    expect(raw?.query[1].value).toBe(TOKEN);
    expect(raw?.bodies).toEqual({ call: '{"password":"hunter2"}', reply: '{"ok":true}' });
  });

  it('masks the secrets of the headers and the query, and gives no body', () => {
    const masked = logs.detail('a', 1, 'masked');
    expect(masked?.row.seq).toBe(1);
    expect(masked?.callHeaders[0].value).toMatch(/^Bearer \[redacted:[0-9a-f]{8}\]$/);
    expect(masked?.callHeaders[1].value).toMatch(/^sid=\[redacted:[0-9a-f]{8}\]; theme=\[redacted:[0-9a-f]{8}\]$/);
    expect(masked?.callHeaders[2]).toEqual({ key: 'Accept', value: 'application/json' });
    expect(masked?.replyHeaders[0].value).toMatch(/^sid=\[redacted:[0-9a-f]{8}\]; Path=\/; HttpOnly$/);
    expect(masked?.query).toEqual([
      { key: 'tag', value: 'home' },
      { key: 'access_token', value: expect.stringMatching(/^\[redacted:[0-9a-f]{8}\]$/) },
    ]);
    expect(masked?.bodies).toBeNull();
    expect(JSON.stringify(masked)).not.toContain('hunter2');
  });

  it('leaves what the place keeps untouched by a masked read', () => {
    expect(logs.detail('a', 1, 'raw')?.callHeaders[1].value).toBe('sid=abc123; theme=dark');
  });
});

describe('the body budget', () => {
  const body = (size: number): MockCallExchange => exchange({ bodies: { call: 'c'.repeat(size), reply: '' } });

  it('takes the oldest bodies first, across mocks, and keeps the rows', () => {
    const logs = createMockCallLogs(10, 100);
    logs.record('a', fact(), body(40));
    logs.record('b', fact(), body(40));
    logs.record('a', fact(), body(40));
    expect(logs.detail('a', 1, 'raw')?.bodies).toBeNull();
    expect(logs.detail('b', 1, 'raw')?.bodies).not.toBeNull();
    expect(logs.detail('a', 2, 'raw')?.bodies).not.toBeNull();
    expect(logs.rows('a')).toHaveLength(2);
  });

  it('never takes the body of the call being recorded', () => {
    const logs = createMockCallLogs(10, 100);
    logs.record('a', fact(), body(40));
    logs.record('a', fact(), body(500));
    expect(logs.detail('a', 1, 'raw')?.bodies).toBeNull();
    expect(logs.detail('a', 2, 'raw')?.bodies?.call).toHaveLength(500);
  });

  it('keeps a later call’s bodies after an older one left the ring or its mock started again', () => {
    const logs = createMockCallLogs(1, 100);
    logs.record('a', fact(), body(60));
    logs.record('a', fact(), body(60));
    logs.record('b', fact(), body(40));
    expect(logs.detail('a', 2, 'raw')?.bodies).not.toBeNull();
    logs.open('a', 1_700_000_000_500);
    logs.record('b', fact(), body(60));
    expect(logs.detail('b', 2, 'raw')?.bodies).not.toBeNull();
  });
});
