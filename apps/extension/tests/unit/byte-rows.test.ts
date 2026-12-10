/**
 * A body that is not text, cut into rows of one height: the hex dump's rows,
 * and a text cut to the columns a pane has — anywhere for Base64, at its own
 * line breaks and after a space for bytes read as UTF-8.
 */

import { cutAnywhere, cutAtLines, hexRow, hexRowCount, type TextRowCut } from '@openheaders/ui/panel/data/byte-rows';
import { describe, expect, it } from 'vitest';

const rowsOf = (cut: TextRowCut): string[] => Array.from({ length: cut.count }, (_, index) => cut.row(index));

describe('hex rows', () => {
  const bytes = new Uint8Array([0x00, 0xff, 0x10, 0x80, 0x4a, 0x6f, 0x68, 0x6e, ...new Array<number>(9).fill(0x41)]);

  it('counts sixteen bytes to a row', () => {
    expect(hexRowCount(bytes)).toBe(2);
    expect(hexRowCount(new Uint8Array(16))).toBe(1);
    expect(hexRowCount(new Uint8Array(0))).toBe(0);
  });

  it('makes a row of its offset, its hex pairs and its printable characters', () => {
    expect(hexRow(bytes, 0)).toEqual({
      offset: '00000000',
      hex: '00 FF 10 80 4A 6F 68 6E 41 41 41 41 41 41 41 41 ',
      ascii: '....JohnAAAAAAAA',
    });
  });

  it('pads the last row to a full one', () => {
    expect(hexRow(bytes, 1)).toEqual({
      offset: '00000010',
      hex: `41 ${'   '.repeat(15)}`,
      ascii: `A${' '.repeat(15)}`,
    });
  });
});

describe('a text cut anywhere', () => {
  it('cuts every so many characters', () => {
    expect(rowsOf(cutAnywhere('ABCDEFGHIJ', 4))).toEqual(['ABCD', 'EFGH', 'IJ']);
  });

  it('is one empty row where there is no text', () => {
    expect(rowsOf(cutAnywhere('', 4))).toEqual(['']);
  });
});

describe('a text cut at its lines', () => {
  it('cuts at its own line breaks', () => {
    expect(rowsOf(cutAtLines('John Doe\nbuyer', 80))).toEqual(['John Doe', 'buyer']);
  });

  it('keeps an empty line, and adds none after a last line break', () => {
    expect(rowsOf(cutAtLines('a\n\nb\n', 80))).toEqual(['a', '', 'b']);
  });

  it('cuts a line longer than the columns after its last space that fits', () => {
    expect(rowsOf(cutAtLines('John Doe is the buyer', 10))).toEqual(['John Doe ', 'is the ', 'buyer']);
  });

  it('cuts where the columns end in a line with no space', () => {
    expect(rowsOf(cutAtLines('x'.repeat(25), 10))).toEqual(['x'.repeat(10), 'x'.repeat(10), 'x'.repeat(5)]);
  });

  it('runs a tab to its stop', () => {
    expect(rowsOf(cutAtLines('\tJohn', 10))).toEqual(['\tJo', 'hn']);
  });

  it('never cuts inside a character outside the basic plane, and gives it two columns', () => {
    expect(rowsOf(cutAtLines('ab\u{1f600}cd', 3))).toEqual(['ab', '\u{1f600}c', 'd']);
  });

  it('loses no character of a long text', () => {
    const text = Array.from({ length: 5000 }, (_, at) => `line ${at} for John Doe`).join('\n');
    const cut = cutAtLines(text, 12);
    expect(cut.count).toBeGreaterThan(5000);
    expect(rowsOf(cut).join('')).toBe(text.replaceAll('\n', ''));
    expect(rowsOf(cutAtLines(text, 80))).toEqual(text.split('\n'));
  });
});
