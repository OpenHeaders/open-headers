/**
 * What a list of a spec's text can be given as an item more, where its
 * items are no parts with rows of their own — asked by where the list
 * is written, when a page draws the presses at its foot. This is the
 * door: it hands the place to the text's syntax and to its format. The
 * shapes are `spec-value-shapes`.
 *
 * The text says whether a page can write an item more into the list by
 * itself, or the list with a first where it writes none yet
 * (`spec-reading`). The format says what the list is and what it takes
 * (`openapi-parameters`): the parameters an operation and a path item
 * of an OpenAPI text write — which names a parameter written in place
 * can go by, which are taken and which are known, and which reusable
 * parameters the list can name. A page that lists the items in more
 * than one place says which it asks for (`carried`): the parameters a
 * header carries, or the rest.
 *
 * A card says where a list is written, and no more: a view that changes
 * no text asks nothing here.
 */

import { openApiParameterNames, openApiParametersOffered } from './openapi-parameters';
import type { OpenApiReading } from './openapi-reading';
import type { SpecCardSource } from './spec-card';
import { takesItemAt } from './spec-reading';
import type { SpecValueName, SpecValueOffer } from './spec-value-shapes';

export type { SpecValueName, SpecValueOffer } from './spec-value-shapes';

/** The reader of a text whose list at `at` a page writes an item more into by itself; null for any other. */
function readerAt(source: SpecCardSource, at: readonly string[]): OpenApiReading | null {
  const { document } = source;
  if (document === null || document.format !== 'openapi') return null;
  return takesItemAt(document.reading, at) ? document.reading : null;
}

/**
 * What the name of an item more of the list `at` is the place of can be
 * written as, the text writing that list yet or not; null for a list a
 * page writes no item into in place.
 */
export function specValueNewItem(
  source: SpecCardSource,
  at: readonly string[],
  carried?: string,
): SpecValueName | null {
  const reading = readerAt(source, at);
  return reading === null ? null : openApiParameterNames(reading, at, carried);
}

/** The reusable parts the list `at` is the place of can be given a reference to; none for a list a page gives none. */
export function specValueOffers(
  source: SpecCardSource,
  at: readonly string[],
  carried?: string,
): readonly SpecValueOffer[] {
  const reading = readerAt(source, at);
  const offered = reading === null ? null : openApiParametersOffered(reading, at, carried);
  return (offered ?? []).map(
    ({ written, name, place }): SpecValueOffer => ({
      written,
      name,
      ...(place !== undefined ? { detail: place } : {}),
    }),
  );
}
