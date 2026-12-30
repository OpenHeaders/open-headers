/**
 * A mock's text and the lines a route stands on in it: what the Code
 * face marks and brings into view for the route the tab shows — in the
 * file as the app writes it, and in a text a person laid out their own
 * way.
 */

import type { Mock } from '@openheaders/core/types';
import { mockCodeOf, routeLinesIn } from '@openheaders/ui/workbench/components/mock/mock-code';
import { draftFromMock } from '@openheaders/ui/workbench/components/mock/mock-draft';
import { describe, expect, it } from 'vitest';

const MOCK: Mock = {
  schemaVersion: 5,
  uid: 'mock0001',
  path: 'mocks/notes-mock0001',
  name: 'Notes',
  key: 'notes',
  port: 8141,
  allowedOrigins: [],
  routes: [
    {
      uid: 'route001',
      kind: 'answers',
      method: 'GET',
      path: '/notes/:id',
      answers: [
        {
          uid: 'answer01',
          name: 'Found',
          when: [{ kind: 'exists', uid: 'when0001', of: 'path.id' }],
          status: 200,
          headers: [{ uid: 'header01', key: 'Content-Type', value: 'application/json' }],
          body: '{\n  "id": "1",\n\n  "title": "Buy milk"\n}\n',
        },
      ],
    },
    { uid: 'list0001', kind: 'list', path: '/notes', seedRows: '[]' },
  ],
};

const lineAt = (text: string, line: number): string => text.split('\n')[line - 1];

describe('routeLinesIn — the lines a route stands on in a mock’s text', () => {
  const text = mockCodeOf(MOCK, draftFromMock(MOCK));

  it('takes a route from the line its item opens at to its last line, a body’s blank line included', () => {
    const lines = routeLinesIn(text, 'route001');
    expect(lines).not.toBeNull();
    expect(lineAt(text, lines?.first ?? 0)).toBe('  - uid: route001');
    expect(lineAt(text, lines?.last ?? 0).trim()).toBe('}');
    expect(lineAt(text, (lines?.last ?? 0) + 1)).toBe('  - uid: list0001');
  });

  it('takes the last route to the text’s last line that says something', () => {
    const lines = routeLinesIn(text, 'list0001');
    expect(lineAt(text, lines?.first ?? 0)).toBe('  - uid: list0001');
    expect(lineAt(text, lines?.last ?? 0)).toBe('    seedRows: "[]"');
  });

  it('is not led astray by an answer’s id, a row’s or a header’s', () => {
    expect(routeLinesIn(text, 'route001')?.first).toBeLessThan(routeLinesIn(text, 'list0001')?.first ?? 0);
    const answer = routeLinesIn(text, 'answer01');
    expect(lineAt(text, answer?.first ?? 0)).toBe('      - uid: answer01');
  });

  it('finds a route whose id a person wrote under another key of its item', () => {
    const written =
      'routes:\n  - kind: list\n    uid: list0001\n    path: /notes\n    seedRows: "[]"\n  - uid: route002\n    kind: stream\n';
    expect(routeLinesIn(written, 'list0001')).toEqual({ first: 2, last: 5 });
    expect(routeLinesIn(written, 'route002')).toEqual({ first: 6, last: 7 });
  });

  it('says nothing of a route the text does not say the id of', () => {
    expect(routeLinesIn(text, 'route999')).toBeNull();
    expect(routeLinesIn('routes:\n  - { kind: list, path: /tags, seedRows: "[]" }\n', 'given001')).toBeNull();
  });
});
