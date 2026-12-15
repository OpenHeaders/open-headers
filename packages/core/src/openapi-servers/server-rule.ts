/**
 * What an OpenAPI document says of where it is served, by the version
 * the document's text declares.
 *
 * Every 3.x text lists its servers each by a URL. A 3.2 text has a
 * server say one thing more: a name to go by (`name`). A 2.0 text lists
 * no servers: it says the one address it is served at in parts
 * (`server-address`).
 *
 * A text that declares no version is read by the newest rule: nothing
 * says it is an older one's.
 */

import { type SpecVersion, specVersionAtLeast, specVersionBefore } from '../spec-version';

export interface OpenApiServerRule {
  /** Whether a server says a name to go by. */
  readonly names: boolean;
  /** Whether the document says where it is served in parts — a host, a base path, its schemes — and lists no servers. */
  readonly inParts: boolean;
}

const BEFORE_3_0: OpenApiServerRule = { names: false, inParts: true };

const BEFORE_3_2: OpenApiServerRule = { names: false, inParts: false };

/** Everything a server of any version's text says. */
export const OPENAPI_NEWEST_SERVER_RULE: OpenApiServerRule = { names: true, inParts: false };

export function openApiServerRule(declared: SpecVersion | null): OpenApiServerRule {
  if (declared === null || specVersionAtLeast(declared, 3, 2)) return OPENAPI_NEWEST_SERVER_RULE;
  return specVersionBefore(declared, 3) ? BEFORE_3_0 : BEFORE_3_2;
}
