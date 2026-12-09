/**
 * The functions a rule's `then` may name — the engine's own thirteen,
 * by the names the field writes them under. A rules file brings no
 * function of its own: a name that is none of these is refused.
 *
 * A function is handed on as a value of no known shape; the engine's
 * own check of a ruleset is what says it is one, and what checks the
 * options a rule gives it.
 */

import {
  alphabetical,
  casing,
  defined,
  enumeration,
  falsy,
  length,
  or,
  pattern,
  schema,
  truthy,
  undefined as undefinedFunction,
  unreferencedReusableObject,
  xor,
} from '@stoplight/spectral-functions';

const ENGINE_FUNCTIONS: ReadonlyMap<string, unknown> = new Map<string, unknown>([
  ['alphabetical', alphabetical],
  ['casing', casing],
  ['defined', defined],
  ['enumeration', enumeration],
  ['falsy', falsy],
  ['length', length],
  ['or', or],
  ['pattern', pattern],
  ['schema', schema],
  ['truthy', truthy],
  ['undefined', undefinedFunction],
  ['unreferencedReusableObject', unreferencedReusableObject],
  ['xor', xor],
]);

export const ENGINE_FUNCTION_NAMES: readonly string[] = [...ENGINE_FUNCTIONS.keys()];

/** The engine's function of that name; `undefined` for any other name. */
export function engineFunctionNamed(name: string): unknown {
  return ENGINE_FUNCTIONS.get(name);
}
