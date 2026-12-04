/**
 * A rules file's refusals as the problems of its text — the one shape a
 * strip counts, a list's rows and the underlines in the text are drawn
 * from, so the rules file's tab draws a refusal as a spec's tab draws a
 * problem. Every refusal is an error: a refused rules file is not used.
 *
 * A text that does not read is its own reader's problem; every other
 * refusal is of a text that reads and is no sound rules file.
 */

import type { SpecProblem } from '@openheaders/core/spec-problems';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type { RulesFileRefusalRow } from './rules-file-refusal-rows';
import { rulesFileRefusalSentence } from './rules-file-refusal-sentence';

export function rulesFileProblems(t: Translate, rows: readonly RulesFileRefusalRow[]): SpecProblem[] {
  return rows.map((row) => ({
    severity: 'error',
    source: row.reason === 'unreadable' ? 'text' : 'document',
    message: rulesFileRefusalSentence(t, row.reason, row.about),
    place: row.place,
  }));
}
