/**
 * What a rules file extends, made into what the engine takes: each
 * name gives way to the built-in set it stands for, alone or paired
 * with how much of the set is switched on. The rules those sets hold
 * are what a rules file may switch or regrade by name.
 */

import { builtInSetNamed, isSetMode, ruleNamesOfSet } from './named-sets';
import type { Refuse, RulesFilePath } from './refusal';

export interface ExtendedSets {
  /** The engine's `extends`: a set, or a set paired with its mode, each. */
  sets: unknown[];
  /** Every rule the extended sets hold. */
  ruleNames: ReadonlySet<string>;
}

export function buildExtendedSets(written: unknown, path: RulesFilePath, refuse: Refuse): ExtendedSets {
  const sets: unknown[] = [];
  const ruleNames = new Set<string>();
  const entries = Array.isArray(written) ? written : [written];
  entries.forEach((entry, index) => {
    const entryPath = Array.isArray(written) ? [...path, index] : path;
    const paired = Array.isArray(entry) && entry.length === 2 && isSetMode(entry[1]);
    const name: unknown = paired ? entry[0] : entry;
    const set = typeof name === 'string' ? builtInSetNamed(name) : null;
    if (typeof name !== 'string' || set === null) {
      refuse('unknown-set', entryPath, typeof name === 'string' ? name : undefined);
      return;
    }
    for (const ruleName of ruleNamesOfSet(name)) ruleNames.add(ruleName);
    sets.push(paired ? [set, entry[1]] : set);
  });
  return { sets, ruleNames };
}
