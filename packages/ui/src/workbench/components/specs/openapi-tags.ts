/**
 * OpenAPI's tags — what a tag is by its name, and where a part names
 * its tags. A part names its tags by their names, never by a reference:
 * a name is one of the document's tags where the document lists a tag
 * by it, and a tag all the same where it lists none — said by the parts
 * that name it and nowhere else.
 *
 * An operation names its tags in a list of words under `tags`, wherever
 * the operation is written (`openapi-places`): under a path, a webhook,
 * a reusable path item, and under an address a callback calls. The same
 * keyword at the document's root lists the tags themselves, each a part
 * of its own, and is no such list; nor is the keyword under anything
 * else — a schema's property of that name least of all.
 */

import { openApiHeldAt } from './openapi-places';
import type { OpenApiReading } from './openapi-reading';
import { own, text } from './spec-doc-values';
import type { SpecMemberPart } from './spec-value-shapes';

const TAGS = 'tags';

/** A tag the document lists: its own part, and what the document says of it. */
export interface OpenApiTagListed {
  outlineKey: string;
  description?: string;
}

/** The tag the document lists by a name; undefined for a name it lists none by. */
export function openApiTagListed(reading: OpenApiReading, name: string): OpenApiTagListed | undefined {
  const tag = reading.tags.find((held) => held.name === name);
  if (tag === undefined) return undefined;
  const description = text(own(reading.read(tag).value, 'description'));
  return { outlineKey: tag.outlineKey, ...(description !== undefined ? { description } : {}) };
}

/** Whether a place is the list by which an operation names its tags. */
export function openApiTagsAt(at: readonly string[]): boolean {
  return at[at.length - 1] === TAGS && openApiHeldAt(at.slice(0, -1)) === 'operation';
}

/** The tags of the document that words name, each by the word it is named by; a word the document lists no tag by names none. */
export function openApiTagParts(
  reading: OpenApiReading,
  words: readonly string[],
): ReadonlyMap<string, SpecMemberPart> {
  const parts = new Map<string, SpecMemberPart>();
  for (const word of words) {
    const listed = openApiTagListed(reading, word);
    if (listed === undefined) continue;
    const { outlineKey, description } = listed;
    parts.set(word, { outlineKey, ...(description !== undefined ? { detail: description } : {}) });
  }
  return parts;
}
