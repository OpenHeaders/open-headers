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
 * as it was read.
 */

import {
  heldBy,
  placeUnder,
  type SpecFollowed,
  writesItself,
} from '@openheaders/ui/workbench/components/specs/spec-reading';
import { describe, expect, it } from 'vitest';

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
