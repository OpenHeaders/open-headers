/**
 * What a list of plain values of a spec's text holds — asked by where
 * the list is written, when a page draws its members as values to take
 * out and to add to. This is the door: it hands the place to the text's
 * syntax and to its format. The shape is `spec-value-shapes`.
 *
 * The format says whether the place is such a list — the values a
 * schema allows (`asyncapi-schemas`, `openapi-schemas`); the text says what its items say,
 * where a page can change the list by itself and every item is of one
 * kind (`yaml-plain-list`): a new member is then one of that kind. A
 * list of more than one kind, and one that holds nothing or a
 * collection, is none here. A card says where a list is written, and no
 * more: a view that changes no text asks nothing here.
 */

import { asyncApiSchemaAllowsAt } from './asyncapi-schemas';
import { openApiSchemaAllowsAt } from './openapi-schemas';
import type { SpecCardSource } from './spec-card';
import type { SpecValueMembers } from './spec-value-shapes';
import { yamlSaid } from './yaml-value';

export type { SpecValueMembers } from './spec-value-shapes';

/** The members the list written at `at` holds; null for a place no page takes a member at. */
export function specValueMembers(source: SpecCardSource, at: readonly string[]): SpecValueMembers | null {
  const { document } = source;
  if (document === null) return null;
  const allows =
    document.format === 'asyncapi' ? asyncApiSchemaAllowsAt(document.reading, at) : openApiSchemaAllowsAt(at);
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
