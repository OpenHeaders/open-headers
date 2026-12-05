/**
 * The egress rule as a value — what a server that sends on a person's
 * word refuses: its own machine and a metadata address always, a
 * private address unless the administrator's list holds it. Made from
 * that list and a reader of this machine's interface addresses, which
 * is asked at every question because an interface comes and goes while
 * a server runs.
 */

import { createHash } from 'node:crypto';
import { classifyAddress } from './address-classes';
import { type AddressBytes, parseAddress } from './ip-range';
import { machineAddresses } from './machine-addresses';
import type { PrivateAllowList } from './private-allow-list';

export type EgressRefusalKind = 'own-machine' | 'metadata' | 'private';

export interface EgressRule {
  /** The administrator's list, hashed: equal for two rules that refuse
   *  alike, so a kept connection is shared only between sends held the
   *  same way. */
  readonly mark: string;
  /** Why a dial to `address` is refused, or `undefined` when it may go.
   *  A text that is no address — a name — is not this question: its
   *  addresses are asked once it is resolved. */
  refusalFor(address: string): EgressRefusalKind | undefined;
}

export function createEgressRule(
  list: PrivateAllowList,
  ownAddresses: () => readonly AddressBytes[] = machineAddresses,
): EgressRule {
  return {
    mark: createHash('sha256').update(list.entries.join(',')).digest('hex').slice(0, 16),
    refusalFor: (address) => {
      const bytes = parseAddress(address);
      if (bytes === undefined) return undefined;
      const addressClass = classifyAddress(bytes, ownAddresses());
      if (addressClass === 'public') return undefined;
      if (addressClass === 'private') return list.holds(bytes) ? undefined : 'private';
      return addressClass;
    },
  };
}
