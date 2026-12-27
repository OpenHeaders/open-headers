/**
 * A workspace's rules file, read — the check and the converter in one.
 * A rules file as written names its functions and the sets it extends;
 * the engine takes the functions and the sets themselves. This reader
 * answers the ruleset the engine takes, or every reason the file is
 * refused, each on its line.
 *
 * A rules file is a stranger's text. It holds rules and the sets it
 * extends and nothing else: no function of its own, no file, no
 * address, no part the engine would evaluate, no path that calls. What
 * passes here is then handed to the engine's own check of a ruleset,
 * whose refusals are said the same way.
 *
 * It runs where the engine runs and nowhere else.
 */

import { Ruleset } from '@stoplight/spectral-core';
import type { RulesFileRefusal } from '../../rules-file-refusal';
import { engineRefusals } from './engine-refusals';
import { refuseEvaluatedTexts } from './evaluated-texts';
import { buildExtendedSets } from './extended-sets';
import { isRecord, type Refuse } from './refusal';
import { buildRule } from './rule-shape';
import { type RulesText, readRulesText } from './rules-text';

const FILE_KEYS = new Set(['extends', 'rules']);
/** A rule's name as the field writes one: letters and digits first, then dashes, dots and underscores too. */
const RULE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,119}$/;
/** The most refusals one reading says; a file with more is said by its first ones. */
export const MAX_REFUSALS = 100;

export type RulesFileReading = { ok: true; ruleset: Ruleset } | { ok: false; refusals: RulesFileRefusal[] };

function byLine(a: RulesFileRefusal, b: RulesFileRefusal): number {
  return (a.line ?? -1) - (b.line ?? -1);
}

function refused(refusals: RulesFileRefusal[]): RulesFileReading {
  return { ok: false, refusals: [...refusals].sort(byLine).slice(0, MAX_REFUSALS) };
}

/** The rules of a file, each made into what the engine takes. */
function buildRules(written: unknown, known: ReadonlySet<string>, refuse: Refuse): unknown {
  if (!isRecord(written)) return written;
  return Object.fromEntries(
    Object.entries(written).map(([name, rule]) => {
      if (!RULE_NAME.test(name)) refuse('rule-name', ['rules', name], name);
      if (isRecord(rule)) return [name, buildRule(rule, ['rules', name], refuse)];
      // A rule that is a switch or a grade stands for one an extended set holds.
      if (!known.has(name)) refuse('unknown-rule', ['rules', name], name);
      return [name, rule];
    }),
  );
}

function buildDefinition(file: Record<string, unknown>, refuse: Refuse): Record<string, unknown> {
  for (const key of Object.keys(file)) {
    if (!FILE_KEYS.has(key)) refuse('unknown-key', [key], key);
  }
  const extended = 'extends' in file ? buildExtendedSets(file.extends, ['extends'], refuse) : null;
  const definition: Record<string, unknown> = {};
  if (extended !== null) definition.extends = extended.sets;
  // A `rules` with nothing under it — every rule commented out — holds no rule of the file's own.
  if ('rules' in file && file.rules !== null) {
    definition.rules = buildRules(file.rules, extended?.ruleNames ?? new Set(), refuse);
  }
  return definition;
}

function readWith({ data, lineOf }: RulesText): RulesFileReading {
  if (!isRecord(data) || !Object.keys(data).some((key) => FILE_KEYS.has(key))) {
    return refused([{ reason: 'not-a-rules-file', about: null, line: 0 }]);
  }
  const refusals: RulesFileRefusal[] = [];
  const refuse: Refuse = (reason, path, about) => {
    refusals.push({ reason, about: about ?? null, line: lineOf(path) });
  };
  refuseEvaluatedTexts(data, refuse);
  const definition = buildDefinition(data, refuse);
  if (refusals.length > 0) return refused(refusals);
  try {
    return { ok: true, ruleset: new Ruleset(definition) };
  } catch (thrown) {
    return refused(engineRefusals(thrown, lineOf));
  }
}

export function readRulesFile(text: string): RulesFileReading {
  const reading = readRulesText(text);
  return reading.ok ? readWith(reading.read) : refused([reading.refusal]);
}
