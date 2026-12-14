/**
 * Where a path item writes its operations, and the method a call of
 * each is sent with.
 *
 * An operation under a verb is sent with the verb in capitals. One
 * under `additionalOperations` is sent with its key as written: the
 * format has the key say the method in the capitals a call carries. An
 * entry there under a method the path item has a verb for is no
 * operation: the format has that one written under its verb.
 */

import { OPENAPI_ADDITIONAL_OPERATIONS, type OpenApiOperationRule } from './operation-rule';

export interface OpenApiOperationPlace {
  /** The names that lead from the path item to the operation: its verb, or `additionalOperations` and its method. */
  readonly names: readonly string[];
  /** The method a call of it is sent with. */
  readonly method: string;
}

function hasVerbFor(rule: OpenApiOperationRule, method: string): boolean {
  return rule.verbs.includes(method.toLowerCase());
}

/** The operation the names that follow a path item start with; null where they lead to none. */
export function openApiOperationStep(
  rule: OpenApiOperationRule,
  names: readonly string[],
): OpenApiOperationPlace | null {
  const [first, second] = names;
  if (first === undefined) return null;
  if (rule.verbs.includes(first)) return { names: [first], method: first.toUpperCase() };
  if (!rule.additional || first !== OPENAPI_ADDITIONAL_OPERATIONS) return null;
  return second === undefined || hasVerbFor(rule, second) ? null : { names: [first, second], method: second };
}

/**
 * The operations a path item writes, in the order it writes them.
 * `written` is the path item's own keys; `others` the keys of what it
 * writes under `additionalOperations`, none where it writes no map
 * there.
 */
export function openApiOperationPlaces(
  rule: OpenApiOperationRule,
  written: readonly string[],
  others: readonly string[],
): OpenApiOperationPlace[] {
  return written.flatMap((key) => {
    const ways = key === OPENAPI_ADDITIONAL_OPERATIONS ? others.map((method) => [key, method]) : [[key]];
    return ways.flatMap((names) => openApiOperationStep(rule, names) ?? []);
  });
}
