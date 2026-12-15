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
 *
 * Where the tags stand among one another — a tag under its parent, a
 * tag that lists operations and one that marks them — is the format's
 * to say by the version the text declares
 * (`@openheaders/core/openapi-tags`); this asks it of a text and of a
 * reading, once for each, and says the tag a tag's `parent` can name.
 */

import {
  type OpenApiTagRule,
  type OpenApiTags,
  openApiTagRule,
  openApiTags,
  openApiTagsUnder,
  openApiTagsWritten,
} from '@openheaders/core/openapi-tags';
import { readDeclaredSpecVersion } from '@openheaders/core/spec-version';
import { openApiHeldAt } from './openapi-places';
import type { OpenApiPart, OpenApiReading } from './openapi-reading';
import { eachRecord, type Json, list, own, text } from './spec-doc-values';
import type { SpecMemberPart, SpecValuePart } from './spec-value-shapes';

const TAGS = 'tags';
const PARENT = 'parent';

const knownBy = new WeakMap<OpenApiReading, readonly string[]>();
const standingBy = new WeakMap<OpenApiReading, OpenApiTags>();

/** What the tags of a text say of themselves: its declared version's way. */
export function openApiTagRuleOf(content: string): OpenApiTagRule {
  return openApiTagRule(readDeclaredSpecVersion(content, 'openapi'));
}

/** Where the tags a reading's document lists stand among one another. */
export function openApiTagsOf(reading: OpenApiReading): OpenApiTags {
  let standing = standingBy.get(reading);
  if (standing === undefined) {
    standing = openApiTags(reading.tagRule, openApiTagsWritten(reading.root[TAGS]));
    standingBy.set(reading, standing);
  }
  return standing;
}

/** A tag the document lists, as it stands among the others. */
export interface OpenApiTagStanding {
  part: OpenApiPart;
  /** The tags it stands under, from the top level down, each by its name. */
  parents: readonly string[];
  /** What the tag says it is for, where it says so. */
  kind?: string;
}

/**
 * The tags the document lists in the order they stand: a tag before the
 * tags it holds. An entry that is no tag by its name — a second of one
 * name, one that says none — stands after them, at the top level.
 */
export function openApiTagsStanding(reading: OpenApiReading): OpenApiTagStanding[] {
  const partAt = new Map(reading.tags.map((part) => [part.path[1], part]));
  const placed = openApiTagsOf(reading).places.flatMap((place): OpenApiTagStanding[] => {
    const part = partAt.get(String(place.at));
    if (part === undefined) return [];
    partAt.delete(String(place.at));
    return [{ part, parents: place.parents, ...(place.kind !== undefined ? { kind: place.kind } : {}) }];
  });
  return [...placed, ...[...partAt.values()].map((part) => ({ part, parents: [] }))];
}

/**
 * The tags the tag listed at an index can stand under, each by its
 * name, in the order the document lists them: every tag but the tag
 * itself and the tags it holds, which would lead back to it. Null for an
 * index no tag is listed at.
 */
export function openApiTagParentsOf(tags: OpenApiTags, at: number): string[] | null {
  const tag = tags.places.find((place) => place.at === at);
  if (tag === undefined) return null;
  const under = new Set([tag.name, ...openApiTagsUnder(tags, tag.name)]);
  return [...tags.places]
    .sort((a, b) => a.at - b.at)
    .filter((place) => !under.has(place.name))
    .map((place) => place.name);
}

/**
 * The tags the parent written at a place can name, the one it names
 * marked (`openApiTagParentsOf`). Null for a place that is no tag's
 * parent, and in a text whose tags say none.
 */
export function openApiTagParentsAt(reading: OpenApiReading, at: readonly string[]): readonly SpecValuePart[] | null {
  if (at.length !== 3 || at[0] !== TAGS || at[2] !== PARENT || !reading.tagRule.nests) return null;
  const index = Number(at[1]);
  if (String(index) !== at[1]) return null;
  const parents = openApiTagParentsOf(openApiTagsOf(reading), index);
  if (parents === null) return null;
  const said = text(own(list(reading.root[TAGS])[index], PARENT));
  return parents.map((name) => ({ written: name, name, said: name === said }));
}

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
