/**
 * A check's report for the reporters' suites: a three-line text, a
 * problem at an offset of it, and a report of rules that answered in
 * 1.25 s with no rules file, changed by what a case names; and a rules
 * file as a check stood to it, read or refused.
 */

import type { SpecProblem } from '@openheaders/core/spec-problems';
import type { RulesFileRefusal } from '@openheaders/spec-rules/rules-file-refusal';
import type { CheckedRulesFile } from '../../../src/spec-lint/check';
import type { SpecLintReport } from '../../../src/spec-lint/report';

export const TEXT = 'openapi: 3.1.0\ninfo:\n  title: Notes API\n';

/** The offset of `2:6`, the end of the `info:` line. */
export const AT_INFO = TEXT.indexOf('info:') + 5;

/** The offset of `3:3`, the `title` key. */
export const AT_TITLE = TEXT.indexOf('title');

export function makeProblem(
  severity: SpecProblem['severity'],
  source: SpecProblem['source'],
  message: string,
  start: number | null,
): SpecProblem {
  return { severity, source, message, place: start === null ? null : { start, end: start, line: 1 } };
}

export const NO_CONTACT = makeProblem(
  'warning',
  { rule: 'info-contact' },
  'Info object must have "contact" object.',
  AT_INFO,
);

export const BAD_TITLE = makeProblem('error', { rule: 'title-case' }, 'A title is written <In Title Case>.', AT_TITLE);

export const RULES_FILE = '.spectral.yaml';

/** A key a rules file may not hold, on the file's second line. */
export const BANANA_KEY: RulesFileRefusal = { reason: 'unknown-key', about: 'banana', line: 1 };

/** A `given` that calls, on the file's fifth line. */
export const CALLING_GIVEN: RulesFileRefusal = { reason: 'given', about: 'call', line: 4 };

export const READ_RULES_FILE: CheckedRulesFile = { path: RULES_FILE, standing: 'read' };

export function refusedRulesFile(...refusals: RulesFileRefusal[]): CheckedRulesFile {
  return { path: RULES_FILE, standing: 'refused', refusals };
}

export function makeReport(overrides: Partial<SpecLintReport> = {}): SpecLintReport {
  return {
    file: 'notes.yaml',
    text: TEXT,
    problems: [],
    rules: { kind: 'ran' },
    rulesFile: null,
    rulesGiveUpAfterMs: 60_000,
    startedAt: 1_753_000_000_000,
    durationMs: 1_250,
    ...overrides,
  };
}
