/**
 * How many places a YAML text unfolds to, counted before any reader
 * unfolds it: a plain text holds what it shows, an alias holds what it
 * stands for, a few lines that stand for billions of places are known
 * as such at once, and a text that names itself or nests past the
 * stack is counted without harm.
 */

import { describe, expect, it } from 'vitest';
import { unfoldsPast } from '../../src/engine/unfolded-size';

const PLAIN = `rules:
  house:
    given: $.info
    then:
      function: truthy
`;

/** Twelve lines, each naming the line above six times: six to the twelfth places. */
const BILLIONS = Array.from({ length: 12 }, (_, level) => {
  const above = `*l${level - 1}`;
  return level === 0 ? 'l0: &l0 [x, x, x, x, x, x]' : `l${level}: &l${level} [${Array(6).fill(above).join(', ')}]`;
}).join('\n');

describe('unfoldsPast', () => {
  it('counts a plain text as what it shows', () => {
    expect(unfoldsPast(PLAIN, 20)).toBe(false);
    expect(unfoldsPast(PLAIN, 5)).toBe(true);
  });

  it('counts a text written in JSON', () => {
    expect(unfoldsPast('{"rules": {"house": {"given": "$.info"}}}', 20)).toBe(false);
  });

  it('counts an alias as what it stands for', () => {
    const list = `base: &base [${Array(50).fill('x').join(', ')}]\n`;
    expect(unfoldsPast(`${list}one: *base\n`, 150)).toBe(false);
    expect(unfoldsPast(`${list}one: *base\ntwo: *base\nthree: *base\n`, 150)).toBe(true);
  });

  it('counts a merged part as what it stands for', () => {
    const base = `base: &base\n${Array.from({ length: 50 }, (_, index) => `  key${index}: x\n`).join('')}`;
    expect(unfoldsPast(`${base}one:\n  <<: *base\ntwo:\n  <<: *base\n`, 250)).toBe(true);
  });

  it('knows a few lines that stand for billions of places, at once', () => {
    expect(BILLIONS.length).toBeLessThan(700);
    const started = performance.now();
    expect(unfoldsPast(BILLIONS, 1_000_000)).toBe(true);
    expect(performance.now() - started).toBeLessThan(1000);
  });

  it('counts a part that names itself once', () => {
    expect(unfoldsPast('loop: &loop\n  again: *loop\n', 20)).toBe(false);
  });

  it('takes a text nested past what the stack holds for past any bound', () => {
    expect(unfoldsPast(`${'['.repeat(200_000)}${']'.repeat(200_000)}`, 1_000_000)).toBe(true);
  });

  it('counts an empty text as holding nothing', () => {
    expect(unfoldsPast('', 1)).toBe(false);
  });
});
