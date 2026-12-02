/**
 * The texts the rules were given up on — a text is remembered with its
 * format, forgotten when asked, and only the last few are kept.
 */

import { describe, expect, it } from 'vitest';
import { createGivenUpTexts, MAX_GIVEN_UP_TEXTS } from '../../src/spec-rules/given-up-texts';

describe('createGivenUpTexts', () => {
  it('remembers a text under its format alone', () => {
    const texts = createGivenUpTexts();
    expect(texts.has('openapi: 3.1.0\n', 'openapi')).toBe(false);
    texts.add('openapi: 3.1.0\n', 'openapi');
    expect(texts.has('openapi: 3.1.0\n', 'openapi')).toBe(true);
    expect(texts.has('openapi: 3.1.0\n', 'asyncapi')).toBe(false);
    expect(texts.has('openapi: 3.1.0\n ', 'openapi')).toBe(false);
  });

  it('forgets a text when asked, and no other', () => {
    const texts = createGivenUpTexts();
    texts.add('one', 'openapi');
    texts.add('two', 'openapi');
    texts.forget('one', 'openapi');
    expect(texts.has('one', 'openapi')).toBe(false);
    expect(texts.has('two', 'openapi')).toBe(true);
  });

  it('keeps the last few and lets the oldest go', () => {
    const texts = createGivenUpTexts();
    for (let index = 0; index <= MAX_GIVEN_UP_TEXTS; index++) texts.add(`text ${index}`, 'openapi');
    expect(texts.has('text 0', 'openapi')).toBe(false);
    expect(texts.has('text 1', 'openapi')).toBe(true);
    expect(texts.has(`text ${MAX_GIVEN_UP_TEXTS}`, 'openapi')).toBe(true);
  });

  it('keeps a text given up twice once, as the newest', () => {
    const texts = createGivenUpTexts();
    texts.add('again', 'openapi');
    for (let index = 1; index < MAX_GIVEN_UP_TEXTS; index++) texts.add(`text ${index}`, 'openapi');
    texts.add('again', 'openapi');
    texts.add('one more', 'openapi');
    expect(texts.has('again', 'openapi')).toBe(true);
    expect(texts.has('text 1', 'openapi')).toBe(false);
  });
});
