/**
 * The egress rule as a value — what a server that sends on a person's
 * word refuses: a metadata address always, its own machine unless its
 * operator switched that off, a private address unless the
 * administrator's list holds it. Made from
 * that list and a reader of this machine's interface addresses, which
 * is asked at every question because an interface comes and goes while
 * a server runs.
 */

import { createHash } from 'node:crypto';
import { classifyAddress } from './address-classes';
import { type AddressBytes, parseAddress } from './ip-range';
import { machineAddresses } from './machine-addresses';
import type { PrivateAllowList } from './private-allow-list';
import type { EgressRefusedError } from './refusal';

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
  /** Told of each dial refused under this rule, where the refusal is
   *  made — a host's log line. A rule with none refuses just the same. */
  readonly onRefused?: (refusal: EgressRefusedError) => void;
  /** Set on a rule whose host lets its sends reach the machine it runs
   *  on — a test rig, a server on a person's own machine. Absent, that
   *  machine is refused: its addresses by `refusalFor`, a local socket
   *  by whoever dials. */
  readonly reachesOwnMachine?: true;
}

/**
 * `reachesOwnMachine` lifts the refusal of this machine itself and of
 * nothing else: a metadata address stays refused, a private address
 * still needs the list.
 */
export function createEgressRule(
  list: PrivateAllowList,
  ownAddresses: () => readonly AddressBytes[] = machineAddresses,
  reachesOwnMachine = false,
): EgressRule {
  const held = reachesOwnMachine ? `${list.entries.join(',')}|own-machine` : list.entries.join(',');
  const mark = createHash('sha256').update(held).digest('hex').slice(0, 16);
  const refusalFor = (address: string): EgressRefusalKind | undefined => {
    const bytes = parseAddress(address);
    if (bytes === undefined) return undefined;
    const addressClass = classifyAddress(bytes, ownAddresses());
    if (addressClass === 'public') return undefined;
    if (addressClass === 'private') return list.holds(bytes) ? undefined : 'private';
    if (addressClass === 'own-machine' && reachesOwnMachine) return undefined;
    return addressClass;
  };
  return reachesOwnMachine ? { mark, refusalFor, reachesOwnMachine: true } : { mark, refusalFor };
}
