/**
 * What a check's lines say of its rules file (the specs UX plan, the
 * rulings of S5d and S5d4): whose rules checked the text, as the line
 * that counts the problems ends — the built-in rules, the rules file's,
 * or the built-in ones because the rules file was refused, as the
 * strip of a spec's tab says it; one line a refusal,
 * `rules-file:line refused sentence`, the line counted from 1 and left
 * out for a refusal of the whole text; and the verdict of a check whose
 * rules file was refused.
 *
 * A refusal's sentence keeps its first line, as a problem's does.
 */

import type { RulesFileRefusal } from '@openheaders/spec-rules/rules-file-refusal';
import type { CheckedRulesFile, RulesStanding } from './check';
import { firstLine } from './lines';
import { rulesFileRefusalSentence } from './rules-file-refusal-sentence';

const BUILT_IN_RULES = 'built-in rules';

/** Whose rules checked a text; `null` where none did — they were not asked, or brought no answer. */
export function whoseRulesChecked(rules: RulesStanding, rulesFile: CheckedRulesFile | null): string | null {
  if (rules.kind !== 'ran') return null;
  if (rulesFile === null) return BUILT_IN_RULES;
  switch (rulesFile.standing) {
    case 'read':
      return `spec rules ${rulesFile.path}`;
    case 'refused':
      return `${BUILT_IN_RULES}, spec rules refused`;
    case 'not-asked':
      return null;
  }
}

/** The line of one refusal of the rules file a report names `rulesFile`. */
export function rulesFileRefusalLine(rulesFile: string, refusal: RulesFileRefusal): string {
  const sentence = firstLine(rulesFileRefusalSentence(refusal.reason, refusal.about));
  return refusal.line === null
    ? `${rulesFile} refused ${sentence}`
    : `${rulesFile}:${refusal.line + 1} refused ${sentence}`;
}

/** One line a refusal, in the order given; none for a rules file that was not refused. */
export function rulesFileRefusalLines(rulesFile: CheckedRulesFile | null): string[] {
  if (rulesFile?.standing !== 'refused') return [];
  return rulesFile.refusals.map((refusal) => rulesFileRefusalLine(rulesFile.path, refusal));
}

/** The verdict of a check whose rules file was refused. */
export function rulesFileRefusedSentence(rulesFile: string, refusals: number): string {
  return `the spec rules ${rulesFile} were refused (${refusals} ${refusals === 1 ? 'reason' : 'reasons'})`;
}
