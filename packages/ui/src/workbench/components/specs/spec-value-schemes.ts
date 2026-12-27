/**
 * Which schemes a way to sign in of a spec's text can be given — asked
 * by where the way is written, when a page draws the press that gives
 * it one more, and by where a list of ways is, for the press that gives
 * the list a way more. This is the door: it hands the place to the
 * text's format. The shape is `spec-value-shapes`.
 *
 * The format says what the place is, and which of the schemes the text
 * defines it lacks (`openapi-security`, `asyncapi-security`): a way those it does not name,
 * a list those that are no way of it by themselves. A place a page
 * writes no scheme at by itself, and one that lacks none, gives none.
 * A card says where a way is written, and no more: a view that changes
 * no text asks nothing here.
 */

import { asyncApiSchemesFor } from './asyncapi-security';
import { openApiSchemesFor } from './openapi-security';
import type { SpecCardSource } from './spec-card';
import type { SpecValueScheme } from './spec-value-shapes';

export type { SpecValueScheme } from './spec-value-shapes';

/** The schemes the way, or the list of ways, written at `at` can be given; null for a place a page gives none at. */
export function specValueSchemes(source: SpecCardSource, at: readonly string[]): readonly SpecValueScheme[] | null {
  const { document } = source;
  if (document === null) return null;
  const offered =
    document.format === 'asyncapi' ? asyncApiSchemesFor(document.reading, at) : openApiSchemesFor(document.reading, at);
  return (
    offered?.map(({ name, type }): SpecValueScheme => ({ name, ...(type !== undefined ? { detail: type } : {}) })) ??
    null
  );
}
