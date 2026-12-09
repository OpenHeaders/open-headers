/**
 * A check's report as JSON: a text that parses, its keys in one order
 * and always there, `ok` the command's own verdict, the rules' standing
 * as one word, the rules file the check was made with (`null` for
 * none; else its name, how the check stood to it and its refusals), the
 * four counts, and every problem with the line and the column of its
 * start, its grade, its rule and its whole sentence.
 */

import { describe, expect, it } from 'vitest';
import { type SpecLintJson, specLintJson } from '../../../src/spec-lint/json-report';
import { specLintVerdict } from '../../../src/spec-lint/report';
import {
  AT_TITLE,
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
      rulesFile: null,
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
    expect(Object.keys(json)).toEqual(['file', 'ok', 'rules', 'rulesFile', 'counts', 'problems']);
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
        '  "rulesFile": null,',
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

describe('specLintJson, the rules file', () => {
  it('names a rules file whose rules checked the text, with no refusal', () => {
    const json = parsed(specLintJson(makeReport({ problems: [NO_CONTACT], rulesFile: READ_RULES_FILE })));
    expect(json.rulesFile).toEqual({ path: '.spectral.yaml', standing: 'read', refusals: [] });
    expect(json.ok).toBe(true);
  });

  it('lists the refusals of a refused rules file, each with its line from 1, its reason and its sentence, and is not ok', () => {
    const tooLarge = { reason: 'too-large', about: null, line: null } as const;
    const json = parsed(specLintJson(makeReport({ rulesFile: refusedRulesFile(tooLarge, BANANA_KEY, CALLING_GIVEN) })));
    expect(json.ok).toBe(false);
    expect(json.rules).toBe('ran');
    expect(json.rulesFile).toEqual({
      path: '.spectral.yaml',
      standing: 'refused',
      refusals: [
        { line: null, reason: 'too-large', message: 'The text is larger than a rules file may be' },
        { line: 2, reason: 'unknown-key', message: '"banana" is not a key a rules file may hold here' },
        {
          line: 5,
          reason: 'given',
          message: 'A filter in this given calls something, which a rules file may not',
        },
      ],
    });
    expect(Object.keys(json.rulesFile ?? {})).toEqual(['path', 'standing', 'refusals']);
    expect(Object.keys(json.rulesFile?.refusals[1] ?? {})).toEqual(['line', 'reason', 'message']);
  });

  it("keeps a parser's sentence whole", () => {
    const about = 'Bad indentation of a mapping entry\n  rules:\n^';
    const json = parsed(
      specLintJson(makeReport({ rulesFile: refusedRulesFile({ reason: 'unreadable', about, line: 0 }) })),
    );
    expect(json.rulesFile?.refusals).toEqual([{ line: 1, reason: 'unreadable', message: about }]);
  });

  it('says nothing was said of the rules file where the rules were not asked or brought no answer', () => {
    const unsaid = { path: RULES_FILE, standing: 'not-asked' } as const;
    for (const rules of [{ kind: 'not-asked' }, { kind: 'gave-up' }] as const) {
      const json = parsed(specLintJson(makeReport({ rules, rulesFile: unsaid })));
      expect(json.rules).toBe(rules.kind);
      expect(json.rulesFile).toEqual({ path: '.spectral.yaml', standing: 'not-asked', refusals: [] });
    }
  });
});
