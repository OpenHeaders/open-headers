/**
 * The host's egress rule slot — the install idiom of the system-plane
 * resolver's: a server registers its rule at its start; a host that
 * registers none has no rule, and every dial of its goes as it always
 * did. Read at SEND time, so a transport made before the registration
 * is held all the same.
 */

import type { EgressRule } from './rule';

let registered: EgressRule | null = null;

export function registerEgressRule(rule: EgressRule | null): void {
  registered = rule;
}

export function egressRule(): EgressRule | null {
  return registered;
}
