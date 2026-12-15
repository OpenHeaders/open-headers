/**
 * OpenAPI's examples — where an OpenAPI document gives one, and what a
 * page writes of them. Where an example stands is the format's way
 * (`openapi-places`); how its lines are written is the syntax's.
 *
 * Three things give examples beside their schema: a content type, a
 * parameter and a header. Each gives them one of two ways, and never
 * both: one with no name, under `example`, or any number under
 * `examples`, each under a name its author chose. A page writes one
 * more under a name. Where the holder gives its one with no name, that
 * one is written under a name too, the format's own word for it, and
 * the new one beside it: what the one said stays as the text wrote it,
 * under `value`.
 *
 * Any text is a name, as the document's author chose the others. An
 * example a page writes first says a value alone: an empty object for a
 * content type that is no text, an empty text for one that is and for a
 * parameter and a header, whose value is carried as text.
 *
 * What an example says is data, and data is written anew whole: the
 * value a named example and a reusable one say under a keyword the
 * format has an example say its data by
 * (`@openheaders/core/openapi-bodies`), what stands under `example`
 * where a holder gives its one with no name, and what a response gives
 * under a content type, in a text whose responses give their examples
 * so.
 */

import { OPENAPI_EXAMPLE_DATA_KEYWORDS } from '@openheaders/core/openapi-bodies';
import { type OpenApiHeld, openApiHeldAt } from './openapi-places';
import type { SpecSnippet } from './spec-insertion';
import { yamlScalar } from './yaml-insert';

/** The keyword a holder gives its examples by name under. */
export const OPENAPI_EXAMPLES = 'examples';
/** The keyword a holder gives its one example with no name under; the name that one takes once it has one. */
export const OPENAPI_EXAMPLE = 'example';
const VALUE = 'value';

/** What gives examples beside its schema: one with no name, or any number by name. */
const GIVES: ReadonlySet<OpenApiHeld> = new Set<OpenApiHeld>(['mediaType', 'parameter', 'header']);

/** Whether what is written at a place is one of those that give examples. */
function gives(holder: readonly string[]): boolean {
  const held = openApiHeldAt(holder);
  return held !== null && GIVES.has(held);
}

/** Whether a place is the map of the examples a holder gives by name, the text writing one there yet or not. */
export function openApiExamplesAt(at: readonly string[]): boolean {
  return at[at.length - 1] === OPENAPI_EXAMPLES && gives(at.slice(0, -1));
}

/**
 * What a place is of a holder's examples: one it gives by name, or its
 * one with no name; null for any other place.
 */
export function openApiExampleAt(at: readonly string[]): 'named' | 'unnamed' | null {
  const holder = at.slice(0, -1);
  if (at[at.length - 1] === OPENAPI_EXAMPLE && gives(holder)) return 'unnamed';
  return openApiExamplesAt(holder) ? 'named' : null;
}

/** Whether a text is a name an example can go by: any that is its own, with no space around it and on one line. */
export function openApiExampleNameFits(name: string): boolean {
  return name !== '' && name === name.trim() && !/[\r\n]/.test(name);
}

/**
 * What an example first says, as the text writes it, by what gives it —
 * `holder` is where that is written: a content type, named by its own
 * key, or a parameter or a header.
 */
function firstValue(holder: readonly string[]): string {
  const contentType = openApiHeldAt(holder) === 'mediaType' ? holder[holder.length - 1] : undefined;
  return contentType === undefined || contentType.startsWith('text/') ? "''" : '{}';
}

/** An example as what is written at `holder` first writes one under a name, its value what ends up selected. */
export function openApiExampleSnippet(name: string, holder: readonly string[]): SpecSnippet {
  const token = firstValue(holder);
  return { lines: [`${yamlScalar(name)}:`, `  ${VALUE}: ${token}`], token };
}

/**
 * The examples of a holder that gave one with no name, written by
 * name: that one under the format's word for it, saying what it said —
 * `said` is what followed its key, the rest of the key's line first —
 * then `added` beside it, whose token is what ends up selected.
 */
export function openApiExamplesNamed(said: readonly string[], added: SpecSnippet): SpecSnippet {
  const [first = ':', ...rest] = said;
  return {
    lines: [
      `${OPENAPI_EXAMPLES}:`,
      `  ${OPENAPI_EXAMPLE}:`,
      `    ${VALUE}${first}`,
      ...rest.map((line) => (line === '' ? '' : `    ${line}`)),
      ...added.lines.map((line) => `  ${line}`),
    ],
    token: added.token,
  };
}

/**
 * Whether what is written at a place is data a page writes anew whole:
 * the data of an example given by name or kept as a reusable part, and
 * the one example a content type, a parameter or a header gives with no
 * name, and the one a response gives under a content type.
 */
export function openApiDataAt(at: readonly string[]): boolean {
  const keyword = at[at.length - 1];
  const holder = at.slice(0, -1);
  if (OPENAPI_EXAMPLE_DATA_KEYWORDS.some((data) => data === keyword)) return openApiHeldAt(holder) === 'example';
  if (keyword === OPENAPI_EXAMPLE && gives(holder)) return true;
  return holder[holder.length - 1] === OPENAPI_EXAMPLES && openApiHeldAt(holder.slice(0, -1)) === 'response';
}
