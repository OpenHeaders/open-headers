import {
  editOnOneLine,
  LINE_BREAK_MARK,
  showOnOneLine,
  withPlainLineBreaks,
} from '@openheaders/ui/panel/data/cookies/cookie-paste-one-line';
import { describe, expect, it } from 'vitest';

const M = LINE_BREAK_MARK;
const TWO_LINES = 'Set-Cookie: a=1; Path=/\nSet-Cookie: b=2; Path=/';

describe('a text of several lines in a field of one', () => {
  it('writes every kind of line break as one plain break', () => {
    expect(withPlainLineBreaks('a\r\nb\rc\nd')).toBe('a\nb\nc\nd');
    expect(withPlainLineBreaks('a\r\n\r\nb')).toBe('a\n\nb');
    expect(withPlainLineBreaks('one line')).toBe('one line');
  });

  it('shows a mark where a line breaks, character for character', () => {
    expect(showOnOneLine(TWO_LINES)).toBe(`Set-Cookie: a=1; Path=/${M}Set-Cookie: b=2; Path=/`);
    expect(showOnOneLine(TWO_LINES)).toHaveLength(TWO_LINES.length);
    expect(showOnOneLine('a\n\nb')).toBe(`a${M}${M}b`);
    expect(showOnOneLine('one line')).toBe('one line');
    expect(showOnOneLine('')).toBe('');
  });
});

describe('editOnOneLine — an edit made in the field, carried into the text', () => {
  const edit = (text: string, change: (shown: string) => string) => editOnOneLine(text, change(showOnOneLine(text)));

  it('leaves the text as it is when the field shows what it showed', () => {
    expect(edit(TWO_LINES, (shown) => shown)).toBe(TWO_LINES);
  });

  it('keeps every line break the edit left alone, before it and after it', () => {
    expect(edit('a=1\nb=2\nc=3', (shown) => shown.replace('b=2', 'b=9'))).toBe('a=1\nb=9\nc=3');
    expect(edit('a=1\nb=2\nc=3', (shown) => `x${shown}`)).toBe('xa=1\nb=2\nc=3');
    expect(edit('a=1\nb=2\nc=3', (shown) => `${shown}; Secure`)).toBe('a=1\nb=2\nc=3; Secure');
    expect(edit('a=1\nb=2', (shown) => shown.replace('a=1', ''))).toBe('\nb=2');
  });

  it('joins two lines only where the edit took their mark away', () => {
    expect(edit('a=1\nb=2\nc=3', (shown) => shown.replace(M, '; '))).toBe('a=1; b=2\nc=3');
    expect(edit('a=1\nb=2\nc=3', (shown) => shown.slice(0, shown.lastIndexOf(M)))).toBe('a=1\nb=2');
    expect(edit('a=1\nb=2', (shown) => shown.replace(`1${M}b`, '1b'))).toBe('a=1b=2');
  });

  it('takes a mark that was typed for the character it is, beside a real break or anywhere', () => {
    expect(edit('a=1\nb=2', (shown) => shown.replace('b=2', `b=${M}2`))).toBe(`a=1\nb=${M}2`);
    expect(edit('a=1\nb=2', (shown) => shown.replace(M, `${M}${M}`))).toBe(`a=1\n${M}b=2`);
    expect(edit('one line', (shown) => `${shown}${M}`)).toBe(`one line${M}`);
  });

  it('takes a field emptied or filled anew as the whole text', () => {
    expect(edit(TWO_LINES, () => '')).toBe('');
    expect(edit(TWO_LINES, () => 'session=abc123')).toBe('session=abc123');
    expect(edit('', () => 'session=abc123')).toBe('session=abc123');
  });

  it('carries an edit that repeats what stands beside it', () => {
    expect(edit('aa\naa', (shown) => `a${shown}`)).toBe('aaa\naa');
    expect(edit('aa\naa', (shown) => shown.slice(1))).toBe('a\naa');
    // One break was there and one mark was typed: the break is kept, the typed mark is a character.
    expect(edit('ab\nab', (shown) => shown.replace(`b${M}a`, `b${M}ab${M}a`))).toBe(`ab\nab${M}ab`);
  });
});
