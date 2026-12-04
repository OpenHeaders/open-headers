/**
 * The lines of a text — where each starts, and where one ends: before
 * its line break, or at the text's end for the last.
 */

import { lineEnd, lineStarts } from '@openheaders/ui/workbench/components/specs/problems/text-lines';
import { describe, expect, it } from 'vitest';

describe('lineStarts and lineEnd', () => {
  it('reads a text with no line break as one line', () => {
    const text = 'rules: {}';
    const starts = lineStarts(text);
    expect(starts).toEqual([0]);
    expect(lineEnd(text, starts, 0)).toBe(text.length);
  });

  it('starts a line after each line break and ends it before the next', () => {
    const text = 'extends:\n  - one\nrules: {}';
    const starts = lineStarts(text);
    expect(starts).toEqual([0, 9, 17]);
    expect(text.slice(starts[1], lineEnd(text, starts, 1))).toBe('  - one');
    expect(text.slice(starts[2], lineEnd(text, starts, 2))).toBe('rules: {}');
  });

  it('counts the empty line after a last line break', () => {
    const text = 'rules: {}\n';
    const starts = lineStarts(text);
    expect(starts).toEqual([0, 10]);
    expect(lineEnd(text, starts, 0)).toBe(9);
    expect(lineEnd(text, starts, 1)).toBe(10);
  });

  it('reads an empty text as one empty line', () => {
    expect(lineStarts('')).toEqual([0]);
    expect(lineEnd('', [0], 0)).toBe(0);
  });
});
