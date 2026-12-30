/**
 * `mock.yaml` (the mocks plan — the file format).
 *
 * One file a mock, its routes and answers inline. A body is written as
 * a block and read back to the letter. A route, an answer or a "when"
 * row of a kind this build does not know is read, and written back as
 * it was — whether the mock came from the file or reached the engine by
 * sync, where no captured field rows ride beside it.
 */

import { describe, expect, it } from 'vitest';
import { parseMock, readWrittenMock, serializeMock } from '../../src/codec/yaml';
import { unknownFieldsOf } from '../../src/codec/yaml/unknown-fields';
import { isFixedAnswer, isKnownRoute, isKnownWhenRow } from '../../src/mock';
import { freshDocument, makeParsed, mergePatch } from '../../src/schemas/document';
import { makeAnswer, makeListRoute, makeMock, makeRoute } from '../mock/fixtures';

const PATH = 'mocks/notes-mock0001';

const NOTE_BODY = '{\n  "id": "{{call.path.id}}",\n  "title": "Buy milk"\n}\n';

const WRITTEN = `schemaVersion: 5
uid: mock0001
name: Notes
key: notes
port: 8141
allowedOrigins:
  - https://app.openheaders.io
callerKey: "{{vault.mockKey}}"
routes:
  - uid: list0001
    kind: list
    path: /notes
    seedRows: "[{\\"id\\":\\"1\\",\\"title\\":\\"Buy milk\\"}]"
  - uid: route001
    kind: answers
    method: GET
    path: /notes/:id
    answers:
      - uid: answer02
        name: Archived
        when:
          - kind: equals
            uid: when0001
            of: query.archived
            value: "true"
        status: 404
        headers: []
        body: ""
        delayMs: 250
      - uid: answer01
        name: Otherwise
        when: []
        status: 200
        headers:
          - uid: header01
            key: Content-Type
            value: application/json
        body: |
          {
            "id": "{{call.path.id}}",
            "title": "Buy milk"
          }
`;

const written = () =>
  makeMock({
    allowedOrigins: ['https://app.openheaders.io'],
    callerKey: '{{vault.mockKey}}',
    routes: [
      makeListRoute(),
      makeRoute({
        answers: [
          makeAnswer({
            uid: 'answer02',
            name: 'Archived',
            when: [{ kind: 'equals', uid: 'when0001', of: 'query.archived', value: 'true' }],
            status: 404,
            headers: [],
            body: '',
            delayMs: 250,
          }),
          makeAnswer({ body: NOTE_BODY }),
        ],
      }),
    ],
  });

describe('serializeMock', () => {
  it('writes one file: the mock, its routes and answers in order, a body as a block', () => {
    expect(serializeMock(freshDocument(written()))).toBe(WRITTEN);
  });

  it('leaves the folder path out of the file', () => {
    expect(serializeMock(freshDocument(written()))).not.toContain(PATH);
  });
});

describe('parseMock', () => {
  it('reads the file back as the mock it was written from', () => {
    expect(parseMock(WRITTEN, { path: PATH }).value).toEqual(written());
  });

  it.each([
    ['a trailing blank line', '{"a":1}\n\n'],
    ['spaces at the end of a line', 'one  \ntwo'],
    ['spaces at the start', '  indented\nnot'],
    ['Windows line ends', 'one\r\ntwo\r\n'],
    ['a tab', 'one\ttwo'],
    ['text that reads as a number', '42'],
  ])('reads a body with %s back to the letter', (_label, body) => {
    const mock = makeMock({ routes: [makeRoute({ answers: [makeAnswer({ body })] })] });
    const { value } = parseMock(serializeMock(freshDocument(mock)), { path: PATH });
    expect(value).toEqual(mock);
  });

  it('does not read a route that carries no id', () => {
    expect(() => parseMock(WRITTEN.replace('  - uid: list0001\n    kind', '  - kind'), { path: PATH })).toThrow();
  });
});

const NEWER = `schemaVersion: 5
uid: mock0001
name: Notes
key: notes
port: 8141
allowedOrigins: []
routes:
  - uid: routegql
    kind: graphql
    operation: ListNotes
    answers:
      - uid: answergq
        data: "{}"
  - uid: route001
    kind: answers
    method: GET
    path: /notes/:id
    answers:
      - uid: answerjs
        kind: script
        name: Computed
        code: return call.path.id
      - uid: answer01
        name: Team plans
        when:
          - uid: when0002
            kind: in
            of: headers.x-plan
            values:
              - pro
              - team
          - kind: exists
            uid: when0001
            of: path.id
        status: 200
        headers: []
        body: "[]"
`;

