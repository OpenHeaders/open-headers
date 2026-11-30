/**
 * The mock's stored shape: what the boundary takes, what it refuses,
 * and that a row of a kind this build does not know is kept whole.
 */

import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import {
  MAX_MOCK_DELAY_MS,
  MockCallerKeySchema,
  MockKeySchema,
  MockOriginSchema,
  MockPortSchema,
  MockSchema,
} from '../../src/schemas/mock';
import { makeAnswer, makeListRoute, makeMock, makeRoute } from '../mock/fixtures';

const takes = (schema: v.GenericSchema, value: unknown): boolean => v.safeParse(schema, value).success;

describe('MockSchema', () => {
  it('takes the notes mock: a list route and a route with answers', () => {
    const mock = makeMock({
      allowedOrigins: ['https://app.openheaders.io'],
      callerKey: '{{vault.notesMockKey}}',
      routes: [
        makeListRoute(),
        makeRoute({
          answers: [
            makeAnswer({
              uid: 'answer02',
              name: 'Archived',
              when: [
                { kind: 'equals', uid: 'when0001', of: 'query.archived', value: 'true' },
                { kind: 'exists', uid: 'when0002', of: 'headers.x-plan' },
                { kind: 'matches', uid: 'when0003', of: 'path.id', pattern: '^\\d+$' },
              ],
              status: 404,
              body: '{"id":"{{call.path.id}}"}',
              delayMs: 250,
            }),
            makeAnswer(),
          ],
        }),
      ],
    });
    expect(v.parse(MockSchema, mock)).toEqual(mock);
  });

  it('refuses a mock with no title, a status outside 200–599 and a delay past the cap', () => {
    expect(takes(MockSchema, makeMock({ name: '' }))).toBe(false);
    for (const status of [99, 199, 600, 200.5]) {
      expect(takes(MockSchema, makeMock({ routes: [makeRoute({ answers: [makeAnswer({ status })] })] }))).toBe(false);
    }
    const withDelay = (delayMs: number) => makeMock({ routes: [makeRoute({ answers: [makeAnswer({ delayMs })] })] });
    expect(takes(MockSchema, withDelay(MAX_MOCK_DELAY_MS))).toBe(true);
    expect(takes(MockSchema, withDelay(MAX_MOCK_DELAY_MS + 1))).toBe(false);
    expect(takes(MockSchema, withDelay(-1))).toBe(false);
  });

  it('gives a list route no method and an answers route one a request can send', () => {
    expect(takes(MockSchema, makeMock({ routes: [makeListRoute()] }))).toBe(true);
    expect(takes(MockSchema, makeMock({ routes: [makeRoute({ method: 'OPTIONS' })] }))).toBe(true);
    expect(takes(MockSchema, makeMock({ routes: [makeRoute({ method: 'get' })] }))).toBe(false);
    expect(takes(MockSchema, makeMock({ routes: [makeRoute({ method: 'CONNECT' })] }))).toBe(false);
  });

  it('keeps a route, an answer and a when row of an unknown kind whole', () => {
    const stored = {
      ...makeMock(),
      routes: [
        { uid: 'route0gq', kind: 'graphql', operation: 'ListNotes', answers: [{ uid: 'answergq', data: '{}' }] },
        {
          ...makeRoute(),
          answers: [
            { uid: 'answerjs', kind: 'script', name: 'Scripted', source: 'return { status: 200 }' },
            { ...makeAnswer(), when: [{ uid: 'when0new', kind: 'contains', of: 'body', text: 'milk' }] },
          ],
        },
      ],
    };
    expect(v.parse(MockSchema, stored)).toEqual(stored);
  });

  it('refuses a row with no uid or no kind where one is needed', () => {
    const route = (value: unknown) => ({ ...makeMock(), routes: [value] });
    expect(takes(MockSchema, route({ uid: 'route001', path: '/notes' }))).toBe(false);
    expect(takes(MockSchema, route({ kind: 'graphql' }))).toBe(false);
    const when = (value: unknown) => route({ ...makeRoute(), answers: [{ ...makeAnswer(), when: [value] }] });
    expect(takes(MockSchema, when({ uid: 'when0001', of: 'body' }))).toBe(false);
    expect(takes(MockSchema, when({ kind: 'equals', uid: 'when0001', of: 'body' }))).toBe(false);
  });
});

describe('MockKeySchema', () => {
  it('takes letters, digits, hyphen and underscore, starting with a letter or a digit', () => {
    for (const key of ['notes', 'Notes', 'notes-v2', 'notes_v2', '2fa', 'a', 'n'.repeat(63)]) {
      expect(takes(MockKeySchema, key)).toBe(true);
    }
  });

  it('refuses an empty key, a longer one, another character and a leading hyphen or underscore', () => {
    for (const key of [
      '',
      'n'.repeat(64),
      'notes api',
      'notes.api',
      'notes/api',
      'nötes',
      '-notes',
      '_notes',
      '{{x}}',
    ]) {
      expect(takes(MockKeySchema, key)).toBe(false);
    }
  });

  it('reserves no word', () => {
    for (const key of ['mock', 'call', 'env', 'vault', 'localhost', 'www', 'api']) {
      expect(takes(MockKeySchema, key)).toBe(true);
    }
  });
});

describe('MockPortSchema', () => {
  it('takes a whole port a user-space listener can bind', () => {
    for (const port of [1024, 8141, 65535]) expect(takes(MockPortSchema, port)).toBe(true);
    for (const port of [0, 80, 1023, 65536, 8141.5]) expect(takes(MockPortSchema, port)).toBe(false);
  });
});

describe('MockOriginSchema', () => {
  it('takes an origin as a browser sends it', () => {
    for (const origin of [
      'https://app.openheaders.io',
      'http://localhost:5173',
      'http://127.0.0.1:3000',
      'chrome-extension://abcdefghijklmnopabcdefghijklmnop',
    ]) {
      expect(takes(MockOriginSchema, origin)).toBe(true);
    }
  });

  it('refuses a path, a trailing slash, upper case, a bare host and a wildcard word', () => {
    for (const origin of [
      'https://app.openheaders.io/',
      'https://app.openheaders.io/notes',
      'https://App.OpenHeaders.io',
      'HTTPS://app.openheaders.io',
      'app.openheaders.io',
      'https://app.openheaders.io?x=1',
      '*',
      '',
    ]) {
      expect(takes(MockOriginSchema, origin)).toBe(false);
    }
  });
});

describe('MockCallerKeySchema', () => {
  it('takes one reference to a vault secret and never a value', () => {
    expect(takes(MockCallerKeySchema, '{{vault.notesMockKey}}')).toBe(true);
    expect(takes(MockCallerKeySchema, '{{ vault.notesMockKey }}')).toBe(true);
    for (const text of [
      's3cret',
      '',
      '{{env.KEY}}',
      '{{notesMockKey}}',
      'Bearer {{vault.k}}',
      '{{vault.a}}{{vault.b}}',
    ]) {
      expect(takes(MockCallerKeySchema, text)).toBe(false);
    }
  });
});
