/**
 * The egress rule's address arithmetic — a written address as sixteen
 * bytes and a range as a prefix of them, held equal to the runtime's
 * own block list over generated addresses.
 */

import { BlockList } from 'node:net';
import { describe, expect, it } from 'vitest';
import {
  type AddressBytes,
  alignedRange,
  parseAddress,
  parseRange,
  rangeCovers,
  rangeHolds,
  rangeText,
  sameAddress,
} from '../../src/live/egress-rule/ip-range';

/** Every group written out, so the text owes nothing to the parser under test. */
function fullIpv6Text(bytes: AddressBytes): string {
  const groups: string[] = [];
  for (let index = 0; index < 16; index += 2) {
    groups.push((((bytes[index] ?? 0) << 8) | (bytes[index + 1] ?? 0)).toString(16));
  }
  return groups.join(':');
}

function mustParse(text: string): AddressBytes {
  const parsed = parseAddress(text);
  if (parsed === undefined) throw new Error(`not an address: ${text}`);
  return parsed;
}

/** A fixed sequence, so a red names the same addresses on every run. */
function sequence(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state;
  };
}

describe('parseAddress', () => {
  it('holds an IPv4 address in its mapped place', () => {
    expect(Array.from(mustParse('192.0.2.7'))).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0xff, 0xff, 192, 0, 2, 7]);
    expect(sameAddress(mustParse('127.0.0.1'), mustParse('::ffff:127.0.0.1'))).toBe(true);
    expect(sameAddress(mustParse('127.0.0.1'), mustParse('::ffff:7f00:1'))).toBe(true);
  });

  it.each([
    '::',
    '::1',
    '1::',
    '1::8',
    '1:2:3:4:5:6:7:8',
    '2001:db8::8:800:200c:417a',
    'fe80::1',
    'fd00:ec2::254',
    '::ffff:192.0.2.1',
    '64:ff9b::192.0.2.1',
    '1:2:3:4:5:6:1.2.3.4',
    '2001:DB8::A',
  ])('reads %s as the runtime does', (text) => {
    const list = new BlockList();
    list.addAddress(text, 'ipv6');
    expect(list.check(fullIpv6Text(mustParse(text)), 'ipv6')).toBe(true);
  });

  it('drops an IPv6 zone', () => {
    expect(sameAddress(mustParse('fe80::1%en0'), mustParse('fe80::1'))).toBe(true);
  });

  it.each([
    'localhost',
    'api.openheaders.io',
    '',
    '127.1',
    '2130706433',
    '0x7f000001',
    '0177.0.0.1',
    '256.0.0.1',
    '1.2.3',
    '[::1]',
    '::1/128',
    '1:2:3',
  ])('answers nothing for %j, which is no address', (text) => {
    expect(parseAddress(text)).toBeUndefined();
  });
});

describe('parseRange', () => {
  it('counts an IPv4 prefix in the address’s own bits', () => {
    expect(parseRange('10.0.0.0/8')?.prefix).toBe(104);
    expect(parseRange('0.0.0.0/0')?.prefix).toBe(96);
    expect(parseRange('192.0.2.7')?.prefix).toBe(128);
    expect(parseRange('fc00::/7')?.prefix).toBe(7);
    expect(parseRange('::/0')?.prefix).toBe(0);
    expect(parseRange('::1')?.prefix).toBe(128);
  });

  it.each([
    '10.0.0.0/33',
    'fc00::/129',
    '10.0.0.0/',
    '10.0.0.0/-1',
    '10.0.0.0/8/8',
    '10.0.0.0/ 8',
    '10.0.0.0/0x8',
    'intranet.openheaders.io/24',
    '/8',
  ])('answers nothing for %j', (text) => {
    expect(parseRange(text)).toBeUndefined();
  });

  it('keeps the base as written, and aligns it when asked', () => {
    const written = parseRange('10.1.2.3/8');
    expect(written).toBeDefined();
    if (written === undefined) return;
    expect(rangeText(written)).toBe('10.1.2.3/8');
    expect(rangeText(alignedRange(written))).toBe('10.0.0.0/8');
    const odd = parseRange('fdff:ffff::/7');
    expect(odd && rangeText(alignedRange(odd))).toBe('fc00::/7');
  });
});

