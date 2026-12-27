/**
 * What a list of names of a spec's text holds and can hold — asked by
 * where the list is written, when a page draws it as names to tick.
 * This is the door: it hands the place to the text's syntax and to its
 * format. The shapes are `spec-value-shapes`.
 *
 * The text says whether it writes there a list a page can change by
 * itself (`yaml-list`) — a list of words, where the format names the
 * parts by their names (`yaml-plain-list`); the format says which parts
 * the list can name, and which of what it holds is none of them
 * (`asyncapi-relations`). A
 * list that holds no name and can name none — a reply's messages where
 * it says no channel, a part's traits in a text with none of its kind —
 * is no list to tick. A card says where a list is written, and no more:
 * a view that changes no text asks nothing here.
 */

import { asyncApiListedAt, asyncApiNamesAt } from './asyncapi-relations';
import type { SpecCardSource } from './spec-card';
import type { SpecValueList } from './spec-value-shapes';

export type { SpecListPart, SpecListStray, SpecValueList } from './spec-value-shapes';

/** The names the list written at `at` holds and can hold; null for a place no page ticks. */
export function specValueList(source: SpecCardSource, at: readonly string[]): SpecValueList | null {
  const { document } = source;
  if (document?.format !== 'asyncapi') return null;
  const { reading } = document;
  if (!(asyncApiNamesAt(reading.rule, at) ? reading.takesWordsAt(at) : reading.takesItemsAt(at))) return null;
  const listed = asyncApiListedAt(reading, at);
  return listed === null || listed.parts.length + listed.strays.length === 0 ? null : listed;
}
