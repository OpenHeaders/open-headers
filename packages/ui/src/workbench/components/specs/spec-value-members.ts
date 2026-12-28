/**
 * What a list of plain values of a spec's text holds — asked by where
 * the list is written, when a page draws its members as values to take
 * out and to add to. This is the door: it hands the place to the text's
 * syntax and to its format. The shape is `spec-value-shapes`.
 *
 * The format says whether the place is such a list — the values a
 * schema allows, and those a server's variable or a channel's parameter
 * of an AsyncAPI text allows itself (`asyncapi-entries`,
 * `openapi-schemas`); the text says what its items say,
 * where a page can change the list by itself and every item is of one
 * kind (`yaml-plain-list`): a new member is then one of that kind. A
 * list of more than one kind, and one that holds nothing or a
 * collection, is none here.
 *
 * The tags an operation of an OpenAPI text names are such a list too
 * (`openapi-tags`), of words alone: one that holds none, and one the
 * text writes none of yet, is a list all the same, for the first word
 * to be written in. A word the document lists a tag by says that tag's
 * part, so a page leads there from it. Any word is a tag, and the tags
 * the text says elsewhere are the ones known for a new word.
 *
 * So are the scopes a way to sign in asks of a scheme — of an OpenAPI
 * text, and of an AsyncAPI text that names its schemes by their names
 * (`openapi-security`, `asyncapi-security`): a list its key has to say, so it stays
 * with its last word gone, and is one on a sequence's `- ` too. Any
 * word is a scope, and the ones known are those the scheme declares. A
 * scheme that takes no scope and is asked none has no list here: the
 * first is the text's to write.
 *
 * So are the content types an OpenAPI text lists beside an operation
 * (`openapi-open-sets`): any word is one, and those known are the
 * members of that set the list holds none of.
 *
 * A card says where a list is written, and no more: a view that changes
 * no text asks nothing here.
 */

import { asyncApiAllowsAt } from './asyncapi-entries';
import { asyncApiScopesDeclared, asyncApiScopesWrittenAt } from './asyncapi-security';
import { openApiContentTypesAt, openApiContentTypesKnown } from './openapi-open-sets';
import { openApiSchemaAllowsAt } from './openapi-schemas';
import { openApiScopesAt, openApiScopesDeclared } from './openapi-security';
import { openApiTagParts, openApiTagsAt, openApiTagsKnown } from './openapi-tags';
import type { SpecCardSource } from './spec-card';
import { valueAt } from './spec-doc-values';
import type { SpecReading } from './spec-reading';
import type { SpecValueMembers } from './spec-value-shapes';
import { yamlSaid } from './yaml-value';

export type { SpecMemberPart, SpecValueMembers } from './spec-value-shapes';

/**
 * The words the list written at a place holds, where a page can change
 * the list by itself and every item is a word; none for a list that
 * holds no item and for one the text writes none of yet. Null where the
 * text takes no word there, and where an item is no word. `stays` for a
 * list its key has to say.
 */
function wordsAt(reading: SpecReading, at: readonly string[], stays = false): readonly string[] | null {
  if (!reading.takesWordsAt(at, stays)) return null;
  const items = reading.plainItemsAt(at, stays);
  if (items !== null) return items.kind === 'string' ? items.said : null;
  // No item of one kind: a list of none, or of items that are no words together.
  const written = valueAt(reading.root, at);
  return Array.isArray(written) && written.length > 0 ? null : [];
}

/** The members the list written at `at` holds; null for a place no page takes a member at. */
export function specValueMembers(source: SpecCardSource, at: readonly string[]): SpecValueMembers | null {
  const { document } = source;
  if (document === null) return null;
  if (document.format === 'openapi' && openApiTagsAt(at)) {
    const words = wordsAt(document.reading, at);
    if (words === null) return null;
    const parts = openApiTagParts(document.reading, words);
    const known = openApiTagsKnown(document.reading, words);
    return {
      kind: 'string',
      members: words,
      ...(parts.size > 0 ? { parts } : {}),
      ...(known.length > 0 ? { known } : {}),
    };
  }
  if (document.format === 'openapi' && openApiContentTypesAt(at)) {
    const words = wordsAt(document.reading, at);
    if (words === null) return null;
    const known = openApiContentTypesKnown(document.reading, words);
    return { kind: 'string', members: words, ...(known.length > 0 ? { known } : {}) };
  }
  const scopes = document.format === 'openapi' ? openApiScopesAt(at) : asyncApiScopesWrittenAt(document.reading, at);
  if (scopes) {
    const words = wordsAt(document.reading, at, true);
    const declared =
      document.format === 'openapi'
        ? openApiScopesDeclared(document.reading, at)
        : asyncApiScopesDeclared(document.reading, at);
    if (words === null || (declared === null && words.length === 0)) return null;
    const known = declared?.filter((scope) => !words.includes(scope)) ?? [];
    return { kind: 'string', members: words, ...(known.length > 0 ? { known } : {}) };
  }
  const allows = document.format === 'asyncapi' ? asyncApiAllowsAt(document.reading, at) : openApiSchemaAllowsAt(at);
  if (!allows) return null;
  const items = document.reading.plainItemsAt(at);
  return items === null ? null : { kind: items.kind, members: items.said };
}

/**
 * Whether a text typed for a new member is one the list would not take:
 * a text that is no value of the kind its members are, and a value it
 * holds already.
 */
export function specMemberRefuses(list: SpecValueMembers, typed: string): boolean {
  const value = yamlSaid(typed, list.kind);
  return value === undefined || list.members.some((member) => Object.is(yamlSaid(member, list.kind), value));
}
