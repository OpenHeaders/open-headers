/**
 * The sets a rules file may extend, by the names the field writes them
 * under — the two built-in sets and nothing else: a rules file names no
 * file, no address and no package.
 */

import { Ruleset, type RulesetDefinition } from '@stoplight/spectral-core';
import type { RuledFormat } from '../../finding';
import { builtInRuleset } from '../rulesets';

const SET_FORMATS: ReadonlyMap<string, RuledFormat> = new Map([
  ['spectral:oas', 'openapi'],
  ['spectral:asyncapi', 'asyncapi'],
]);

/** How much of an extended set is switched on: every rule, the recommended ones, or none until a rule is named. */
const SET_MODES: ReadonlySet<unknown> = new Set(['all', 'recommended', 'off']);

export function isSetMode(value: unknown): boolean {
  return SET_MODES.has(value);
}

/** The built-in set a name stands for; `null` for any other name. */
export function builtInSetNamed(name: string): RulesetDefinition | null {
  const format = SET_FORMATS.get(name);
  return format === undefined ? null : builtInRuleset(format);
}

const ruleNames = new Map<string, ReadonlySet<string>>();

/** The rules a built-in set holds, switched on or not; none for any other name. */
export function ruleNamesOfSet(name: string): ReadonlySet<string> {
  const known = ruleNames.get(name);
  if (known !== undefined) return known;
  const set = builtInSetNamed(name);
  const names = new Set(set === null ? [] : Object.keys(new Ruleset(set).rules));
  ruleNames.set(name, names);
  return names;
}
