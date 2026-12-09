/**
 * What a check's lines say of its rules file: whose rules checked the
 * text — the built-in ones, the rules file's, the built-in ones because
 * the rules file was refused, and nothing where no rules checked it; a
 * refusal's line with its line counted from 1, and without one for a
 * refusal of the whole text; and the verdict of a refused rules file.
 */

import { describe, expect, it } from 'vitest';
import {
  rulesFileRefusalLine,
  rulesFileRefusalLines,
  rulesFileRefusedSentence,
  whoseRulesChecked,
} from '../../../src/spec-lint/rules-file-lines';
import { BANANA_KEY, CALLING_GIVEN, READ_RULES_FILE, RULES_FILE, refusedRulesFile } from './report-fixture';

describe('whoseRulesChecked', () => {
  it('says the built-in rules where the check was made with no rules file', () => {
    expect(whoseRulesChecked({ kind: 'ran' }, null)).toBe('built-in rules');
  });

  it("says the rules file's where its rules checked the text, by the name a report gives it", () => {
    expect(whoseRulesChecked({ kind: 'ran' }, READ_RULES_FILE)).toBe('rules file .spectral.yaml');
    expect(whoseRulesChecked({ kind: 'ran' }, { path: '../house/rules.yaml', standing: 'read' })).toBe(
      'rules file ../house/rules.yaml',
    );
  });

  it('says the built-in rules checked the text where the rules file was refused, never the rules file', () => {
    expect(whoseRulesChecked({ kind: 'ran' }, refusedRulesFile(BANANA_KEY))).toBe('built-in rules, rules file refused');
  });

  it('says nothing where no rules checked the text', () => {
    const unsaid = { path: RULES_FILE, standing: 'not-asked' } as const;
    expect(whoseRulesChecked({ kind: 'not-asked' }, null)).toBeNull();
    expect(whoseRulesChecked({ kind: 'not-asked' }, unsaid)).toBeNull();
    expect(whoseRulesChecked({ kind: 'gave-up' }, unsaid)).toBeNull();
    expect(whoseRulesChecked({ kind: 'failed', error: 'Out of memory' }, null)).toBeNull();
    expect(whoseRulesChecked({ kind: 'ran' }, unsaid)).toBeNull();
  });
});

describe("a rules file's refusal lines", () => {
  it('says a refusal as the rules file, its line counted from 1, and its sentence', () => {
    expect(rulesFileRefusalLine('.spectral.yaml', BANANA_KEY)).toBe(
      '.spectral.yaml:2 refused "banana" is not a key a rules file may hold here',
    );
    expect(rulesFileRefusalLine('../house/rules.yaml', CALLING_GIVEN)).toBe(
      '../house/rules.yaml:5 refused A filter in this given calls something, which a rules file may not',
    );
  });

  it('gives a refusal of the whole text the rules file alone', () => {
    expect(rulesFileRefusalLine('.spectral.yaml', { reason: 'too-large', about: null, line: null })).toBe(
      '.spectral.yaml refused The text is larger than a rules file may be',
    );
  });

  it("keeps the first line of a parser's sentence that runs over several", () => {
    expect(
      rulesFileRefusalLine('.spectral.yaml', { reason: 'unreadable', about: 'Bad indentation\n  rules:\n^', line: 0 }),
    ).toBe('.spectral.yaml:1 refused Bad indentation');
  });

  it('holds a line for every refusal of a refused file, in the order given, and none for any other', () => {
    expect(rulesFileRefusalLines(refusedRulesFile(CALLING_GIVEN, BANANA_KEY))).toEqual([
      '.spectral.yaml:5 refused A filter in this given calls something, which a rules file may not',
      '.spectral.yaml:2 refused "banana" is not a key a rules file may hold here',
    ]);
    expect(rulesFileRefusalLines(READ_RULES_FILE)).toEqual([]);
    expect(rulesFileRefusalLines({ path: RULES_FILE, standing: 'not-asked' })).toEqual([]);
    expect(rulesFileRefusalLines(null)).toEqual([]);
  });
});

describe('the verdict of a refused rules file', () => {
  it('names the file and counts its reasons', () => {
    expect(rulesFileRefusedSentence('.spectral.yaml', 1)).toBe('the rules file .spectral.yaml was refused (1 reason)');
    expect(rulesFileRefusedSentence('../house/rules.yaml', 3)).toBe(
      'the rules file ../house/rules.yaml was refused (3 reasons)',
    );
  });
});
