/**
 * What a server of an OpenAPI document says of itself beside its URL,
 * its description and its variables, by the version the document's text
 * declares.
 *
 * Every 3.x text lists its servers each by a URL. A 3.2 text has a
 * server say one thing more: a name to go by (`name`).
 *
 * A text that declares no version is read by the newest rule: nothing
 * says it is an older one's.
 */

import { type SpecVersion, specVersionAtLeast } from '../spec-version';

export interface OpenApiServerRule {
  /** Whether a server says a name to go by. */
  readonly names: boolean;
}

const BEFORE_3_2: OpenApiServerRule = { names: false };

/** Everything a server of any version's text says. */
export const OPENAPI_NEWEST_SERVER_RULE: OpenApiServerRule = { names: true };

export function openApiServerRule(declared: SpecVersion | null): OpenApiServerRule {
  return declared === null || specVersionAtLeast(declared, 3, 2) ? OPENAPI_NEWEST_SERVER_RULE : BEFORE_3_2;
}
