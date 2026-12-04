/**
 * A spec's text checked as its tab checks it (the specs UX plan, the
 * frame of `oh spec lint`): the app's own readers first, then the rules,
 * asked only of a text that reads and of a format that has rules. The
 * problems come back in the tab's order — the readers', then the rules'
 * findings by place — without the spots a generated collection would
 * not keep, which are no part of a check where the rules run.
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

/** The built-in rules asked of a text that reads. */
export type RulesAsk = (text: string, format: RuledFormat) => Promise<RulesProcessCheckOutcome>;

/**
 * How the rules stand to a check: not asked (a text that does not read,
 * a format that has none), asked and answered, or asked and ended
 * without an answer.
 */
export type RulesStanding = { kind: 'not-asked' } | { kind: 'ran' } | RulesProcessEnd;

export interface SpecCheck {
  problems: SpecProblem[];
  rules: RulesStanding;
}

export function rulesBroughtNoAnswer(rules: RulesStanding): rules is RulesProcessEnd {
  return rules.kind === 'gave-up' || rules.kind === 'failed';
}

export async function checkSpecText(text: string, format: SpecFormat, askRules: RulesAsk): Promise<SpecCheck> {
  const read = readSpecProblems(text, format);
  const ruled = ruledFormatOf(format);
  if (ruled === null || !specTextReads(read)) return { problems: read, rules: { kind: 'not-asked' } };

  const outcome = await askRules(text, ruled);
  const own = withoutCollectionNotes(read);
  return outcome.kind === 'findings'
    ? { problems: [...own, ...ruleProblems(text, outcome.findings)], rules: { kind: 'ran' } }
    : { problems: own, rules: outcome };
}
