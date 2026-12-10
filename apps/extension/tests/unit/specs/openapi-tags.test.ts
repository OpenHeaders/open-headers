/**
 * The tags of an OpenAPI text — what a tag is by its name.
 *
 * Pins the contract: a name the document lists a tag by is that tag,
 * with its own row and the description the document gives it; a name it
 * lists none by is none of the document's, however alike the names
 * read.
 */

import type { OpenApiReading } from '@openheaders/ui/workbench/components/specs/openapi-reading';
import { openApiTagListed } from '@openheaders/ui/workbench/components/specs/openapi-tags';
import { readSpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { describe, expect, it } from 'vitest';
import { NOTES_HTTP } from '../../__fixtures__/openapi-notes';

function readingOf(text: string): OpenApiReading {
  const groups = buildSpecOutlineGroups(text, 'openapi-3.1');
  if (groups === null) throw new Error('the text has no outline');
  const { document } = readSpecCardSource(text, 'openapi-3.1', groups);
  if (document?.format !== 'openapi') throw new Error('the text has no reader');
  return document.reading;
}

describe('a tag of an OpenAPI text, by its name', () => {
  it('is the tag the document lists by that name, with its row and its description', () => {
    const reading = readingOf(NOTES_HTTP);
    expect(openApiTagListed(reading, 'notes')).toEqual({
      outlineKey: 'tag:notes',
      description: 'Notes and their content',
    });
    expect(openApiTagListed(reading, 'account')).toEqual({
      outlineKey: 'tag:account',
      description: 'The signed-in person',
    });
  });

  it('says no description where the document gives the tag none', () => {
    const bare = NOTES_HTTP.replace('    description: The signed-in person\n', '');
    expect(bare).not.toBe(NOTES_HTTP);
    expect(openApiTagListed(readingOf(bare), 'account')).toEqual({ outlineKey: 'tag:account' });
  });

  it('is none for a name the document lists no tag by', () => {
    const reading = readingOf(NOTES_HTTP);
    expect(openApiTagListed(reading, 'Notes')).toBeUndefined();
    expect(openApiTagListed(reading, 'drafts')).toBeUndefined();
    expect(openApiTagListed(reading, '')).toBeUndefined();
  });
});
