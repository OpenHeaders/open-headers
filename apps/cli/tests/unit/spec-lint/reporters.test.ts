/**
 * A check's report in the format asked for: the human lines with the
 * line that counts them and says whose rules checked the text, a
 * refused rules file's refusals above the findings, and no counting
 * line where the rules brought no answer; one JSON document; one JUnit
 * document.
 */

import { describe, expect, it } from 'vitest';
import { specLintJson } from '../../../src/spec-lint/json-report';
import { specLintJUnit } from '../../../src/spec-lint/junit-report';
import { specLintReportLines, specLintSummaryLine } from '../../../src/spec-lint/reporters';
import {
  BAD_TITLE,
  BANANA_KEY,
  CALLING_GIVEN,
  makeReport,
  NO_CONTACT,
  READ_RULES_FILE,
  RULES_FILE,
  refusedRulesFile,
} from './report-fixture';

describe('specLintReportLines', () => {
  const report = makeReport({ problems: [NO_CONTACT, BAD_TITLE] });

  it('says the human report as one line a problem and the line that counts them', () => {
    expect(specLintReportLines('human', report)).toEqual([
      'notes.yaml:2:6 warning info-contact Info object must have "contact" object.',
      'notes.yaml:3:3 error title-case A title is written <In Title Case>.',
      'notes.yaml — 1 error · 1 warning · built-in rules',
    ]);
    expect(specLintReportLines('human', makeReport())).toEqual(['notes.yaml — no problems · built-in rules']);
  });

  it('says whose rules checked the text on every counting line, and nothing of rules where none did', () => {
    expect(specLintReportLines('human', makeReport({ problems: [BAD_TITLE], rulesFile: READ_RULES_FILE }))).toEqual([
      'notes.yaml:3:3 error title-case A title is written <In Title Case>.',
      'notes.yaml — 1 error · rules file .spectral.yaml',
    ]);
    expect(specLintReportLines('human', makeReport({ problems: [BAD_TITLE], rules: { kind: 'not-asked' } }))).toEqual([
      'notes.yaml:3:3 error title-case A title is written <In Title Case>.',
      'notes.yaml — 1 error',
    ]);
    expect(
      specLintReportLines(
        'human',
        makeReport({ rules: { kind: 'not-asked' }, rulesFile: { path: RULES_FILE, standing: 'not-asked' } }),
      ),
    ).toEqual(['notes.yaml — no problems']);
  });

  it("lists a refused rules file's refusals first, the built-in rules' findings under them", () => {
    const refused = makeReport({ problems: [NO_CONTACT], rulesFile: refusedRulesFile(BANANA_KEY, CALLING_GIVEN) });
    expect(specLintReportLines('human', refused)).toEqual([
      '.spectral.yaml:2 refused "banana" is not a key a rules file may hold here',
      '.spectral.yaml:5 refused A filter in this given calls something, which a rules file may not',
      'notes.yaml:2:6 warning info-contact Info object must have "contact" object.',
      'notes.yaml — 1 warning · built-in rules, rules file refused',
    ]);
  });

  it('counts nothing in the human report where the rules brought no answer', () => {
    expect(specLintReportLines('human', makeReport({ problems: [NO_CONTACT], rules: { kind: 'gave-up' } }))).toEqual([
      'notes.yaml:2:6 warning info-contact Info object must have "contact" object.',
    ]);
    expect(specLintReportLines('human', makeReport({ rules: { kind: 'failed', error: 'Out of memory' } }))).toEqual([]);
  });

  it('says the json and the junit reports as one document each', () => {
    expect(specLintReportLines('json', report)).toEqual([specLintJson(report)]);
    expect(specLintReportLines('junit', report)).toEqual([specLintJUnit(report)]);
  });
});

describe('specLintSummaryLine', () => {
  it("is the human report's last line", () => {
    for (const report of [
      makeReport({ problems: [NO_CONTACT] }),
      makeReport({ problems: [BAD_TITLE], rulesFile: READ_RULES_FILE }),
      makeReport({ rulesFile: refusedRulesFile(BANANA_KEY) }),
    ]) {
      expect(specLintReportLines('human', report).at(-1)).toBe(specLintSummaryLine(report));
    }
  });
});
