/**
 * A version told apart from the versions a number leads: `2.0` is
 * before 3, and so is a version that gives one number.
 */

import { describe, expect, it } from 'vitest';
import { numberedSpecVersion, type SpecVersion, specVersionBefore } from '../../src/spec-version';

const v = (major: number, minor: number | null): SpecVersion => ({ major, minor, edition: false });

describe('a version before the versions a number leads', () => {
  it('is one of a smaller first number, whatever follows it', () => {
    expect(specVersionBefore(v(2, 0), 3)).toBe(true);
    expect(specVersionBefore(v(2, null), 3)).toBe(true);
    expect(specVersionBefore(v(1, 2), 3)).toBe(true);
  });

  it('is none of that number or a larger one', () => {
    expect(specVersionBefore(v(3, 0), 3)).toBe(false);
    expect(specVersionBefore(v(3, null), 3)).toBe(false);
    expect(specVersionBefore(v(3, 2), 3)).toBe(false);
    expect(specVersionBefore(v(4, 0), 3)).toBe(false);
  });

  it('reads a 2.0 declaration written as a number as before 3', () => {
    const declared = numberedSpecVersion(String(2.0));
    expect(declared).toEqual(v(2, null));
    expect(declared !== null && specVersionBefore(declared, 3)).toBe(true);
  });
});
