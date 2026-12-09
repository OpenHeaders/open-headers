/**
 * The texts the rules were given up on — a text is remembered with its
 * format and the rules it was checked against, a rules file asked about
 * by itself as that ask and no other, each forgotten when asked, and
 * only the last few are kept.
 */

import { describe, expect, it } from 'vitest';
import {
  createGivenUpTexts,
  MAX_GIVEN_UP_TEXTS,
  type RulesFileAsk,
  type SpecTextAsk,
} from '../../src/spec-rules/given-up-texts';

/** A text asked of the OpenAPI rules in a workspace with no rules file. */
function ask(text: string, over: Partial<SpecTextAsk> = {}): SpecTextAsk {
  return { kind: 'spec-text', text, format: 'openapi', rules: null, ...over };
}

/** A rules file asked about by itself. */
function rulesFile(rules: string): RulesFileAsk {
  return { kind: 'rules-file', rules };
}

describe('createGivenUpTexts', () => {
  it('remembers a text under its format alone', () => {
    const texts = createGivenUpTexts();
    expect(texts.has(ask('openapi: 3.1.0\n'))).toBe(false);
    texts.add(ask('openapi: 3.1.0\n'));
    expect(texts.has(ask('openapi: 3.1.0\n'))).toBe(true);
    expect(texts.has(ask('openapi: 3.1.0\n', { format: 'asyncapi' }))).toBe(false);
    expect(texts.has(ask('openapi: 3.1.0\n '))).toBe(false);
  });

  it('remembers a text under the rules it was checked against alone', () => {
    const texts = createGivenUpTexts();
    texts.add(ask('openapi: 3.1.0\n', { rules: 'extends: spectral:oas\n' }));
    expect(texts.has(ask('openapi: 3.1.0\n', { rules: 'extends: spectral:oas\n' }))).toBe(true);
    expect(texts.has(ask('openapi: 3.1.0\n'))).toBe(false);
    expect(texts.has(ask('openapi: 3.1.0\n', { rules: 'extends: [[spectral:oas, all]]\n' }))).toBe(false);
  });

  it('keeps what was asked and nothing that came with it', () => {
    const texts = createGivenUpTexts();
    const run = { ...ask('one'), asker: 'tab-a', runId: 'run-1' };
    texts.add(run);
    run.text = 'two';
    expect(texts.has(ask('one'))).toBe(true);
    expect(texts.has(ask('two'))).toBe(false);
  });

  it('remembers a rules file asked about by itself as that ask, and no text checked under it', () => {
    const texts = createGivenUpTexts();
    const rules = 'extends: spectral:oas\n';
    texts.add(rulesFile(rules));
    expect(texts.has(rulesFile(rules))).toBe(true);
    expect(texts.has(rulesFile(`${rules}rules: {}\n`))).toBe(false);
    expect(texts.has(ask('openapi: 3.1.0\n', { rules }))).toBe(false);
    expect(texts.has(ask(rules))).toBe(false);

    texts.add(ask('openapi: 3.1.0\n', { rules }));
    texts.forget(rulesFile(rules));
    expect(texts.has(rulesFile(rules))).toBe(false);
    expect(texts.has(ask('openapi: 3.1.0\n', { rules }))).toBe(true);
  });

  it('forgets a text when asked, and no other', () => {
    const texts = createGivenUpTexts();
    texts.add(ask('one'));
    texts.add(ask('two'));
    texts.add(ask('one', { rules: 'rules: {}\n' }));
    texts.forget(ask('one'));
    expect(texts.has(ask('one'))).toBe(false);
    expect(texts.has(ask('two'))).toBe(true);
    expect(texts.has(ask('one', { rules: 'rules: {}\n' }))).toBe(true);
  });

  it('keeps the last few and lets the oldest go', () => {
    const texts = createGivenUpTexts();
    for (let index = 0; index <= MAX_GIVEN_UP_TEXTS; index++) texts.add(ask(`text ${index}`));
    expect(texts.has(ask('text 0'))).toBe(false);
    expect(texts.has(ask('text 1'))).toBe(true);
    expect(texts.has(ask(`text ${MAX_GIVEN_UP_TEXTS}`))).toBe(true);
  });

  it('keeps a text given up twice once, as the newest', () => {
    const texts = createGivenUpTexts();
    texts.add(ask('again'));
    for (let index = 1; index < MAX_GIVEN_UP_TEXTS; index++) texts.add(ask(`text ${index}`));
    texts.add(ask('again'));
    texts.add(ask('one more'));
    expect(texts.has(ask('again'))).toBe(true);
    expect(texts.has(ask('text 1'))).toBe(false);
  });
});
