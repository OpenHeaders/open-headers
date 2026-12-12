/**
 * The words a part of an OpenAPI text says by reading true, and how a
 * page writes one and takes it out.
 *
 * Pins the contract: that a call must carry a parameter or a header is
 * such a word wherever the document writes one — in an operation's
 * list, a path's, a response's headers, a reusable part — and no other
 * keyword or place is. Asked for, it is written as the entry's last
 * line, or over a line that says false; asked for no longer, its line
 * goes and the text reads as it did. No plan for a word to take out
 * that is not there, for a keyword that is none, and for a text
 * written in JSON.
 */

import { openApiFlagAt, openApiFlagSnippet } from '@openheaders/ui/workbench/components/specs/openapi-flags';
import { planSpecEntry, type SpecPartEntry } from '@openheaders/ui/workbench/components/specs/spec-part-edits';
import { describe, expect, it } from 'vitest';
import { NOTES_HTTP } from '../../__fixtures__/openapi-notes';

const TAG = ['paths', '/notes', 'get', 'parameters', '1'];
const LINK = ['paths', '/notes', 'get', 'responses', '200', 'headers', 'Link'];
const TAG_LINES =
  '          description: Only the notes carrying this tag\n          schema:\n            type: string\n';
const REQUIRED = NOTES_HTTP.replace(TAG_LINES, `${TAG_LINES}          required: true\n`);

const plan = (text: string, entry: SpecPartEntry) => planSpecEntry(text, 'openapi-3.1', 'yaml', entry);

function written(text: string, entry: SpecPartEntry): string | null {
  const made = plan(text, entry);
  if (made === null) return null;
  const end = made.kind === 'add' ? made.plan.offset : made.plan.end;
  return text.slice(0, made.plan.offset) + made.plan.text + text.slice(end);
}

describe('a word an OpenAPI text says by reading true', () => {
  it('is that a call must carry a parameter or a header, wherever the document writes one, and no other keyword or place', () => {
    expect(openApiFlagAt([...TAG, 'required'])).toBe(true);
    expect(openApiFlagAt(['paths', '/notes/{noteId}', 'parameters', '0', 'required'])).toBe(true);
    expect(openApiFlagAt(['components', 'parameters', 'limit', 'required'])).toBe(true);
    expect(openApiFlagAt([...LINK, 'required'])).toBe(true);
    expect(openApiFlagAt(['components', 'headers', 'RateLimitRemaining', 'required'])).toBe(true);
    expect(openApiFlagAt([...TAG, 'deprecated'])).toBe(false);
    expect(openApiFlagAt(['paths', '/notes', 'post', 'requestBody', 'required'])).toBe(false);
    expect(openApiFlagAt(['components', 'schemas', 'Note', 'required'])).toBe(false);
    expect(openApiFlagAt(TAG)).toBe(false);
    expect(openApiFlagAt([])).toBe(false);
    expect(openApiFlagSnippet('required')).toEqual({ lines: ['required: true'], token: 'true' });
  });

  it('is written as the last line of a parameter in a list, and of a header', () => {
    expect(REQUIRED).not.toBe(NOTES_HTTP);
    expect(written(NOTES_HTTP, { path: [...TAG, 'required'], held: true })).toBe(REQUIRED);
    const LINK_LINES =
      "              description: The next page's address\n              schema:\n                type: string\n";
    expect(written(NOTES_HTTP, { path: [...LINK, 'required'], held: true })).toBe(
      NOTES_HTTP.replace(LINK_LINES, `${LINK_LINES}              required: true\n`),
    );
  });

  it('is written over a line that says false', () => {
    const refused = REQUIRED.replace('          required: true\n', '          required: false\n');
    expect(written(refused, { path: [...TAG, 'required'], held: true })).toBe(REQUIRED);
  });

  it('goes with its line, the caret left on the list the parameter is in', () => {
    const taken = plan(REQUIRED, { path: [...TAG, 'required'], held: false });
    expect(written(REQUIRED, { path: [...TAG, 'required'], held: false })).toBe(NOTES_HTTP);
    if (taken?.kind !== 'over') throw new Error('a word taken out is its lines written over');
    expect(REQUIRED.slice(taken.caret).startsWith('parameters:')).toBe(true);
    expect(taken.caret).toBeLessThan(taken.plan.offset);
  });

  it('has no plan for a word that is not there, a keyword that is none, and a text written in JSON', () => {
    expect(plan(NOTES_HTTP, { path: [...TAG, 'required'], held: false })).toBeNull();
    expect(plan(NOTES_HTTP, { path: [...TAG, 'deprecated'], held: true })).toBeNull();
    expect(planSpecEntry(REQUIRED, 'openapi-3.1', 'json', { path: [...TAG, 'required'], held: false })).toBeNull();
  });
});
