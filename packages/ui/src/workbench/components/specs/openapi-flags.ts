/**
 * OpenAPI's flags — what a part of an OpenAPI document says of itself
 * by a keyword that reads true, and says no longer with the keyword
 * gone: the format reads one that is not written as false.
 *
 * A parameter and a header say so that a call must carry them
 * (`required`), wherever the document writes one (`openapi-places`).
 * That a parameter carried in the path must say it is the card's to
 * know, which draws no tick there (`openapi-parameter-card`); how the
 * keyword's line is written and taken out is the text's syntax's
 * (`yaml-entry-lines`).
 */

import { type OpenApiHeld, openApiHeldAt } from './openapi-places';
import type { SpecSnippet } from './spec-insertion';

/** The keyword a parameter and a header say a call must carry them under. */
export const OPENAPI_REQUIRED = 'required';

/** The flags an object of the document says, by what the object is. */
const FLAGS: Partial<Record<OpenApiHeld, readonly string[]>> = {
  parameter: [OPENAPI_REQUIRED],
  header: [OPENAPI_REQUIRED],
};

/** Whether a place is a flag's: a keyword of an object that says one under it. */
export function openApiFlagAt(at: readonly string[]): boolean {
  const keyword = at[at.length - 1];
  const held = openApiHeldAt(at.slice(0, -1));
  return keyword !== undefined && held !== null && (FLAGS[held]?.includes(keyword) ?? false);
}

/** The line a flag is said with. */
export function openApiFlagSnippet(keyword: string): SpecSnippet {
  return { lines: [`${keyword}: true`], token: 'true' };
}
