/**
 * The references a mock hands over: read from the texts the place
 * resolves a call, each once by its own text, the place's own names
 * left out.
 */

import { describe, expect, it } from 'vitest';
import { mockReferences, mockTemplateTexts, resolveForCall } from '../../src/mock';
import { makeAnswer, makeCall, makeListRoute, makeMock, makeRoute } from './fixtures';

function rawsOf(...answers: Parameters<typeof makeAnswer>[0][]): string[] {
  const mock = makeMock({ routes: [makeRoute({ answers: answers.map(makeAnswer) })] });
  return mockReferences(mock).map((reference) => reference.raw);
}

describe('mockTemplateTexts', () => {
  it("reads an answer's header names and values, its body and an equals row's value", () => {
    const mock = makeMock({
      routes: [
        makeRoute({
          answers: [
            makeAnswer({
              when: [
                { kind: 'equals', uid: 'when0001', of: 'headers.x-plan', value: '{{plan}}' },
                { kind: 'exists', uid: 'when0002', of: 'query.tag' },
                { kind: 'matches', uid: 'when0003', of: 'path', pattern: '{{pattern}}' },
              ],
              headers: [{ uid: 'header01', key: 'X-{{headerName}}', value: '{{env.host}}' }],
              body: '{"by":"{{vault.author}}"}',
            }),
          ],
        }),
      ],
    });

    expect(mockTemplateTexts(mock)).toEqual([
      '{{plan}}',
      'X-{{headerName}}',
      '{{env.host}}',
      '{"by":"{{vault.author}}"}',
    ]);
  });

  it('leaves out a header row turned off', () => {
    const mock = makeMock({
      routes: [
        makeRoute({
          answers: [
            makeAnswer({
              headers: [{ uid: 'header01', key: 'X-Off', value: '{{vault.unused}}', enabled: false }],
              body: '',
            }),
          ],
        }),
      ],
    });

    expect(mockTemplateTexts(mock)).toEqual(['']);
  });

  it("reads no route's path, no seed rows, and nothing of a kind this build does not know", () => {
    const mock = makeMock({
      routes: [
        makeListRoute({ path: '/{{listPath}}', seedRows: '[{"id":"1","title":"{{seedTitle}}"}]' }),
        makeRoute({ path: '/{{routePath}}', answers: [{ uid: 'answer0s', kind: 'script' }] }),
        { uid: 'route0gq', kind: 'graphql' },
      ],
    });

    expect(mockTemplateTexts(mock)).toEqual([]);
    expect(mockReferences(mock)).toEqual([]);
  });

  it('reads the reference of the key a mock asks of its callers, first: its value travels with the rest', () => {
    const answer = makeAnswer({ headers: [], body: '{{env.host}} {{vault.mockKey}}' });
    const mock = makeMock({ callerKey: '{{vault.mockKey}}', routes: [makeRoute({ answers: [answer] })] });

    expect(mockTemplateTexts(mock)).toEqual(['{{vault.mockKey}}', '{{env.host}} {{vault.mockKey}}']);
    expect(mockReferences(mock).map((reference) => reference.raw)).toEqual(['vault.mockKey', 'env.host']);
  });
});

describe('mockReferences', () => {
  it('lists a flat name and a scoped one by the text between the braces', () => {
    const mock = makeMock({ routes: [makeRoute({ answers: [makeAnswer({ body: '{{host}} {{ env.host }}' })] })] });

    expect(mockReferences(mock)).toEqual([
      { namespace: null, name: 'host', raw: 'host' },
      { namespace: 'env', name: 'host', raw: 'env.host' },
    ]);
  });

  it('lists a name once, in the order the mock writes it, across answers and routes', () => {
    const mock = makeMock({
      routes: [
        makeRoute({ answers: [makeAnswer({ body: '{{b}} {{a}}' }), makeAnswer({ uid: 'answer02', body: '{{a}}' })] }),
        makeRoute({ uid: 'route002', answers: [makeAnswer({ body: '{{c}} {{b}}' })] }),
      ],
    });

    expect(mockReferences(mock).map((reference) => reference.raw)).toEqual(['b', 'a', 'c']);
  });

  it("leaves out the call's own values and the generated ones", () => {
    expect(rawsOf({ body: '{{call.path.id}} {{dynamic.uuid}} {{vault.key}} {{call.nothing}}' })).toEqual(['vault.key']);
  });

  it('leaves out a reference that does not parse', () => {
    expect(rawsOf({ body: '{{nope.x}} {{}} {{env.}} {{ }} {{workspace.region}}' })).toEqual(['workspace.region']);
  });

  it('lists every name the one resolve pass looks up in the handed values', () => {
    const body = '{{host}}/{{env.host}}/{{vault.key}}/{{live.token}}/{{file.logo}}/{{call.method}}/{{dynamic.uuid}}';
    const raws = rawsOf({ body });
    const values = new Map(raws.map((raw) => [raw, `<${raw}>`]));

    const resolved = resolveForCall(body, makeCall({ method: 'GET' }), values, {
      now: () => 0,
      random: () => 0,
      uuid: () => 'uuid-1',
    });

    expect(resolved).toBe('<host>/<env.host>/<vault.key>/<live.token>/<file.logo>/GET/uuid-1');
  });
});
