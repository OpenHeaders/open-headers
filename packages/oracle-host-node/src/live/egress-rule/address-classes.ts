/**
 * What an address is to a server that sends on a person's word — its
 * own machine, a metadata service, a private network, or the public
 * internet. The tables are the special-purpose address registries'
 * entries that are not globally reachable, the address-space
 * registries' reserved blocks, and the metadata addresses each cloud
 * documents. Pure: the machine's own interface addresses are handed in.
 */

import { type AddressBytes, type AddressRange, parseRange, rangeCovers, rangeHolds, sameAddress } from './ip-range';

export type AddressClass = 'own-machine' | 'metadata' | 'private' | 'public';

function range(text: string): AddressRange {
  const parsed = parseRange(text);
  if (parsed === undefined) throw new Error(`not a range: ${text}`);
  return parsed;
}

const ranges = (...texts: string[]): readonly AddressRange[] => texts.map(range);

/** Loopback and the unspecified address, which a dial lands on this
 *  machine. */
const OWN_MACHINE = ranges('127.0.0.0/8', '0.0.0.0/8', '::1/128', '::/128');

/** Link-local as a whole — where a metadata service lives — and the
 *  metadata addresses documented outside it. Several sit inside the
 *  private ranges, so they are named here, ahead of them. */
const METADATA = ranges(
  '169.254.0.0/16',
  'fe80::/10',
  '100.100.100.200/32',
  '168.63.129.16/32',
  'fd00:ec2::254/128',
  'fd00:ec2::23/128',
  'fd20:ce::254/128',
  'fd00:c1::a9fe:a9fe/128',
);

const IPV4_SPACE = range('::ffff:0:0/96');

/** IPv4 blocks reserved from the public internet: private use, shared
 *  address space, protocol assignments, documentation, benchmarking,
 *  the deprecated relay anycast block, multicast and future use. */
const RESERVED_IPV4 = ranges(
  '10.0.0.0/8',
  '100.64.0.0/10',
  '172.16.0.0/12',
  '192.0.0.0/24',
  '192.0.2.0/24',
  '192.88.99.0/24',
  '192.168.0.0/16',
  '198.18.0.0/15',
  '198.51.100.0/24',
  '203.0.113.0/24',
  '224.0.0.0/4',
  '240.0.0.0/4',
);

/** The one IPv6 block unicast addresses are assigned from; everything
 *  outside it is reserved, unique-local among it. */
const GLOBAL_UNICAST = range('2000::/3');

/** Blocks inside it that are not the public internet: protocol
 *  assignments, documentation, the 6to4 block. */
const RESERVED_IN_GLOBAL_UNICAST = ranges('2001::/23', '2001:db8::/32', '2002::/16', '3fff::/20');

/** The well-known translation prefix: its last four bytes are the IPv4
 *  address a translator sends to. */
const TRANSLATED_IPV4 = range('64:ff9b::/96');

const holds = (table: readonly AddressRange[], address: AddressBytes): boolean =>
  table.some((entry) => rangeHolds(entry, address));

/**
 * The address a dial to `address` ends at, as far as the address
 * itself says: the IPv4 address a translated IPv6 one carries, else
 * the address. The classes and the administrator's list both read this
 * one, so a translated address is what its IPv4 address is.
 */
export function carriedAddress(address: AddressBytes): AddressBytes {
  if (!rangeHolds(TRANSLATED_IPV4, address)) return address;
  const carried = new Uint8Array(16);
  carried[10] = 0xff;
  carried[11] = 0xff;
  carried.set(address.subarray(12), 12);
  return carried;
}

/** Whether `candidate` is written in the translation prefix: nothing
 *  is ever looked up there, only the IPv4 range it carries. */
export function isTranslatedRange(candidate: AddressRange): boolean {
  return rangeCovers(TRANSLATED_IPV4, candidate);
}

/** `ownAddresses` are the addresses of this machine's interfaces. */
export function classifyAddress(address: AddressBytes, ownAddresses: readonly AddressBytes[]): AddressClass {
  const carried = carriedAddress(address);
  if (holds(OWN_MACHINE, carried) || ownAddresses.some((own) => sameAddress(own, carried))) return 'own-machine';
  if (holds(METADATA, carried)) return 'metadata';
  if (rangeHolds(IPV4_SPACE, carried)) return holds(RESERVED_IPV4, carried) ? 'private' : 'public';
  if (!rangeHolds(GLOBAL_UNICAST, carried)) return 'private';
  return holds(RESERVED_IN_GLOBAL_UNICAST, carried) ? 'private' : 'public';
}

/**
 * The class a range can never leave: `candidate` lies wholly inside
 * this machine's fixed addresses or the metadata addresses, so no
 * list could ever let a send through to it. A wider range that merely
 * contains one is not such a range.
 */
export function neverReachableClass(candidate: AddressRange): 'own-machine' | 'metadata' | undefined {
  if (OWN_MACHINE.some((entry) => rangeCovers(entry, candidate))) return 'own-machine';
  if (METADATA.some((entry) => rangeCovers(entry, candidate))) return 'metadata';
  return undefined;
}
