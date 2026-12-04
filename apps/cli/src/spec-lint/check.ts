/**
 * A spec's text checked as its tab checks it (the specs UX plan, the
 * frame of `oh spec lint`): the app's own readers first, then the rules,
 * asked only of a text that reads and of a format that has rules. The
 * problems come back in the tab's order — the readers', then the rules'
 * findings by place — without the spots a generated collection would
 * not keep, which are no part of a check where the rules run.
 *
 * The rules are asked with the rules file the check is made with, as
 * text, or with none: the built-in rules alone. How the check stood to
 * that file comes back beside the problems, under the name a report
 * gives the file. A word on a rules file that was not handed, or none
 * on one that was, is no answer to this ask: a report must never say
 * other rules checked a text than the ones that did.
 *
 * The rules may bring no answer: they did not finish in the time they
 * are given, or could not run. The readers' problems are still listed,
 * and how the rules ended is said beside them — the text cannot be
 * called clean on the readers' word alone.
 */

import {
  readSpecProblems,
  type SpecProblem,
  specTextReads,
  withoutCollectionNotes,
} from '@openheaders/core/spec-problems';
import type { SpecFormat } from '@openheaders/core/types';
import type { RuledFormat } from '@openheaders/spec-rules/finding';
import type { RulesProcessCheckOutcome, RulesProcessEnd } from '@openheaders/spec-rules/node/rules-process-client';
import { ruledFormatOf, ruleProblems } from '@openheaders/spec-rules/rule-problems';
import type { RulesFileRefusal, RulesFileStanding } from '@openheaders/spec-rules/rules-file-refusal';
import type { CheckRulesFile } from './rules-file';

/** The rules asked of a text that reads, with a rules file as text or none. */
export type RulesAsk = (text: string, format: RuledFormat, rules: string | null) => Promise<RulesProcessCheckOutcome>;

/**
 * How the rules stand to a check: not asked (a text that does not read,
 * a format that has none), asked and answered, or asked and ended
 * without an answer.
 */
export type RulesStanding = { kind: 'not-asked' } | { kind: 'ran' } | RulesProcessEnd;

/**
 * How a check stood to the rules file it was made with: its rules
 * checked the text (`read`); it was refused, each reason on its line,
 * and the built-in rules checked the text in its place (`refused`); or
 * the rules said nothing of it (`not-asked`) — they were not asked, or
 * brought no answer.
 */
export type CheckedRulesFile =
  | { path: string; standing: 'read' }
  | { path: string; standing: 'refused'; refusals: RulesFileRefusal[] }
  | { path: string; standing: 'not-asked' };

export interface SpecCheck {
  problems: SpecProblem[];
  rules: RulesStanding;
  /** `null` where the check was made with no rules file. */
  rulesFile: CheckedRulesFile | null;
}

export const RULES_ANSWERED_ANOTHER_ASK = "The rules' answer is not of the rules file they were asked with.";

export function rulesBroughtNoAnswer(rules: RulesStanding): rules is RulesProcessEnd {
  return rules.kind === 'gave-up' || rules.kind === 'failed';
}

type SaidOfRulesFile = { answersTheAsk: true; rulesFile: CheckedRulesFile | null } | { answersTheAsk: false };

/** The rules' word on a rules file, read against the file they were handed. */
function saidOfRulesFile(handed: CheckRulesFile | null, said: RulesFileStanding): SaidOfRulesFile {
  if (handed === null) {
    return said.kind === 'none' ? { answersTheAsk: true, rulesFile: null } : { answersTheAsk: false };
  }
  switch (said.kind) {
    case 'read':
      return { answersTheAsk: true, rulesFile: { path: handed.path, standing: 'read' } };
    case 'refused':
      return { answersTheAsk: true, rulesFile: { path: handed.path, standing: 'refused', refusals: said.refusals } };
    case 'none':
      return { answersTheAsk: false };
  }
}

/**
 * @param rulesFile the rules file the check is made with; `null` for the built-in rules alone
 */
export async function checkSpecText(
  text: string,
  format: SpecFormat,
  rulesFile: CheckRulesFile | null,
  askRules: RulesAsk,
): Promise<SpecCheck> {
  const read = readSpecProblems(text, format);
  const ruled = ruledFormatOf(format);
  const unsaid: CheckedRulesFile | null = rulesFile === null ? null : { path: rulesFile.path, standing: 'not-asked' };
  if (ruled === null || !specTextReads(read))
    return { problems: read, rules: { kind: 'not-asked' }, rulesFile: unsaid };

  const outcome = await askRules(text, ruled, rulesFile?.text ?? null);
  const own = withoutCollectionNotes(read);
  if (outcome.kind !== 'findings') return { problems: own, rules: outcome, rulesFile: unsaid };

  const said = saidOfRulesFile(rulesFile, outcome.rulesFile);
  if (!said.answersTheAsk) {
    return { problems: own, rules: { kind: 'failed', error: RULES_ANSWERED_ANOTHER_ASK }, rulesFile: unsaid };
  }
  return {
    problems: [...own, ...ruleProblems(text, outcome.findings)],
    rules: { kind: 'ran' },
    rulesFile: said.rulesFile,
  };
}
