/**
 * What a body of an OpenAPI document says beside its schema, by the
 * version the document's text declares.
 *
 * Every 3.x text has an example say its value one way, under `value`.
 * A 3.2 text has an example say it two ways more: as the data it is
 * (`dataValue`) and as a call carries it (`serializedValue`).
 *
 * Every 3.x text has a content type say the schema of its whole body.
 * A 3.2 text has a body be a sequence of items too, read one after
 * another as they come: its content type then says the schema of each
 * (`body-sequence`).
 *
 * Every 3.x text has a parameter be one name and its value. A 3.2 text
 * has a parameter be the whole query string of a call too, which says
 * its value as a body does: under a content type (`whole-query`).
 *
 * Every 3.x text has a holder write what it carries under a content
 * type where the content type stands. A 3.2 text keeps a content type
 * as a reusable part too, and names it by a reference where a holder is
 * offered in it (`reusable-content`).
 *
 * A text that declares no version is read by the newest rule: nothing
 * says it is an older one's.
 */

import { type SpecVersion, specVersionAtLeast } from '../spec-version';

export interface OpenApiBodyRule {
  /** Whether an example says its value as data and as it is sent, each under a keyword of its own. */
  readonly exampleWays: boolean;
  /** Whether a body can be a sequence of items, each of a schema its content type says under a keyword of its own. */
  readonly sequences: boolean;
  /** Whether a parameter can be the whole query string of a call, its value said under a content type. */
  readonly wholeQuery: boolean;
  /** Whether a content type can be kept as a reusable part, and named by a reference where a holder is offered in it. */
  readonly reusableContent: boolean;
}

const BEFORE_3_2: OpenApiBodyRule = {
  exampleWays: false,
  sequences: false,
  wholeQuery: false,
  reusableContent: false,
};

/** Everything a body of any version's text says. */
export const OPENAPI_NEWEST_BODY_RULE: OpenApiBodyRule = {
  exampleWays: true,
  sequences: true,
  wholeQuery: true,
  reusableContent: true,
};

export function openApiBodyRule(declared: SpecVersion | null): OpenApiBodyRule {
  return declared === null || specVersionAtLeast(declared, 3, 2) ? OPENAPI_NEWEST_BODY_RULE : BEFORE_3_2;
}
