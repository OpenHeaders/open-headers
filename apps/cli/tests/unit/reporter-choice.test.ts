/**
 * The choice of a reporter, one for `oh run` and `oh spec lint`: human
 * where none is named, json under `--json`, the named one over
 * `--json`, and any other name a usage error.
 */

import { describe, expect, it } from 'vitest';
import { exitCodeFor, UsageError } from '../../src/exit-codes';
import { reporterFor } from '../../src/reporter-choice';

describe('reporterFor', () => {
  it('is human where none is named, and json under --json', () => {
    expect(reporterFor(undefined, false)).toBe('human');
    expect(reporterFor(undefined, true)).toBe('json');
  });

  it('takes each of the three by its name, over --json too', () => {
    expect(reporterFor('human', false)).toBe('human');
    expect(reporterFor('json', false)).toBe('json');
    expect(reporterFor('junit', false)).toBe('junit');
    expect(reporterFor('junit', true)).toBe('junit');
    expect(reporterFor('human', true)).toBe('human');
  });

  it('refuses any other name as a usage error', () => {
    for (const name of ['tap', 'JSON', '']) {
      expect(() => reporterFor(name, false)).toThrow(new UsageError("--reporter must be 'human', 'json', or 'junit'"));
    }
    let refusal: unknown = null;
    try {
      reporterFor('tap', true);
    } catch (err) {
      refusal = err;
    }
    expect(refusal).toBeInstanceOf(UsageError);
    expect(exitCodeFor(refusal)).toBe(2);
  });
});
