/**
 * Why a rules file is refused, said on the command line: a sentence for
 * every reason the rules unit has; a key or a name quoted; the parser's
 * and the engine's own sentences said as they came; a `given`'s finer
 * reason by its reader's word, and the plain sentence for a word this
 * table does not know.
 */

import { GIVEN_FAULTS } from '@openheaders/spec-rules/engine/rules-file/given/fault';
import { RULES_FILE_REFUSALS } from '@openheaders/spec-rules/rules-file-refusal';
import { describe, expect, it } from 'vitest';
import { rulesFileRefusalSentence } from '../../../src/spec-lint/rules-file-refusal-sentence';

describe('rulesFileRefusalSentence', () => {
  it('has a sentence for every reason, with and without what it is about', () => {
    for (const reason of RULES_FILE_REFUSALS) {
      expect(rulesFileRefusalSentence(reason, null)).toMatch(/^[A-Z].*[^.]$/);
      expect(rulesFileRefusalSentence(reason, 'banana')).not.toBe('');
    }
  });

  it('quotes a key and a name out of the rules file', () => {
    expect(rulesFileRefusalSentence('unknown-key', 'banana')).toBe('"banana" is not a key a rules file may hold here');
    expect(rulesFileRefusalSentence('unknown-set', 'house:rules')).toBe('"house:rules" is not a built-in set');
    expect(rulesFileRefusalSentence('rule-name', 'a rule')).toBe('"a rule" is not a name a rule may have');
    expect(rulesFileRefusalSentence('unknown-rule', 'info-nothing')).toBe(
      'No set this file extends holds a rule named "info-nothing"',
    );
    expect(rulesFileRefusalSentence('unknown-function', 'checkOwner')).toBe(
      '"checkOwner" is not one of the rules\' functions',
    );
  });

  it('says a reason that names nothing without a name', () => {
    expect(rulesFileRefusalSentence('unknown-key', null)).toBe('A rules file may not hold this');
    expect(rulesFileRefusalSentence('unknown-set', null)).toBe('This is not the name of a built-in set');
    expect(rulesFileRefusalSentence('unknown-function', null)).toBe('This rule names no function');
  });

  it("says the parser's and the engine's own sentences as they came, and its own where they sent none", () => {
    const ofTheParser = 'Unexpected end of the stream within a double quoted scalar';
    expect(rulesFileRefusalSentence('unreadable', ofTheParser)).toBe(ofTheParser);
    expect(rulesFileRefusalSentence('unreadable', null)).toBe('The text does not read as YAML or JSON');
    expect(rulesFileRefusalSentence('engine', 'the rule must have at least one then')).toBe(
      'the rule must have at least one then',
    );
    expect(rulesFileRefusalSentence('engine', null)).toBe('The rules engine refused this file');
  });

  it('says the reasons that are of the whole file or of a text in it', () => {
    expect(rulesFileRefusalSentence('too-large', null)).toBe('The text is larger than a rules file may be');
    expect(rulesFileRefusalSentence('not-a-rules-file', null)).toBe(
      'This is not a rules file: it holds neither rules nor extends',
    );
    expect(rulesFileRefusalSentence('evaluated-text', null)).toBe('A rules file may not hold #{{ in a text');
    expect(rulesFileRefusalSentence('field-as-path', null)).toBe(
      'A field is a name here, not a path that starts with $',
    );
  });

  it('has a sentence of its own for every finer reason of a given, and the plain one for another word', () => {
    const plain = 'This given is not one a rules file may write';
    const sentences = GIVEN_FAULTS.map((fault) => rulesFileRefusalSentence('given', fault));
    expect(new Set(sentences).size).toBe(GIVEN_FAULTS.length);
    expect(sentences).not.toContain(plain);
    expect(rulesFileRefusalSentence('given', 'call')).toBe(
      'A filter in this given calls something, which a rules file may not',
    );
    expect(rulesFileRefusalSentence('given', 'refused-name')).toBe('This given uses a name a rules file may not');
    expect(rulesFileRefusalSentence('given', 'a-newer-word')).toBe(plain);
    expect(rulesFileRefusalSentence('given', 'constructor')).toBe(plain);
    expect(rulesFileRefusalSentence('given', null)).toBe(plain);
  });
});
