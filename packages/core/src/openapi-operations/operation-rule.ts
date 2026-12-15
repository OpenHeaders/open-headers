/**
 * How a path item of an OpenAPI document writes its operations, by the
 * version the document's text declares.
 *
 * Every text writes an operation under a verb: a field of the path
 * item. A 2.0 text has seven verbs. A 3.x text has one more, `trace`.
 * A 3.2 text has `query` too, and writes an operation of any other
 * method under `additionalOperations`, each under its method.
 *
 * A text that declares no version is read by the newest rule: nothing
 * says it is an older one's.
 */

import { type SpecVersion, specVersionAtLeast, specVersionBefore } from '../spec-version';

/** The field a path item writes the operations of its other methods under. */
export const OPENAPI_ADDITIONAL_OPERATIONS = 'additionalOperations';

export interface OpenApiOperationRule {
  /** The verbs a path item writes an operation under, in the order the format lists them. */
  readonly verbs: readonly string[];
  /** Whether a path item writes the operations of any other method under `additionalOperations`. */
  readonly additional: boolean;
}

const VERBS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch'];

const BEFORE_3_0: OpenApiOperationRule = { verbs: VERBS, additional: false };

const BEFORE_3_2: OpenApiOperationRule = { verbs: [...VERBS, 'trace'], additional: false };

/** Every way a text of any version writes an operation. */
export const OPENAPI_NEWEST_OPERATION_RULE: OpenApiOperationRule = {
  verbs: [...BEFORE_3_2.verbs, 'query'],
  additional: true,
};

export function openApiOperationRule(declared: SpecVersion | null): OpenApiOperationRule {
  if (declared === null || specVersionAtLeast(declared, 3, 2)) return OPENAPI_NEWEST_OPERATION_RULE;
  return specVersionBefore(declared, 3) ? BEFORE_3_0 : BEFORE_3_2;
}
