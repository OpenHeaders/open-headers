/**
 * A check's lines: `file:line:column grade rule sentence` counted from
 * 1, the file alone for a problem of the whole document, no rule for a
 * problem of the app's own readers, the first line of a sentence that
 * runs over several; the line that counts them by grade and ends with
 * whose rules checked the text; and the two verdicts.
 */

import type { SpecProblem } from '@openheaders/core/spec-problems';
import { describe, expect, it } from 'vitest';
import { errorsSentence, rulesEndSentence, specProblemLines, specSummaryLine } from '../../../src/spec-lint/lines';

const TEXT = 'openapi: 3.1.0\ninfo:\n  title: Notes API\n';

function problem(
  severity: SpecProblem['severity'],
  source: SpecProblem['source'],
  message: string,
  start: number | null,
): SpecProblem {
  return { severity, source, message, place: start === null ? null : { start, end: start, line: 1 } };
}

describe('specProblemLines', () => {
  it('says a place as the line and the column of its start, both counted from 1', () => {
    expect(
      specProblemLines('notes.yaml', TEXT, [
        problem(
          'warning',
          { rule: 'info-contact' },
          'Info object must have "contact" object.',
          TEXT.indexOf('info:') + 5,
        ),
        problem('error', { rule: 'first-spot' }, 'At the start', 0),
        problem('hint', { rule: 'last-spot' }, 'At the end', TEXT.length),
      ]),
    ).toEqual([
      'notes.yaml:2:6 warning info-contact Info object must have "contact" object.',
      'notes.yaml:1:1 error first-spot At the start',
      'notes.yaml:4:1 hint last-spot At the end',
    ]);
  });

  it('counts a column inside its own line where the lines end with a carriage return too', () => {
    const text = TEXT.replaceAll('\n', '\r\n');
    expect(
      specProblemLines('notes.yaml', text, [problem('warning', { rule: 'title' }, 'A title', text.indexOf('title'))]),
    ).toEqual(['notes.yaml:3:3 warning title A title']);
  });

  it('gives a problem of the whole document the file alone, and a problem of the readers no rule', () => {
    expect(
      specProblemLines('specs/notes.yaml', TEXT, [
        problem('error', 'document', 'Not a recognized OpenAPI document.', null),
        problem('error', 'text', 'Missing closing "quote', 15),
        problem('warning', { rule: 'oas3-api-servers' }, 'OpenAPI "servers" must be present.', null),
      ]),
    ).toEqual([
      'specs/notes.yaml error Not a recognized OpenAPI document.',
      'specs/notes.yaml:2:1 error Missing closing "quote',
      'specs/notes.yaml warning oas3-api-servers OpenAPI "servers" must be present.',
    ]);
  });

  it('keeps the first line of a sentence that runs over several', () => {
    expect(
      specProblemLines('notes.yaml', TEXT, [
        problem('error', 'text', 'Missing closing "quote at line 3, column 1:\n\n  title: "Notes\n\n^\n', 28),
      ]),
    ).toEqual(['notes.yaml:3:8 error Missing closing "quote at line 3, column 1:']);
  });

  it('holds a line for every problem, in the order given', () => {
    expect(specProblemLines('notes.yaml', TEXT, [])).toEqual([]);
    const lines = specProblemLines('notes.yaml', TEXT, [
      problem('hint', { rule: 'b' }, 'Second in the text', 20),
      problem('hint', { rule: 'a' }, 'First in the text', 3),
    ]);
    expect(lines.map((line) => line.split(' ')[2])).toEqual(['b', 'a']);
  });
});

describe('specSummaryLine', () => {
  const of = (severity: SpecProblem['severity']): SpecProblem => problem(severity, 'document', 'x', null);

  it('says a file with no problem has none', () => {
    expect(specSummaryLine('notes.yaml', [], null)).toBe('notes.yaml — no problems');
  });

  it('counts the problems by grade, gravest first, and names no grade that has none', () => {
    expect(
      specSummaryLine(
        'notes.yaml',
        [of('hint'), of('warning'), of('error'), of('hint'), of('information'), of('error'), of('information')],
        null,
      ),
    ).toBe('notes.yaml — 2 errors · 1 warning · 2 information · 2 hints');
    expect(specSummaryLine('notes.yaml', [of('warning'), of('warning'), of('hint')], null)).toBe(
      'notes.yaml — 2 warnings · 1 hint',
    );
    expect(specSummaryLine('notes.yaml', [of('error'), of('information')], null)).toBe(
      'notes.yaml — 1 error · 1 information',
    );
  });

  it('ends with whose rules checked the text, after the count and after no problems', () => {
    expect(specSummaryLine('notes.yaml', [of('error'), of('warning')], 'built-in rules')).toBe(
      'notes.yaml — 1 error · 1 warning · built-in rules',
    );
    expect(specSummaryLine('notes.yaml', [], 'rules file .spectral.yaml')).toBe(
      'notes.yaml — no problems · rules file .spectral.yaml',
    );
  });
});

describe('the verdicts', () => {
  it('counts the errors of a file', () => {
    expect(errorsSentence('notes.yaml', 1)).toBe('1 error in notes.yaml');
    expect(errorsSentence('notes.yaml', 12)).toBe('12 errors in notes.yaml');
  });

  it('says the rules were given up with the time they had, and a failure in its first line', () => {
    expect(rulesEndSentence({ kind: 'gave-up' }, 60_000)).toBe('the rules did not finish on this text in 60 s');
    expect(rulesEndSentence({ kind: 'failed', error: "The rules' process ended without an answer." }, 60_000)).toBe(
      "the rules could not run: The rules' process ended without an answer.",
    );
    expect(rulesEndSentence({ kind: 'failed', error: 'Out of memory\n    at lint (engine.js:1:1)' }, 60_000)).toBe(
      'the rules could not run: Out of memory',
    );
  });
});
