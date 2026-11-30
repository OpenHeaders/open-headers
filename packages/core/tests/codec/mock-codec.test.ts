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
import { parseMock, serializeMock } from '../../src/codec/yaml';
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
