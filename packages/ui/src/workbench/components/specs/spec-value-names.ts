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
 * written under, the status a response of an operation is, the name a
 * header of a response is. The text says whether a page can name the
 * entry anew by itself, with every reference that goes through it
 * (`yaml-rename`), whether it can write an entry more under the map, or
 * the map with a first where it writes none yet (`spec-reading`), and
 * which names the entries go by: an entry takes none of those, so none
 * of them is among the known ones.
 *
 * An example a content type, a parameter or a header names goes by a
 * name its author chose, of no set (`openapi-examples`): one more takes any text none beside it
 * goes by, so does one named anew, and none is known for it.
 *
 * An operation a channel of an AsyncAPI text writes itself goes by the
 * word for its direction, one of two (`asyncapi-links`): its own, and
 * the other while its channel writes no operation under that.
 *
 * A part's own name is its row's to write (`planSpecRename`), and is
 * none here. A card says where a name is written, and no more: a view
 * that changes no text asks nothing here.
 */

import { asyncApiChannelOperationKeys } from '@openheaders/core/asyncapi';
import { turnAt } from './asyncapi-links';
import type { AsyncApiReading } from './asyncapi-reading';
import { OPENAPI_EXAMPLE, openApiExampleNameFits, openApiExamplesAt } from './openapi-examples';
import {
  openApiKnownNamesUnder,
  openApiNameFits,
  openApiNameSetTakesAny,
  openApiNameSetUnder,
} from './openapi-open-sets';
import type { OpenApiReading } from './openapi-reading';
import type { SpecCardSource } from './spec-card';
import { isRecord, own, valueAt } from './spec-doc-values';
import { takesEntriesAt } from './spec-reading';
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
    ...(openApiNameSetTakesAny(set) ? {} : { fits: (name: string) => openApiNameFits(set, name) }),
  };
}

/** What the name of the entry written at `at` can be written as; null for a place no page names anew. */
export function specValueName(source: SpecCardSource, at: readonly string[]): SpecValueName | null {
  const { document } = source;
  const own = at[at.length - 1];
  if (document === null || own === undefined) return null;
  if (document.format === 'asyncapi') return wordName(document.reading, at, own);
  const { reading } = document;
  if (!reading.takesNameAt(at)) return null;
  const under = at.slice(0, -1);
  const beside = (name: string) => name !== own;
  return openApiExamplesAt(under) ? exampleName(reading, under, beside) : nameUnder(reading, under, beside);
}

/**
 * What the word an operation is written under in its channel can be
 * written as: its own and the other one, in the order the format names
 * them, so each stands where it stood once the other is written; null
 * for any other place, an operation whose channel writes one under each
 * word, and where a page cannot name the entry anew by itself.
 */
function wordName(reading: AsyncApiReading, at: readonly string[], own: string): SpecValueName | null {
  const other = turnAt(reading, at);
  if (other === null || !reading.takesNameAt(at)) return null;
  const words = asyncApiChannelOperationKeys(reading.rule).filter((word) => word === own || word === other);
  return { taken: [], known: [], oneOf: words, fits: (name) => words.includes(name) };
}

/**
 * What the name of an entry more of the map `at` is the place of can be
 * written as, whether the text writes that map yet or not; null for a
 * map whose names are of no set, and for one a page writes no entry
 * under by itself (`takesEntriesAt`).
 */
export function specValueNewName(source: SpecCardSource, at: readonly string[]): SpecValueName | null {
  const { document } = source;
  if (document === null || document.format !== 'openapi' || !takesEntriesAt(document.reading, at)) return null;
  const every = () => true;
  return openApiExamplesAt(at) ? exampleName(document.reading, at, every) : nameUnder(document.reading, at, every);
}

/**
 * What the name of an example can be, beside the names of `held` among
 * those a holder names at `at`: any text, as their author chose the
 * others, less the names those go by — and the name the one it gives
 * with no name takes once it has one, where it gives that one.
 */
function exampleName(reading: OpenApiReading, at: readonly string[], held: (name: string) => boolean): SpecValueName {
  const entries = valueAt(reading.root, at);
  const single = own(valueAt(reading.root, at.slice(0, -1)), OPENAPI_EXAMPLE) !== undefined;
  return {
    taken: [...(isRecord(entries) ? Object.keys(entries).filter(held) : []), ...(single ? [OPENAPI_EXAMPLE] : [])],
    known: [],
    fits: openApiExampleNameFits,
  };
}

/**
 * Whether a text typed for a name is one the entry would not take: a
 * name an entry beside it goes by, and a text that is no member of the
 * name's set.
 */
export function specNameRefuses(name: SpecValueName, typed: string): boolean {
  return name.taken.includes(typed) || name.fits?.(typed) === false;
}
