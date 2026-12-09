/**
 * The host's runner of a spec's rules — none until a host installs one,
 * the one installed last, and none again once it is taken away.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { getSpecRulesHost, installSpecRulesHost, type SpecRulesHost } from '../src/host';

function makeHost(): SpecRulesHost {
  return {
    check: async () => ({ kind: 'findings', findings: [], leftOut: 0, rulesFile: { kind: 'none' } }),
    checkAgain: async () => ({ kind: 'gave-up' }),
    checkRulesFile: async () => ({ kind: 'read' }),
    checkRulesFileAgain: async () => ({ kind: 'gave-up' }),
  };
}

afterEach(() => {
  installSpecRulesHost(null);
});

describe('the rules host seam', () => {
  it('holds no runner until a host installs one', () => {
    expect(getSpecRulesHost()).toBeNull();
  });

  it('answers the runner installed last, and none once it is taken away', () => {
    const first = makeHost();
    const second = makeHost();
    installSpecRulesHost(first);
    expect(getSpecRulesHost()).toBe(first);
    installSpecRulesHost(second);
    expect(getSpecRulesHost()).toBe(second);
    installSpecRulesHost(null);
    expect(getSpecRulesHost()).toBeNull();
  });
});
