/**
 * What a tag of an OpenAPI document says of itself beside its name and
 * its description, by the version the document's text declares.
 *
 * Every 3.x text lists its tags one after another, none under another.
 * A 3.2 text has a tag say three things more: the tag it stands under
 * (`parent`), what it is for (`kind`) and a short name to be read by
 * (`summary`).
 *
 * A text that declares no version is read by the newest rule: nothing
 * says it is an older one's.
 */

import { type SpecVersion, specVersionAtLeast } from '../spec-version';

export interface OpenApiTagRule {
  /** Whether a tag says the tag it stands under, its kind and its summary. */
  readonly nests: boolean;
}

const BEFORE_3_2: OpenApiTagRule = { nests: false };

/** Everything a tag of any version's text says. */
export const OPENAPI_NEWEST_TAG_RULE: OpenApiTagRule = { nests: true };

export function openApiTagRule(declared: SpecVersion | null): OpenApiTagRule {
  return declared === null || specVersionAtLeast(declared, 3, 2) ? OPENAPI_NEWEST_TAG_RULE : BEFORE_3_2;
}
