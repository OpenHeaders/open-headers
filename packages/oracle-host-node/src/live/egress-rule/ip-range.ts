/**
 * Address arithmetic for the egress rule — a written IP address as
 * sixteen bytes, and a range as a prefix of them. An IPv4 address sits
 * in its IPv4-mapped place (`::ffff:a.b.c.d`), so an address and its
 * mapped IPv6 form are one value and no range needs a second entry for
 * it. Pure; the runtime is asked only whether a text is an address.
 */

import { isIPv4, isIPv6 } from 'node:net';

/** Sixteen bytes — an IPv6 address, or an IPv4 one in its mapped place. */
export type AddressBytes = Uint8Array;

export interface AddressRange {
  readonly base: AddressBytes;
  /** Leading bits of `base` an address must share, 0 to 128. */
  readonly prefix: number;
}

const ADDRESS_BITS = 128;
const IPV4_BITS = 32;
const IPV4_OFFSET_BITS = ADDRESS_BITS - IPV4_BITS;

function ipv4Bytes(text: string): AddressBytes {
  const bytes = new Uint8Array(16);
  bytes[10] = 0xff;
  bytes[11] = 0xff;
  text.split('.').forEach((part, index) => {
    bytes[12 + index] = Number(part);
  });
  return bytes;
}

/** The 16-bit groups one side of a `::` writes — a trailing dotted
 *  quad is two of them. */
function groupsOf(side: string): number[] {
  if (side === '') return [];
  const groups: number[] = [];
  for (const piece of side.split(':')) {
    if (piece.includes('.')) {
      const quad = piece.split('.').map(Number);
      groups.push(((quad[0] ?? 0) << 8) | (quad[1] ?? 0), ((quad[2] ?? 0) << 8) | (quad[3] ?? 0));
    } else {
      groups.push(Number(`0x${piece}`));
    }
  }
  return groups;
}

function ipv6Bytes(text: string): AddressBytes {
  const bytes = new Uint8Array(16);
  const [head = '', tail] = text.split('::');
  const leading = groupsOf(head);
  const trailing = tail === undefined ? [] : groupsOf(tail);
  const write = (groups: readonly number[], from: number): void => {
    groups.forEach((group, index) => {
      bytes[(from + index) * 2] = group >> 8;
      bytes[(from + index) * 2 + 1] = group & 0xff;
    });
  };
  write(leading, 0);
  write(trailing, 8 - trailing.length);
  return bytes;
}

/** A written address as bytes, or `undefined` for a text that is no
 *  address (a name among them). An IPv6 zone (`%en0`) names a link,
 *  not an address, and is dropped. */
export function parseAddress(text: string): AddressBytes | undefined {
  if (isIPv4(text)) return ipv4Bytes(text);
  if (!isIPv6(text)) return undefined;
  const zone = text.indexOf('%');
  return ipv6Bytes(zone === -1 ? text : text.slice(0, zone));
}

/** Whether the address sits in the IPv4-mapped place. */
function isIpv4Mapped(address: AddressBytes): boolean {
  for (let index = 0; index < 10; index++) if (address[index] !== 0) return false;
  return address[10] === 0xff && address[11] === 0xff;
}

/**
 * A written range (`10.0.0.0/8`, `fc00::/7`) or a lone address (a range
 * of one), or `undefined` for anything else. An IPv4 prefix counts the
 * IPv4 address's own bits. The base is kept as written — see
 * {@link alignedRange} for a base with bits set past its prefix.
 */
export function parseRange(text: string): AddressRange | undefined {
  const slash = text.indexOf('/');
  const base = parseAddress(slash === -1 ? text : text.slice(0, slash));
  if (base === undefined) return undefined;
  const ipv4 = isIPv4(slash === -1 ? text : text.slice(0, slash));
  if (slash === -1) return { base, prefix: ADDRESS_BITS };
  const written = text.slice(slash + 1);
  if (!/^\d{1,3}$/.test(written)) return undefined;
  const bits = Number(written);
  if (bits > (ipv4 ? IPV4_BITS : ADDRESS_BITS)) return undefined;
  return { base, prefix: ipv4 ? IPV4_OFFSET_BITS + bits : bits };
}

/** The same range with every bit past its prefix cleared. */
export function alignedRange(range: AddressRange): AddressRange {
  const base = new Uint8Array(16);
  const whole = range.prefix >> 3;
  base.set(range.base.subarray(0, whole));
  const rest = range.prefix & 7;
  if (rest !== 0) base[whole] = (range.base[whole] ?? 0) & (0xff << (8 - rest));
  return { base, prefix: range.prefix };
}

export function sameAddress(a: AddressBytes, b: AddressBytes): boolean {
  for (let index = 0; index < 16; index++) if (a[index] !== b[index]) return false;
  return true;
}

export function rangeHolds(range: AddressRange, address: AddressBytes): boolean {
  const whole = range.prefix >> 3;
  for (let index = 0; index < whole; index++) if (range.base[index] !== address[index]) return false;
  const rest = range.prefix & 7;
  if (rest === 0) return true;
  const mask = 0xff << (8 - rest);
  return ((range.base[whole] ?? 0) & mask) === ((address[whole] ?? 0) & mask);
}

/** Whether every address of `inner` is one of `outer`'s. */
export function rangeCovers(outer: AddressRange, inner: AddressRange): boolean {
  return inner.prefix >= outer.prefix && rangeHolds(outer, inner.base);
}

function ipv6Text(address: AddressBytes): string {
  const groups: number[] = [];
  for (let index = 0; index < 16; index += 2) groups.push(((address[index] ?? 0) << 8) | (address[index + 1] ?? 0));
  let runStart = -1;
  let runLength = 0;
  for (let start = 0; start < 8; start++) {
    let end = start;
    while (end < 8 && groups[end] === 0) end++;
    if (end - start > runLength) {
      runStart = start;
      runLength = end - start;
    }
  }
  const hex = (from: number, to: number): string =>
    groups
      .slice(from, to)
      .map((group) => group.toString(16))
      .join(':');
  if (runLength < 2) return hex(0, 8);
  return `${hex(0, runStart)}::${hex(runStart + runLength, 8)}`;
}

/** A range as an administrator would write it: dotted for an IPv4
 *  range, the short IPv6 form otherwise. */
export function rangeText(range: AddressRange): string {
  if (isIpv4Mapped(range.base) && range.prefix >= IPV4_OFFSET_BITS) {
    return `${range.base.subarray(12).join('.')}/${range.prefix - IPV4_OFFSET_BITS}`;
  }
  return `${ipv6Text(range.base)}/${range.prefix}`;
}
