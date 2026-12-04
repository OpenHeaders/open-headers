/**
 * A check's report in the format asked for: the human lines with the
 * line that counts them, and without it where the rules brought no
 * answer; one JSON document; one JUnit document.
 */

import { describe, expect, it } from 'vitest';
import { specLintJson } from '../../../src/spec-lint/json-report';
import { specLintJUnit } from '../../../src/spec-lint/junit-report';
import { specLintReportLines } from '../../../src/spec-lint/reporters';
import { BAD_TITLE, makeReport, NO_CONTACT } from './report-fixture';

describe('specLintReportLines', () => {
  const report = makeReport({ problems: [NO_CONTACT, BAD_TITLE] });

  it('says the human report as one line a problem and the line that counts them', () => {
    expect(specLintReportLines('human', report)).toEqual([
      'notes.yaml:2:6 warning info-contact Info object must have "contact" object.',
      'notes.yaml:3:3 error title-case A title is written <In Title Case>.',
      'notes.yaml — 1 error · 1 warning',
    ]);
    expect(specLintReportLines('human', makeReport())).toEqual(['notes.yaml — no problems']);
    expect(specLintReportLines('human', makeReport({ problems: [BAD_TITLE], rules: { kind: 'not-asked' } }))).toEqual([
      'notes.yaml:3:3 error title-case A title is written <In Title Case>.',
      'notes.yaml — 1 error',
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
