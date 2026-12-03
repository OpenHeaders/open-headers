/**
 * How far a spec's text may unfold before the rules take it: a text
 * with no anchor is not counted at all, one whose aliases stay under
 * the bound is taken, and a few lines that stand for billions of values
 * are known as such at once.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { MAX_SPEC_PLACES, SPEC_UNFOLDS_TOO_FAR_MESSAGE, specUnfoldsTooFar } from '../../src/engine/spec-text-size';
import { unfoldsPast } from '../../src/engine/unfolded-size';

vi.mock('../../src/engine/unfolded-size', { spy: true });

const SPEC_HEAD = `openapi: 3.1.0
info:
  title: Notes API
  version: 1.0.0
paths: {}
`;

/** Parts under one key, each naming the part above `fan` times: `fan` to the `levels` values. */
function nestedAnchors(levels: number, fan = 6): string {
  const parts = Array.from({ length: levels }, (_, level) => {
    const inner = level === 0 ? Array(fan).fill('x') : Array(fan).fill(`*l${level - 1}`);
    return `  l${level}: &l${level} [${inner.join(', ')}]`;
  });
  return `${SPEC_HEAD}x-notes:\n${parts.join('\n')}\n`;
}

afterEach(() => {
  vi.clearAllMocks();
});

describe('specUnfoldsTooFar', () => {
  it('does not count a text with no anchor', () => {
    const plain = `${SPEC_HEAD}x-notes:\n${'  - a note\n'.repeat(1000)}`;
    expect(specUnfoldsTooFar(plain)).toBe(false);
    expect(unfoldsPast).not.toHaveBeenCalled();
  });

  it('counts a text that holds the mark and takes it when nothing in it unfolds', () => {
    expect(specUnfoldsTooFar(`${SPEC_HEAD}x-notes: Notes & memos\n`)).toBe(false);
    expect(unfoldsPast).toHaveBeenCalledWith(expect.any(String), MAX_SPEC_PLACES);
  });

  it('takes a text whose aliases stay under the bound', () => {
    expect(specUnfoldsTooFar(nestedAnchors(7))).toBe(false);
  });

  it('knows a few lines that stand for billions of values, at once', () => {
    const billions = nestedAnchors(12);
    expect(billions.length).toBeLessThan(800);
    const started = performance.now();
    expect(specUnfoldsTooFar(billions)).toBe(true);
    expect(performance.now() - started).toBeLessThan(1000);
  });

  it('says the bound in its sentence', () => {
    expect(SPEC_UNFOLDS_TOO_FAR_MESSAGE).toBe("The text's aliases unfold to more than 3,000,000 values");
  });
});
