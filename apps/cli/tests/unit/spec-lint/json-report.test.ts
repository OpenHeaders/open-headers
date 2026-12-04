/**
 * A check's report as JSON: a text that parses, its keys in one order
 * and always there, `ok` the command's own verdict, the rules' standing
 * as one word, the four counts, and every problem with the line and the
 * column of its start, its grade, its rule and its whole sentence.
 */

import { describe, expect, it } from 'vitest';
import { type SpecLintJson, specLintJson } from '../../../src/spec-lint/json-report';
import { specLintVerdict } from '../../../src/spec-lint/report';
import { AT_TITLE, BAD_TITLE, makeProblem, makeReport, NO_CONTACT } from './report-fixture';

function parsed(text: string): SpecLintJson {
  return JSON.parse(text);
}

describe('specLintJson', () => {
  it('holds the file, the verdict, the rules, the counts and every problem, in that order', () => {
    const json = parsed(specLintJson(makeReport({ problems: [NO_CONTACT, BAD_TITLE] })));
    expect(json).toEqual({
      file: 'notes.yaml',
      ok: false,
      rules: 'ran',
      counts: { error: 1, warning: 1, information: 0, hint: 0 },
      problems: [
        {
          line: 2,
          column: 6,
          grade: 'warning',
          rule: 'info-contact',
          message: 'Info object must have "contact" object.',
        },
        { line: 3, column: 3, grade: 'error', rule: 'title-case', message: 'A title is written <In Title Case>.' },
      ],
    });
    expect(Object.keys(json)).toEqual(['file', 'ok', 'rules', 'counts', 'problems']);
    expect(Object.keys(json.counts)).toEqual(['error', 'warning', 'information', 'hint']);
    expect(Object.keys(json.problems[0])).toEqual(['line', 'column', 'grade', 'rule', 'message']);
  });

  it('is indented by two spaces, one key a line', () => {
    expect(specLintJson(makeReport())).toBe(
      [
        '{',
        '  "file": "notes.yaml",',
        '  "ok": true,',
        '  "rules": "ran",',
        '  "counts": {',
        '    "error": 0,',
        '    "warning": 0,',
        '    "information": 0,',
        '    "hint": 0',
        '  },',
        '  "problems": []',
        '}',
      ].join('\n'),
    );
  });

  it('keeps every key of a problem: no line and no column for the whole document, no rule for a reader', () => {
    const { problems } = parsed(
      specLintJson(
        makeReport({
          problems: [
            makeProblem('error', 'document', 'Not a recognized OpenAPI document.', null),
            makeProblem('error', 'text', 'Missing closing "quote', AT_TITLE),
            makeProblem('hint', { rule: 'oas3-api-servers' }, 'OpenAPI "servers" must be present.', null),
          ],
        }),
      ),
    );
    expect(problems).toEqual([
      { line: null, column: null, grade: 'error', rule: null, message: 'Not a recognized OpenAPI document.' },
      { line: 3, column: 3, grade: 'error', rule: null, message: 'Missing closing "quote' },
      {
        line: null,
        column: null,
        grade: 'hint',
        rule: 'oas3-api-servers',
        message: 'OpenAPI "servers" must be present.',
      },
    ]);
  });

  it('keeps a sentence whole where it runs over lines', () => {
    const message = 'Missing closing "quote at line 3, column 1:\n\n  title: "Notes\n\n^\n';
    const json = parsed(specLintJson(makeReport({ problems: [makeProblem('error', 'text', message, AT_TITLE)] })));
    expect(json.problems[0].message).toBe(message);
  });

  it('says how the rules stand as one word', () => {
    const rulesOf = (rules: Parameters<typeof makeReport>[0]) => parsed(specLintJson(makeReport(rules))).rules;
    expect(rulesOf({ rules: { kind: 'ran' } })).toBe('ran');
    expect(rulesOf({ rules: { kind: 'not-asked' } })).toBe('not-asked');
    expect(rulesOf({ rules: { kind: 'gave-up' } })).toBe('gave-up');
    expect(rulesOf({ rules: { kind: 'failed', error: 'Out of memory' } })).toBe('failed');
  });

  it("says ok exactly where the command's verdict has no sentence", () => {
    const reports = [
      makeReport(),
      makeReport({ problems: [NO_CONTACT] }),
      makeReport({ problems: [NO_CONTACT, BAD_TITLE] }),
      makeReport({ problems: [BAD_TITLE], rules: { kind: 'not-asked' } }),
      makeReport({ rules: { kind: 'gave-up' } }),
      makeReport({ problems: [NO_CONTACT], rules: { kind: 'failed', error: 'Out of memory' } }),
    ];
    expect(reports.map((report) => parsed(specLintJson(report)).ok)).toEqual([true, true, false, false, false, false]);
    for (const report of reports) {
      expect(parsed(specLintJson(report)).ok).toBe(specLintVerdict(report) === null);
    }
  });

  it('counts what it lists where the rules brought no answer', () => {
    const json = parsed(specLintJson(makeReport({ problems: [NO_CONTACT], rules: { kind: 'gave-up' } })));
    expect(json.counts).toEqual({ error: 0, warning: 1, information: 0, hint: 0 });
    expect(json.problems).toHaveLength(1);
  });
});