describe('rangeHolds', () => {
  it('answers as the runtime’s block list does, over generated IPv4 addresses', () => {
    const next = sequence(0x1234abcd);
    let held = 0;
    for (let round = 0; round < 2000; round++) {
      const prefix = next() % 33;
      const base = [next() & 0xff, next() & 0xff, next() & 0xff, next() & 0xff];
      const near = [...base];
      const bit = next() % 32;
      near[bit >> 3] = (near[bit >> 3] ?? 0) ^ (0x80 >> (bit & 7));
      const range = parseRange(`${base.join('.')}/${prefix}`);
      expect(range).toBeDefined();
      if (range === undefined) return;
      const list = new BlockList();
      list.addSubnet(base.join('.'), prefix, 'ipv4');
      for (const address of [base.join('.'), near.join('.')]) {
        const expected = list.check(address, 'ipv4');
        expect(rangeHolds(range, mustParse(address)), `${address} in ${base.join('.')}/${prefix}`).toBe(expected);
        expect(rangeHolds(range, mustParse(`::ffff:${address}`)), `mapped ${address}`).toBe(expected);
        if (expected) held++;
      }
    }
    expect(held).toBeGreaterThan(2000);
    expect(held).toBeLessThan(4000);
  });

  it('answers as the runtime’s block list does, over generated IPv6 addresses', () => {
    const next = sequence(0x0badcafe);
    let held = 0;
    for (let round = 0; round < 2000; round++) {
      const prefix = next() % 129;
      const base = new Uint8Array(16).map(() => next() & 0xff);
      const near = Uint8Array.from(base);
      const bit = next() % 128;
      near[bit >> 3] = (near[bit >> 3] ?? 0) ^ (0x80 >> (bit & 7));
      const baseText = fullIpv6Text(base);
      const range = parseRange(`${baseText}/${prefix}`);
      expect(range).toBeDefined();
      if (range === undefined) return;
      const list = new BlockList();
      list.addSubnet(baseText, prefix, 'ipv6');
      for (const address of [baseText, fullIpv6Text(near)]) {
        const expected = list.check(address, 'ipv6');
        expect(rangeHolds(range, mustParse(address)), `${address} in ${baseText}/${prefix}`).toBe(expected);
        if (expected) held++;
      }
    }
    expect(held).toBeGreaterThan(2000);
    expect(held).toBeLessThan(4000);
  });

  it('holds every address at a prefix of nothing, and one at a whole one', () => {
    const all = parseRange('::/0');
    const one = parseRange('192.0.2.7');
    expect(all && rangeHolds(all, mustParse('192.0.2.7'))).toBe(true);
    expect(all && rangeHolds(all, mustParse('2001:db8::1'))).toBe(true);
    expect(one && rangeHolds(one, mustParse('192.0.2.7'))).toBe(true);
    expect(one && rangeHolds(one, mustParse('192.0.2.6'))).toBe(false);
  });
});

describe('rangeCovers', () => {
  const covers = (outer: string, inner: string): boolean => {
    const a = parseRange(outer);
    const b = parseRange(inner);
    if (a === undefined || b === undefined) throw new Error('not a range');
    return rangeCovers(a, b);
  };

  it('says a range lies inside a wider one, and never the other way', () => {
    expect(covers('127.0.0.0/8', '127.0.0.1')).toBe(true);
    expect(covers('127.0.0.0/8', '127.0.0.0/8')).toBe(true);
    expect(covers('127.0.0.0/8', '127.5.0.0/16')).toBe(true);
    expect(covers('127.0.0.0/8', '0.0.0.0/0')).toBe(false);
    expect(covers('127.0.0.0/8', '126.0.0.0/7')).toBe(false);
    expect(covers('100.100.100.200/32', '100.64.0.0/10')).toBe(false);
    expect(covers('fe80::/10', 'fe80::1')).toBe(true);
    expect(covers('fe80::/10', 'fc00::/7')).toBe(false);
    expect(covers('::ffff:0:0/96', '10.0.0.0/8')).toBe(true);
  });
});

describe('rangeText', () => {
  it.each([
    '10.0.0.0/8',
    '0.0.0.0/0',
    '192.0.2.7/32',
    'fc00::/7',
    '::/0',
    '::1/128',
    '2001:db8::/32',
    'fd00:ec2::254/128',
    '1:0:0:2::/64',
    '1::2:0:0:3/128',
    '1:2:3:4:5:6:7:8/128',
    '1:0:2:3:4:5:6:7/128',
    '::ffff:0:0/95',
  ])('writes %s as an administrator would', (text) => {
    const range = parseRange(text);
    expect(range && rangeText(range)).toBe(text);
  });

  it('writes a range of mapped addresses as the IPv4 range it is', () => {
    const all = parseRange('::ffff:0:0/96');
    const some = parseRange('::ffff:10.0.0.0/104');
    expect(all && rangeText(all)).toBe('0.0.0.0/0');
    expect(some && rangeText(some)).toBe('10.0.0.0/8');
  });

  it('reads back what it wrote, over generated ranges', () => {
    const next = sequence(0x5eed5eed);
    for (let round = 0; round < 500; round++) {
      const base = new Uint8Array(16).map(() => ((next() & 3) === 0 ? next() & 0xff : 0));
      const range = alignedRange({ base, prefix: next() % 129 });
      const again = parseRange(rangeText(range));
      expect(again?.prefix, rangeText(range)).toBe(range.prefix);
      expect(again && sameAddress(again.base, range.base), rangeText(range)).toBe(true);
    }
  });
});