describe('mock.yaml with rows this build does not know', () => {
  it('is read, the unknown rows kept as written', () => {
    const { value } = parseMock(NEWER, { path: PATH });
    const [graphql, notes] = value.routes;
    expect(value.routes.map(isKnownRoute)).toEqual([false, true]);
    expect(graphql).toEqual({
      uid: 'routegql',
      kind: 'graphql',
      operation: 'ListNotes',
      answers: [{ uid: 'answergq', data: '{}' }],
    });

    const answers = isKnownRoute(notes) && notes.kind === 'answers' ? notes.answers : [];
    expect(answers.map(isFixedAnswer)).toEqual([false, true]);
    expect(answers[0]).toEqual({ uid: 'answerjs', kind: 'script', name: 'Computed', code: 'return call.path.id' });

    const when = isFixedAnswer(answers[1]) ? answers[1].when : [];
    expect(when.map(isKnownWhenRow)).toEqual([false, true]);
    expect(when[0]).toEqual({ uid: 'when0002', kind: 'in', of: 'headers.x-plan', values: ['pro', 'team'] });
  });

  it('captures nothing beneath an unknown row — its value carries its keys', () => {
    expect(unknownFieldsOf(parseMock(NEWER, { path: PATH }))).toEqual([]);
  });

  it('is written back byte for byte', () => {
    const parsed = parseMock(NEWER, { path: PATH });
    expect(serializeMock(mergePatch(parsed, () => {}))).toBe(NEWER);
  });

  it('is written whole for a mock that reached the engine by sync', () => {
    const { value } = parseMock(NEWER, { path: PATH });
    const synced = makeParsed(structuredClone(value), []);
    expect(serializeMock(mergePatch(synced, () => {}))).toBe(NEWER);
  });
});

describe('readWrittenMock — a mock as a person writes it', () => {
  const asked: string[] = [];
  const uidAt = (place: string): string => {
    asked.push(place);
    return `given${String(asked.length).padStart(3, '0')}`;
  };
  const read = (text: string) => {
    asked.length = 0;
    return readWrittenMock(text, { path: PATH }, uidAt);
  };

  it('reads the file as it is written, giving no id', () => {
    expect(read(WRITTEN)).toEqual({ reads: true, mock: written() });
    expect(asked).toEqual([]);
  });

  it('gives an id to a route, an answer, a "when" row and a header row written without one, by its place', () => {
    const text = WRITTEN.replace('  - uid: list0001\n    kind', '  - kind')
      .replace('      - uid: answer02\n        name', '      - name')
      .replace('            uid: when0001\n', '')
      .replace('          - uid: header01\n            key', '          - key');
    const result = read(text);
    expect(asked).toEqual([
      'routes.0',
      'routes.1.answers.0',
      'routes.1.answers.0.when.0',
      'routes.1.answers.1.headers.0',
    ]);
    const mock = result.reads ? result.mock : null;
    expect(mock?.routes[0].uid).toBe('given001');
    const notes = mock?.routes[1];
    const answers = notes !== undefined && isKnownRoute(notes) && notes.kind === 'answers' ? notes.answers : [];
    expect(answers.map((answer) => answer.uid)).toEqual(['given002', 'answer01']);
    expect(isFixedAnswer(answers[0]) ? answers[0].when[0].uid : null).toBe('given003');
    expect(isFixedAnswer(answers[1]) ? answers[1].headers[0].uid : null).toBe('given004');
  });

  it('gives a pasted copy of a route an id of its own, and leaves the first its own', () => {
    const list = '  - uid: list0001\n    kind: list\n    path: /notes\n    seedRows: "[]"\n';
    const text = `schemaVersion: 5\nuid: mock0001\nname: Notes\nkey: notes\nport: 8141\nallowedOrigins: []\nroutes:\n${list}${list}`;
    const result = read(text);
    expect(asked).toEqual(['routes.1']);
    expect(result.reads ? result.mock.routes.map((route) => route.uid) : null).toEqual(['list0001', 'given001']);
  });

  it('says the line a text stops reading as YAML at', () => {
    const result = read(WRITTEN.replace('port: 8141', 'port: [8141'));
    expect(result).toMatchObject({ reads: false, line: expect.any(Number) });
    expect(result.reads ? '' : result.message).not.toContain('\n');
    expect(result.reads ? '' : result.message).not.toMatch(/at line \d+/);
  });

  it('says where a text that is YAML is no mock: the value by its place, and its line', () => {
    const result = read(WRITTEN.replace('        status: 404', '        status: gone'));
    expect(result).toEqual({
      reads: false,
      line: 26,
      message: expect.stringMatching(/^routes\.1\.answers\.0\.status: /),
    });
  });

  it('says the line of the part a missing value belongs to', () => {
    const result = read(WRITTEN.replace('    path: /notes/:id\n', ''));
    expect(result).toMatchObject({ reads: false, line: 14, message: expect.stringMatching(/^routes\.1\.path: /) });
  });

  it('does not read a text that is no map', () => {
    expect(read('notes')).toMatchObject({ reads: false, line: 1 });
    expect(read('')).toMatchObject({ reads: false, line: null });
  });
});
