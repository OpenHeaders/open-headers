/**
 * The host's egress rule slot: none until a host registers one, and
 * read at each ask.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { EMPTY_PRIVATE_ALLOW_LIST } from '../../src/live/egress-rule/private-allow-list';
import { egressRule, registerEgressRule } from '../../src/live/egress-rule/registry';
import { createEgressRule } from '../../src/live/egress-rule/rule';

afterEach(() => {
  registerEgressRule(null);
});

describe('the egress rule registry', () => {
  it('holds no rule on a host that registered none', () => {
    expect(egressRule()).toBeNull();
  });

  it('answers the rule a host registered, the last one when it registered twice', () => {
    const first = createEgressRule(EMPTY_PRIVATE_ALLOW_LIST, () => []);
    const second = createEgressRule(EMPTY_PRIVATE_ALLOW_LIST, () => []);
    registerEgressRule(first);
    expect(egressRule()).toBe(first);
    registerEgressRule(second);
    expect(egressRule()).toBe(second);
  });

  it('holds none again once the registration is taken back', () => {
    registerEgressRule(createEgressRule(EMPTY_PRIVATE_ALLOW_LIST, () => []));
    registerEgressRule(null);
    expect(egressRule()).toBeNull();
  });
});
