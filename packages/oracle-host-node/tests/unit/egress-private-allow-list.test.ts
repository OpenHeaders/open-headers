/**
 * The administrator's list of private addresses — what it takes, what
 * it refuses in a sentence, and what it holds.
 */

import { describe, expect, it } from 'vitest';
import { type AddressBytes, parseAddress } from '../../src/live/egress-rule/ip-range';
import {
  EMPTY_PRIVATE_ALLOW_LIST,
  type PrivateAllowList,
  parsePrivateAllowList,
} from '../../src/live/egress-rule/private-allow-list';

function address(text: string): AddressBytes {
  const parsed = parseAddress(text);
  if (parsed === undefined) throw new Error(`not an address: ${text}`);
  return parsed;
}

function listOf(...written: string[]): PrivateAllowList {
  const parsed = parsePrivateAllowList(written);
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed.list;
}

const errorOf = (...written: string[]): string | undefined => {
  const parsed = parsePrivateAllowList(written);
  return parsed.ok ? undefined : parsed.error;
};

describe('parsePrivateAllowList', () => {
  it('takes addresses and ranges, and writes each as a range', () => {
    expect(
      listOf('10.0.0.0/8', ' 192.168.7.20 ', 'fd12:3456::/32', 'FD00::1', '::ffff:172.16.0.0/108').entries,
    ).toEqual(['10.0.0.0/8', '192.168.7.20/32', 'fd12:3456::/32', 'fd00::1/128', '172.16.0.0/12']);
    expect(listOf().entries).toEqual([]);
  });

  it.each([
    'intranet.openheaders.io',
    'localhost',
    '',
    '10.0.0.0/33',
    '10.0.0/8',
    '10.0.0.0-10.0.0.9',
    '10.*.*.*',
    '[fd00::1]',
    'http://10.0.0.5/',
    '10.0.0.5:8080',
  ])('refuses %j, which is no address and no range', (entry) => {
    expect(errorOf('10.0.0.0/8', entry)).toBe(
      `'${entry}' is not an IP address or a range such as 10.0.0.0/8 — names are not listed`,
    );
  });

  it('refuses a range with bits set past its prefix, and names the range', () => {
    expect(errorOf('10.1.2.3/8')).toBe("'10.1.2.3/8' is not a range — did you mean 10.0.0.0/8?");
    expect(errorOf('192.168.7.20/24')).toBe("'192.168.7.20/24' is not a range — did you mean 192.168.7.0/24?");
    expect(errorOf('fd12:3456::1/32')).toBe("'fd12:3456::1/32' is not a range — did you mean fd12:3456::/32?");
  });

  it.each(['127.0.0.1', '127.0.0.0/8', '0.0.0.0', '::1', '::', '::ffff:127.0.0.1'])(
    'refuses %s, this machine’s own address',
    (entry) => {
      expect(errorOf(entry)).toBe(`'${entry}' is this machine's own address, which a server never sends to`);
    },
  );

  it.each([
    '169.254.169.254',
    '169.254.0.0/16',
    'fe80::/10',
    '100.100.100.200',
    '168.63.129.16',
    'fd00:ec2::254',
    'fd00:ec2::23',
    'fd20:ce::254',
    'fd00:c1::a9fe:a9fe',
  ])('refuses %s, a metadata address', (entry) => {
    expect(errorOf(entry)).toBe(`'${entry}' is a link-local or cloud metadata address, which a server never sends to`);
  });

  it('refuses a range written in the translation prefix', () => {
    expect(errorOf('64:ff9b::a00:0/104')).toBe(
      "'64:ff9b::a00:0/104' is a translated address — list the IPv4 range it carries",
    );
  });

  it('says the first entry it cannot take', () => {
    expect(errorOf('10.0.0.0/8', '127.0.0.1', 'localhost')).toBe(
      "'127.0.0.1' is this machine's own address, which a server never sends to",
    );
  });
});

describe('a list', () => {
  it('holds what its ranges hold, an IPv4 address in its mapped form too', () => {
    const list = listOf('10.0.0.0/8', '192.168.7.20', 'fd12:3456::/32');
    expect(list.holds(address('10.0.0.5'))).toBe(true);
    expect(list.holds(address('10.255.255.255'))).toBe(true);
    expect(list.holds(address('::ffff:10.0.0.5'))).toBe(true);
    expect(list.holds(address('11.0.0.0'))).toBe(false);
    expect(list.holds(address('192.168.7.20'))).toBe(true);
    expect(list.holds(address('192.168.7.21'))).toBe(false);
    expect(list.holds(address('fd12:3456:789a::1'))).toBe(true);
    expect(list.holds(address('fd12:3457::1'))).toBe(false);
  });

  it('holds a translated address by the IPv4 address it carries', () => {
    const list = listOf('10.0.0.0/8');
    expect(list.holds(address('64:ff9b::a00:5'))).toBe(true);
    expect(list.holds(address('64:ff9b::b00:5'))).toBe(false);
  });

  it('takes a wide range that contains an address no list opens', () => {
    expect(listOf('100.64.0.0/10', 'fc00::/7', '0.0.0.0/0', '::/0').entries).toEqual([
      '100.64.0.0/10',
      'fc00::/7',
      '0.0.0.0/0',
      '::/0',
    ]);
  });

  it('holds nothing when empty', () => {
    expect(EMPTY_PRIVATE_ALLOW_LIST.entries).toEqual([]);
    expect(EMPTY_PRIVATE_ALLOW_LIST.holds(address('10.0.0.5'))).toBe(false);
  });
});
