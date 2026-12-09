/**
 * Why a rules file is refused, said to a person — every reason of the
 * rules' closed list has a sentence; a key or a name is quoted in it;
 * the parser's and the engine's own sentences are shown as they came;
 * each of a `given`'s finer reasons has a sentence of its own, held to
 * the reader's own list, and a word the page does not know falls back to
 * the plain one; a reason that names nothing is said without a name; a
 * refusal becomes an error among a text's problems, on its place.
 */

import { DEFAULT_LOCALE, getTranslator } from '@openheaders/i18n';
import { GIVEN_FAULTS } from '@openheaders/spec-rules/engine/rules-file/given/fault';
import { RULES_FILE_REFUSALS, type RulesFileRefusalReason } from '@openheaders/spec-rules/rules-file-refusal';
import { rulesFileProblems } from '@openheaders/ui/workbench/components/specs/rules-file/rules-file-problems';
import { rulesFileRefusalSentence } from '@openheaders/ui/workbench/components/specs/rules-file/rules-file-refusal-sentence';
import { describe, expect, it } from 'vitest';

const t = getTranslator(DEFAULT_LOCALE);
const say = (reason: RulesFileRefusalReason, about: string | null = null) => rulesFileRefusalSentence(t, reason, about);

const PLAIN_GIVEN = 'This given is not one a rules file may write';

describe('a refusal’s sentence', () => {
  it('has a sentence for every reason, with and without what it is about, and never a key', () => {
    for (const reason of RULES_FILE_REFUSALS) {
      for (const sentence of [say(reason), say(reason, 'checkOwner')]) {
        expect(sentence).not.toBe('');
        expect(sentence).not.toContain('workbench.');
      }
    }
  });

  it('says a refusal of the whole text', () => {
    expect(say('too-large')).toBe('The text is larger than a rules file may be');
    expect(say('not-a-rules-file')).toBe('This is not a rules file: it holds neither rules nor extends');
  });

  it('quotes the key or the name a refusal is about', () => {
    expect(say('unknown-key', 'functions')).toBe('“functions” is not a key a rules file may hold here');
    expect(say('unknown-set', 'payments:house')).toBe('“payments:house” is not a built-in set');
    expect(say('rule-name', 'no spaces')).toBe('“no spaces” is not a name a rule may have');
    expect(say('unknown-rule', 'operation-tagz')).toBe('No set this file extends holds a rule named “operation-tagz”');
    expect(say('unknown-function', 'checkOwner')).toBe('“checkOwner” is not one of the rules’ functions');
  });

  it('says a reason that names nothing without a name', () => {
    expect(say('unknown-set')).toBe('This is not the name of a built-in set');
    expect(say('unknown-function')).toBe('This rule names no function');
    expect(say('unknown-key')).toBe('A rules file may not hold this');
    expect(say('rule-name')).toBe('A rules file may not hold this');
    expect(say('unknown-rule')).toBe('A rules file may not hold this');
  });

  it('shows the parser’s and the engine’s own sentences as they came, and its own where none came', () => {
    expect(say('unreadable', 'Nested mappings are not allowed in compact mappings')).toBe(
      'Nested mappings are not allowed in compact mappings',
    );
    expect(say('unreadable')).toBe('The text does not read as YAML or JSON');
    expect(say('engine', 'the rule must have at least one "then"')).toBe('the rule must have at least one "then"');
    expect(say('engine')).toBe('The rules engine refused this file');
  });

  it('names the mark a text may not hold, and says a field is no path', () => {
    expect(say('evaluated-text')).toBe('A rules file may not hold #{{ in a text');
    expect(say('field-as-path')).toBe('A field is a name here, not a path that starts with $');
  });

  it('gives each of the reader’s reasons for a given a sentence of its own', () => {
    const sentences = GIVEN_FAULTS.map((fault) => say('given', fault));
    expect(new Set(sentences).size).toBe(GIVEN_FAULTS.length);
    expect(sentences).not.toContain(PLAIN_GIVEN);
    expect(say('given', 'no-root')).toBe('A given starts at the document’s root, $');
    expect(say('given', 'call')).toBe('A filter in this given calls something, which a rules file may not');
  });

  it('falls back to the plain sentence for a given whose reason it does not know', () => {
    expect(say('given', 'something-new')).toBe(PLAIN_GIVEN);
    expect(say('given', 'toString')).toBe(PLAIN_GIVEN);
    expect(say('given')).toBe(PLAIN_GIVEN);
  });
});

describe('a rules file’s refusals as problems', () => {
  it('makes each refusal an error with its sentence, on its place', () => {
    const place = { start: 41, end: 61, line: 4 };
    expect(
      rulesFileProblems(t, [
        { reason: 'too-large', about: null, place: null },
        { reason: 'unknown-function', about: 'checkOwner', place },
      ]),
    ).toEqual([
      { severity: 'error', source: 'document', message: 'The text is larger than a rules file may be', place: null },
      {
        severity: 'error',
        source: 'document',
        message: '“checkOwner” is not one of the rules’ functions',
        place,
      },
    ]);
  });

  it('counts a text that does not read as its own reader’s problem', () => {
    const place = { start: 0, end: 12, line: 1 };
    expect(rulesFileProblems(t, [{ reason: 'unreadable', about: 'Unexpected scalar', place }])).toEqual([
      { severity: 'error', source: 'text', message: 'Unexpected scalar', place },
    ]);
  });

  it('makes no problem of no refusal', () => {
    expect(rulesFileProblems(t, [])).toEqual([]);
  });
});
