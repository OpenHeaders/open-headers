/**
 * What the name an entry of a spec's text goes by can be written as —
 * asked by where the entry is written, when a page draws the name as
 * something to press, and by where its map is, when a page writes an
 * entry more under it. This is the door: it hands the place to the
 * text's syntax and to its format. The shape is `spec-value-shapes`.
 *
 * The format says whether the name at a place is one of a set it leaves
 * open, which members are known, and whether a text is a member at all
 * (`openapi-open-sets`): the content type a body of an OpenAPI text is
 * written under, the status a response of an operation is. The text
 * says whether a page can name the entry anew by itself, with every
 * reference that goes through it (`yaml-rename`), whether it can write
 * an entry more under the map (`yaml-mapping`), and which names the
 * entries go by: an entry takes none of those, so none of them is among
 * the known ones.
 *
 * A part's own name is its row's to write (`planSpecRename`), and is
 * none here. A card says where a name is written, and no more: a view
 * that changes no text asks nothing here.
 */

import { openApiKnownNamesUnder, openApiNameFits, openApiNameSetUnder } from './openapi-open-sets';
import type { OpenApiReading } from './openapi-reading';
import type { SpecCardSource } from './spec-card';
import { isRecord, valueAt } from './spec-doc-values';
import type { SpecValueName } from './spec-value-shapes';

export type { SpecValueName } from './spec-value-shapes';

/** What a name of the map written at `under` can be written as, beside the names of `held`; null for a map of no set. */
function nameUnder(
  reading: OpenApiReading,
  under: readonly string[],
  held: (name: string) => boolean,
): SpecValueName | null {
  const set = openApiNameSetUnder(under);
  const known = openApiKnownNamesUnder(reading, under);
  if (set === null || known === null) return null;
  const entries = valueAt(reading.root, under);
  const taken = isRecord(entries) ? Object.keys(entries).filter(held) : [];
  return {
    taken,
    known: known.filter((member) => !taken.includes(member)),
    ...(set === 'status' ? { fits: (name: string) => openApiNameFits(set, name) } : {}),
  };
}

/** What the name of the entry written at `at` can be written as; null for a place no page names anew. */
export function specValueName(source: SpecCardSource, at: readonly string[]): SpecValueName | null {
  const { document } = source;
  const own = at[at.length - 1];
  if (document === null || document.format !== 'openapi' || own === undefined) return null;
  if (!document.reading.takesNameAt(at)) return null;
  return nameUnder(document.reading, at.slice(0, -1), (name) => name !== own);
}

/**
 * What the name of an entry more of the map written at `at` can be
 * written as; null for a map whose names are of no set, and for one a
 * page writes no entry under by itself.
 */
export function specValueNewName(source: SpecCardSource, at: readonly string[]): SpecValueName | null {
  const { document } = source;
  if (document === null || document.format !== 'openapi' || !document.reading.takesFieldsAt(at)) return null;
  return nameUnder(document.reading, at, () => true);
}

/**
 * Whether a text typed for a name is one the entry would not take: a
 * name an entry beside it goes by, and a text that is no member of the
 * name's set.
 */
export function specNameRefuses(name: SpecValueName, typed: string): boolean {
  return name.taken.includes(typed) || name.fits?.(typed) === false;
}
