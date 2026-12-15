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
 * Every 3.x text has an operation say its body under `requestBody`, a
 * response its own under `content`, and a parameter or a header its
 * type under `schema`. A 2.0 text has none of the three: an operation's
 * body is said among its parameters, the content types of a body are
 * listed beside it, and a parameter or a header says its type of itself
 * (`parameter-bodies`).
 *
 * A text that declares no version is read by the newest rule: nothing
 * says it is an older one's.
 */

import { type SpecVersion, specVersionAtLeast, specVersionBefore } from '../spec-version';

export interface OpenApiBodyRule {
  /** Whether an example says its value as data and as it is sent, each under a keyword of its own. */
  readonly exampleWays: boolean;
  /** Whether a body can be a sequence of items, each of a schema its content type says under a keyword of its own. */
  readonly sequences: boolean;
  /** Whether a parameter can be the whole query string of a call, its value said under a content type. */
  readonly wholeQuery: boolean;
  /** Whether a content type can be kept as a reusable part, and named by a reference where a holder is offered in it. */
  readonly reusableContent: boolean;
  /**
   * Whether an operation says its body among its parameters and lists
   * the content types of a body beside it, and a parameter or a header
   * says its type of itself.
   */
  readonly byParameters: boolean;
}

const BEFORE_3_2: OpenApiBodyRule = {
  exampleWays: false,
  sequences: false,
  wholeQuery: false,
  reusableContent: false,
  byParameters: false,
};

const BEFORE_3_0: OpenApiBodyRule = { ...BEFORE_3_2, byParameters: true };

/** Everything a body of a text of the newest version says. */
export const OPENAPI_NEWEST_BODY_RULE: OpenApiBodyRule = {
  exampleWays: true,
  sequences: true,
  wholeQuery: true,
  reusableContent: true,
  byParameters: false,
};

export function openApiBodyRule(declared: SpecVersion | null): OpenApiBodyRule {
  if (declared === null || specVersionAtLeast(declared, 3, 2)) return OPENAPI_NEWEST_BODY_RULE;
  return specVersionBefore(declared, 3) ? BEFORE_3_0 : BEFORE_3_2;
}
