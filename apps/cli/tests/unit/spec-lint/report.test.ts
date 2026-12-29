/**
 * The one judgement of a check: no sentence where it ends well —
 * nothing found, or nothing graver than a warning; the count of the
 * error-grade problems where there is one; a rules file that was
 * refused before the errors; and rules that brought no answer before
 * either, in the time the report says they were given.
 */

import { describe, expect, it } from 'vitest';
import { specLintVerdict } from '../../../src/spec-lint/report';
import {
  BAD_TITLE,
  BANANA_KEY,
  CALLING_GIVEN,
  makeProblem,
  makeReport,
  NO_CONTACT,
  READ_RULES_FILE,
  RULES_FILE,
  refusedRulesFile,
} from './report-fixture';

describe('specLintVerdict', () => {
  it('has no sentence for a check that ends well', () => {
    expect(specLintVerdict(makeReport())).toBeNull();
    expect(
      specLintVerdict(makeReport({ problems: [NO_CONTACT, makeProblem('information', 'document', 'A note', null)] })),
    ).toBeNull();
    expect(specLintVerdict(makeReport({ rules: { kind: 'not-asked' } }))).toBeNull();
  });

  it('counts the error-grade problems of the file', () => {
    expect(specLintVerdict(makeReport({ problems: [NO_CONTACT, BAD_TITLE] }))).toBe('1 error in notes.yaml');
    expect(specLintVerdict(makeReport({ file: 'specs/api.json', problems: [BAD_TITLE, BAD_TITLE] }))).toBe(
      '2 errors in specs/api.json',
    );
    expect(specLintVerdict(makeReport({ problems: [BAD_TITLE], rules: { kind: 'not-asked' } }))).toBe(
      '1 error in notes.yaml',
    );
  });

  it('says rules that brought no answer, with no error and before one', () => {
    expect(specLintVerdict(makeReport({ rules: { kind: 'gave-up' } }))).toBe(
      'the rules did not finish on this text in 60 s',
    );
    expect(specLintVerdict(makeReport({ rules: { kind: 'gave-up' }, rulesGiveUpAfterMs: 5_000 }))).toBe(
      'the rules did not finish on this text in 5 s',
    );
    expect(
      specLintVerdict(makeReport({ problems: [BAD_TITLE], rules: { kind: 'failed', error: 'Out of memory\nmore' } })),
    ).toBe('the rules could not run: Out of memory');
  });

  it('fails a check whose rules file was refused, with no error and before one', () => {
    const refused = refusedRulesFile(BANANA_KEY, CALLING_GIVEN);
    expect(specLintVerdict(makeReport({ rulesFile: refused }))).toBe(
      'the spec rules .spectral.yaml were refused (2 reasons)',
    );
    expect(specLintVerdict(makeReport({ problems: [NO_CONTACT, BAD_TITLE], rulesFile: refused }))).toBe(
      'the spec rules .spectral.yaml were refused (2 reasons)',
    );
  });

  it('has no sentence of its own for a rules file whose rules checked the text, or of which nothing was said', () => {
    expect(specLintVerdict(makeReport({ problems: [NO_CONTACT], rulesFile: READ_RULES_FILE }))).toBeNull();
    expect(specLintVerdict(makeReport({ problems: [BAD_TITLE], rulesFile: READ_RULES_FILE }))).toBe(
      '1 error in notes.yaml',
    );
    const unsaid = { path: RULES_FILE, standing: 'not-asked' } as const;
    expect(specLintVerdict(makeReport({ rules: { kind: 'not-asked' }, rulesFile: unsaid }))).toBeNull();
    expect(specLintVerdict(makeReport({ rules: { kind: 'gave-up' }, rulesFile: unsaid }))).toBe(
      'the rules did not finish on this text in 60 s',
    );
  });
});
