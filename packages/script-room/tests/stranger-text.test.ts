import { describe, expect, it } from 'vitest';
import { plainText } from '../src/stranger-text';

describe("a stranger's text made plain", () => {
  it('is cut to its length', () => {
    expect(plainText('abcdef', 4)).toBe('abcd');
    expect(plainText('abc', 4)).toBe('abc');
  });

  it('loses every control character a surface would act on', () => {
    expect(plainText('a\u0000b\u0007c\u001bd\u007fe\u0085f\u009bg\rh', 100)).toBe('abcdefgh');
  });

  it('keeps the tab, the line feed and every other character', () => {
    expect(plainText('one\ttwo\nthree é 日本 🙂', 100)).toBe('one\ttwo\nthree é 日本 🙂');
  });
});
