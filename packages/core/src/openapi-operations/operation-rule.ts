/**
 * How a path item of an OpenAPI document writes its operations, by the
 * version the document's text declares.
 *
 * Every 3.x text writes an operation under a verb: a field of the path
 * item. A 3.2 text has one verb more, `query`, and writes an operation
 * of any other method under `additionalOperations`, each under its
 * method.
 *
 * A text that declares no version is read by the newest rule: nothing
 * says it is an older one's.
 */

import type { SpecVersion } from '../spec-version';

/** The field a path item writes the operations of its other methods under. */
export const OPENAPI_ADDITIONAL_OPERATIONS = 'additionalOperations';

export interface OpenApiOperationRule {
  /** The verbs a path item writes an operation under, in the order the format lists them. */
  readonly verbs: readonly string[];
  /** Whether a path item writes the operations of any other method under `additionalOperations`. */
  readonly additional: boolean;
}

const VERBS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'];

const BEFORE_3_2: OpenApiOperationRule = { verbs: VERBS, additional: false };

/** Every way a text of any version writes an operation. */
export const OPENAPI_NEWEST_OPERATION_RULE: OpenApiOperationRule = { verbs: [...VERBS, 'query'], additional: true };

export function openApiOperationRule(declared: SpecVersion | null): OpenApiOperationRule {
  if (declared === null) return OPENAPI_NEWEST_OPERATION_RULE;
  const { major, minor } = declared;
  return major > 3 || (major === 3 && minor !== null && minor >= 2) ? OPENAPI_NEWEST_OPERATION_RULE : BEFORE_3_2;
}
