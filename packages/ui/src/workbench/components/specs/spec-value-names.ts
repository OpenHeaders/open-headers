/**
 * What the name an entry of a spec's text goes by can be written as —
 * asked by where the entry is written, when a page draws the name as
 * something to press. This is the door: it hands the place to the
 * text's syntax and to its format. The shape is `spec-value-shapes`.
 *
 * The format says whether the name at a place is one of a set it leaves
 * open, and which members are known (`openapi-open-sets`): the content
 * type a body of an OpenAPI text is written under. The text says
 * whether a page can name the entry anew by itself, with every
 * reference that goes through it (`yaml-rename`), and which names the
 * entries beside it go by: an entry takes none of those, so none of
 * them is among the known ones.
 *
 * A part's own name is its row's to write (`planSpecRename`), and is
 * none here. A card says where a name is written, and no more: a view
 * that changes no text asks nothing here.
 */

import { openApiKnownNamesAt } from './openapi-open-sets';
import type { SpecCardSource } from './spec-card';
import { isRecord, valueAt } from './spec-doc-values';
import type { SpecValueName } from './spec-value-shapes';

export type { SpecValueName } from './spec-value-shapes';

/** What the name of the entry written at `at` can be written as; null for a place no page names anew. */
export function specValueName(source: SpecCardSource, at: readonly string[]): SpecValueName | null {
  const { document } = source;
  if (document === null || document.format !== 'openapi') return null;
  const known = openApiKnownNamesAt(document.reading, at);
  if (known === null || !document.reading.takesNameAt(at)) return null;
  const beside = valueAt(document.reading.root, at.slice(0, -1));
  const held = at[at.length - 1];
  const taken = isRecord(beside) ? Object.keys(beside).filter((name) => name !== held) : [];
  return { taken, known: known.filter((member) => !taken.includes(member)) };
}

/** Whether a text typed for a name is one the entry would not take: a name an entry beside it goes by. */
export function specNameRefuses(name: SpecValueName, typed: string): boolean {
  return name.taken.includes(typed);
}
