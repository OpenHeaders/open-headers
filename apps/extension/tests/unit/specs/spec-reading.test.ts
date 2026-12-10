/**
 * What a value read off a spec's document says of who writes it — the
 * word every format's cards go by before they say a place a page writes
 * at.
 *
 * Pins the contract: a value the reader followed no reference to is its
 * reader's own, and says where an entry under it is written; one read
 * through a reference is another part's to change; so is whatever is
 * read under such a value, however deep it stands, though no reference
 * was followed to it; and a value read under one that writes itself is
 * as it was read. A value read through a reference says where the first
 * reference followed is written, however many it took to reach the
 * value, and one to another file says it too; that place is its
 * holder's, so it is said only where the holder writes itself.
 */

import { readSpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import { valueAt } from '@openheaders/ui/workbench/components/specs/spec-doc-values';
import {
  heldBy,
  namedAt,
  placeUnder,
  type SpecFollowed,
  writesItself,
} from '@openheaders/ui/workbench/components/specs/spec-reading';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { describe, expect, it } from 'vitest';
import { NOTES_HTTP } from '../../__fixtures__/openapi-notes';

const OPERATION: SpecFollowed = { value: {}, path: ['paths', '/notes', 'get'] };
const NAMED: SpecFollowed = {
  value: {},
  path: ['components', 'responses', 'Unauthorized'],
  ref: '#/components/responses/Unauthorized',
};

describe('who writes a value read off a document', () => {
  it('is the part that reads it where no reference was followed, and another part behind one', () => {
    expect(writesItself(OPERATION)).toBe(true);
    expect(writesItself(NAMED)).toBe(false);
  });

  it('is another part for whatever is read under a value behind a reference, however deep', () => {
    const media = heldBy(NAMED, { value: {}, path: [...NAMED.path, 'content', 'application/json'] });
    expect(media.ref).toBeUndefined();
    expect(writesItself(media)).toBe(false);
    const example = heldBy(media, { value: {}, path: [...media.path, 'examples', 'first'] });
    expect(writesItself(example)).toBe(false);
  });

  it('leaves a value read under one that writes itself as it was read', () => {
    const response: SpecFollowed = { value: {}, path: [...OPERATION.path, 'responses', '200'] };
    expect(heldBy(OPERATION, response)).toBe(response);
    expect(heldBy(OPERATION, NAMED)).toBe(NAMED);
  });
});

describe('where a value read off a document writes an entry', () => {
  it('is its own place, or one under names of its own', () => {
    expect(placeUnder(OPERATION)).toEqual(['paths', '/notes', 'get']);
    expect(placeUnder(OPERATION, 'requestBody', 'content')).toEqual([
      'paths',
      '/notes',
      'get',
      'requestBody',
      'content',
    ]);
  });

  it('is nowhere for a value that is another part’s to change', () => {
    expect(placeUnder(NAMED, 'description')).toBeUndefined();
    expect(
      placeUnder(heldBy(NAMED, { value: {}, path: [...NAMED.path, 'headers', 'Link'] }), 'schema'),
    ).toBeUndefined();
  });
});

describe('where the reference a value was read through is written', () => {
  function followedAt(text: string, ...at: string[]): SpecFollowed {
    const groups = buildSpecOutlineGroups(text, 'openapi-3.1');
    const reading = groups === null ? undefined : readSpecCardSource(text, 'openapi-3.1', groups).document?.reading;
    if (reading === undefined) throw new Error('the fixture does not parse');
    return reading.follow(valueAt(reading.root, at), at);
  }
  const UNAUTHORIZED = ['paths', '/notes', 'get', 'responses', '401'];

  it('is said by what the reader followed one to, beside where the value itself is written', () => {
    expect(followedAt(NOTES_HTTP, ...UNAUTHORIZED)).toMatchObject({
      path: ['components', 'responses', 'Unauthorized'],
      ref: '#/components/responses/Unauthorized',
      refAt: [...UNAUTHORIZED, '$ref'],
    });
    expect(followedAt(NOTES_HTTP, 'paths', '/notes', 'get', 'responses', '200').refAt).toBeUndefined();
  });

  it('is the first one’s place where it took several, and is said of one to another file too', () => {
    const chained = NOTES_HTTP.replace(
      '    Unused:\n      type: object\n',
      "    Unused:\n      $ref: '#/components/schemas/Other'\n    Other:\n      $ref: '#/components/schemas/Note'\n",
    );
    expect(followedAt(chained, 'components', 'schemas', 'Unused')).toMatchObject({
      path: ['components', 'schemas', 'Note'],
      ref: '#/components/schemas/Other',
      refAt: ['components', 'schemas', 'Unused', '$ref'],
    });
    const elsewhere = ['paths', '/notes', 'get', 'responses', 'default'];
    expect(followedAt(NOTES_HTTP, ...elsewhere)).toMatchObject({
      value: undefined,
      ref: './errors.yaml#/Problem',
      refAt: [...elsewhere, '$ref'],
    });
  });

  it('is its holder’s to write: said under a holder that writes itself, and nowhere under one that does not', () => {
    const response = followedAt(NOTES_HTTP, ...UNAUTHORIZED);
    expect(namedAt(response)).toEqual([...UNAUTHORIZED, '$ref']);
    expect(namedAt(heldBy(OPERATION, response))).toEqual([...UNAUTHORIZED, '$ref']);
    expect(namedAt(heldBy(NAMED, response))).toBeUndefined();
    expect(namedAt(OPERATION)).toBeUndefined();
  });
});
