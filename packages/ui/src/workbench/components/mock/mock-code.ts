/**
 * mock-code — a mock's draft as the mock's file, and that file's text
 * read back as a draft.
 *
 * The text is the file git shows, so a body reads as the block it is.
 * It is written from the draft in the file's own order: a comment or a
 * layout of the person's does not outlast the draft being written
 * again. A row written with no id, or pasted as a copy, is given one.
 * The mock's id and name are the mock's, not the draft's: a text that
 * says another is not read as this mock.
 *
 * A route is found in the text by its id, so the text can be marked
 * and brought into view where the tab shows that route.
 */

import { readWrittenMock, serializeMock } from '@openheaders/core/codec/yaml';
import { freshDocument } from '@openheaders/core/schemas';
import type { Mock } from '@openheaders/core/types';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import { draftFromMock, type MockDraft, mockWithDraft } from './mock-draft';

/** The mock's file as a draft's save would leave it. */
export function mockCodeOf(mock: Mock, draft: MockDraft): string {
  return serializeMock(freshDocument(mockWithDraft(mock, draft)));
}

/** What keeps a text from being the mock's draft. */
export type MockCodeProblem = { kind: 'unread'; line: number | null; message: string } | { kind: 'identity' };

export type MockCodeReading = { draft: MockDraft } | { problem: MockCodeProblem };

/** A text read as `mock`'s draft; `uidAt` gives the id of a row written without one, by its place. */
export function readMockCode(text: string, mock: Mock, uidAt: (place: string) => string): MockCodeReading {
  const written = readWrittenMock(text, { path: mock.path }, uidAt);
  if (!written.reads) return { problem: { kind: 'unread', line: written.line, message: written.message } };
  const { schemaVersion, uid, name } = written.mock;
  if (schemaVersion !== mock.schemaVersion || uid !== mock.uid || name !== mock.name) {
    return { problem: { kind: 'identity' } };
  }
  return { draft: draftFromMock(written.mock) };
}

export function mockCodeProblemSentence(problem: MockCodeProblem, t: Translate): string {
  if (problem.kind === 'identity') return t('workbench.editors.mock.code.identity');
  return problem.line === null
    ? t('workbench.editors.mock.code.unread', { reason: problem.message })
    : t('workbench.editors.mock.code.unreadAt', { line: problem.line, reason: problem.message });
}

const leadOf = (line: string): number => line.length - line.trimStart().length;

/**
 * The lines a route stands on in a mock's text, counted from 1: from
 * the line its list item opens at to its last line that says something.
 * `null` for a route the text does not say the id of.
 */
export function routeLinesIn(text: string, routeUid: string): { first: number; last: number } | null {
  const lines = text.split('\n');
  const said = new RegExp(`^\\s*(- )?uid: ["']?${routeUid}["']?\\s*$`);
  const at = lines.findIndex((line) => said.test(line));
  if (at === -1) return null;
  // The item opens at the line's own dash, or at the nearest one above that its keys hang under.
  let first = at;
  if (!lines[at].trimStart().startsWith('- ')) {
    const keyLead = leadOf(lines[at]);
    while (first >= 0 && !(lines[first].trimStart().startsWith('- ') && leadOf(lines[first]) + 2 === keyLead)) first--;
    if (first === -1) return null;
  }
  const dashLead = leadOf(lines[first]);
  let last = first;
  for (let i = first + 1; i < lines.length; i++) {
    if (lines[i].trim() === '') continue;
    if (leadOf(lines[i]) <= dashLead) break;
    last = i;
  }
  return { first: first + 1, last: last + 1 };
}
