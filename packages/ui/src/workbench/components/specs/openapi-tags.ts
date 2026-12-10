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
 *
 * Any word is a tag, so the tags are an open set, and the ones known
 * are what a person is likeliest to mean by a new one: the names the
 * document lists a tag by, and the words its operations name tags by.
 * A text is read for them once. They stand in one order, a word before
 * every longer one that starts with it, as the members of the format's
 * other open sets do (`openapi-open-sets`).
 */

import { openApiHeldAt } from './openapi-places';
import type { OpenApiReading } from './openapi-reading';
import { eachRecord, type Json, list, own, text } from './spec-doc-values';
import type { SpecMemberPart } from './spec-value-shapes';

const TAGS = 'tags';

const knownBy = new WeakMap<OpenApiReading, readonly string[]>();

/** Every tag a text says: the names its document lists a tag by, and the words its operations name. */
function readKnown(root: Json): readonly string[] {
  const known = new Set<string>();
  for (const tag of list(root[TAGS])) {
    const name = text(own(tag, 'name'));
    if (name !== undefined) known.add(name);
  }
  eachRecord(root, (record, path) => {
    const named = own(record, TAGS);
    if (!Array.isArray(named) || openApiHeldAt(path) !== 'operation') return;
    for (const word of named) if (typeof word === 'string' && word !== '') known.add(word);
  });
  return [...known].sort();
}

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

/** The tags known for a new one of a list that holds these words: every tag the text says, less the ones held. */
export function openApiTagsKnown(reading: OpenApiReading, held: readonly string[]): readonly string[] {
  let known = knownBy.get(reading);
  if (known === undefined) {
    known = readKnown(reading.root);
    knownBy.set(reading, known);
  }
  return known.filter((word) => !held.includes(word));
}
