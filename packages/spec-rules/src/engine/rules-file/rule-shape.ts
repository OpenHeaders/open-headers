/**
 * One rule a rules file writes whole, made into the rule the engine
 * takes: its keys are among the few a rule may hold, each `given` is
 * one a rules file may write, and each `then` names one of the engine's
 * functions, which takes the name's place.
 *
 * What a key holds is the engine's to check (a grade that is none, an
 * option a function does not take): its own check of the ruleset says
 * so afterwards. Here only what the engine would let through and must
 * not is refused.
 */

import { readGiven } from './given/given';
import { engineFunctionNamed } from './named-functions';
import { isRecord, type Refuse, type RulesFilePath } from './refusal';

const RULE_KEYS = new Set([
  'description',
  'documentationUrl',
  'given',
  'message',
  'recommended',
  'resolved',
  'severity',
  'tags',
  'then',
  'type',
]);
const THEN_KEYS = new Set(['field', 'function', 'functionOptions']);
/** A field that begins so is a path, handed to the engine's second path reader. */
const PATH_MARK = '$';

function refuseUnknownKeys(
  value: Record<string, unknown>,
  known: ReadonlySet<string>,
  path: RulesFilePath,
  refuse: Refuse,
) {
  for (const key of Object.keys(value)) {
    if (!known.has(key)) refuse('unknown-key', [...path, key], key);
  }
}

function refuseGivens(given: unknown, path: RulesFilePath, refuse: Refuse): void {
  const givens = Array.isArray(given) ? given : [given];
  givens.forEach((one, index) => {
    if (typeof one !== 'string') return;
    const fault = readGiven(one);
    if (fault !== null) refuse('given', Array.isArray(given) ? [...path, index] : path, fault.kind);
  });
}

function buildThen(then: unknown, path: RulesFilePath, refuse: Refuse): unknown {
  if (!isRecord(then)) return then;
  refuseUnknownKeys(then, THEN_KEYS, path, refuse);
  if (typeof then.field === 'string' && then.field.startsWith(PATH_MARK)) refuse('field-as-path', [...path, 'field']);
  const named = typeof then.function === 'string' ? engineFunctionNamed(then.function) : undefined;
  if (named === undefined) {
    refuse('unknown-function', [...path, 'function'], typeof then.function === 'string' ? then.function : undefined);
  }
  return { ...then, function: named };
}

/** The rule the engine takes for one a rules file writes; every refusal on the way is said. */
export function buildRule(rule: Record<string, unknown>, path: RulesFilePath, refuse: Refuse): Record<string, unknown> {
  refuseUnknownKeys(rule, RULE_KEYS, path, refuse);
  refuseGivens(rule.given, [...path, 'given'], refuse);
  const thenPath = [...path, 'then'];
  const built = Array.isArray(rule.then)
    ? rule.then.map((one, index) => buildThen(one, [...thenPath, index], refuse))
    : buildThen(rule.then, thenPath, refuse);
  // biome-ignore lint/suspicious/noThenProperty: `then` is the engine's own key of a rule
  return { ...rule, then: built };
}
