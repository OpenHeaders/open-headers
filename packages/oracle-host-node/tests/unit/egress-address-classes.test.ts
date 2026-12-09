/**
 * The egress rule's address classes — every written form of this
 * machine's own addresses a built server was measured to reach, each
 * range's two edges, and an IPv4 address carried inside an IPv6 one.
 */

import { describe, expect, it } from 'vitest';
import {
  type AddressClass,
  classifyAddress,
  isTranslatedRange,
  neverReachableClass,
} from '../../src/live/egress-rule/address-classes';
import { type AddressBytes, type AddressRange, parseAddress, parseRange } from '../../src/live/egress-rule/ip-range';

function address(text: string): AddressBytes {
  const parsed = parseAddress(text);
  if (parsed === undefined) throw new Error(`not an address: ${text}`);
  return parsed;
}

function range(text: string): AddressRange {
  const parsed = parseRange(text);
  if (parsed === undefined) throw new Error(`not a range: ${text}`);
  return parsed;
}

/** This machine's interfaces in these cases: a private address, a
 *  unique-local one and a public one. */
const OWN = ['192.168.7.20', 'fd26:7584:fd45::2', '93.184.216.34'].map(address);

const classOf = (text: string): AddressClass => classifyAddress(address(text), OWN);

/** The host a dial is handed for a URL, as the URL parser writes it. */
const dialedHost = (url: string): string => new URL(url).hostname.replace(/^\[|\]$/g, '');

describe('the written forms of this machine a server was measured to reach', () => {
  it.each([
    ['http://127.0.0.1:8080/', '127.0.0.1'],
    ['http://2130706433:8080/', '127.0.0.1'],
    ['http://0x7f000001:8080/', '127.0.0.1'],
    ['http://127.1:8080/', '127.0.0.1'],
    ['http://0177.0.0.1:8080/', '127.0.0.1'],
    ['http://0:8080/', '0.0.0.0'],
    ['http://0.0.0.0:8080/', '0.0.0.0'],
    ['http://[::1]:8080/', '::1'],
    ['http://[::]:8080/', '::'],
    ['http://[::ffff:127.0.0.1]:8080/', '::ffff:7f00:1'],
    ['http://192.168.7.20:8080/', '192.168.7.20'],
  ])('%s is dialed as %s, its own machine', (url, host) => {
    expect(dialedHost(url)).toBe(host);
    expect(classOf(host)).toBe('own-machine');
  });

  it.each([
    ['http://169.254.169.254/latest/meta-data/', '169.254.169.254'],
    ['http://0xa9fea9fe/latest/meta-data/', '169.254.169.254'],
  ])('%s is dialed as %s, a metadata address', (url, host) => {
    expect(dialedHost(url)).toBe(host);
    expect(classOf(host)).toBe('metadata');
  });

  it('a name is no address: what it resolves to is what is classed', () => {
    expect(parseAddress(dialedHost('http://localhost:8080/'))).toBeUndefined();
    expect(parseAddress(dialedHost('http://outside.openheaders.io:8080/'))).toBeUndefined();
    expect(classOf('127.0.0.1')).toBe('own-machine');
    expect(classOf('::1')).toBe('own-machine');
  });
});

describe('classifyAddress', () => {
  it.each<[string, AddressClass]>([
    ['127.0.0.0', 'own-machine'],
    ['127.255.255.255', 'own-machine'],
    ['126.255.255.255', 'public'],
    ['128.0.0.0', 'public'],
    ['0.0.0.0', 'own-machine'],
    ['0.255.255.255', 'own-machine'],
    ['1.0.0.0', 'public'],
    ['::1', 'own-machine'],
    ['::', 'own-machine'],
    ['::2', 'private'],
    ['::ffff:127.0.0.1', 'own-machine'],
    ['::ffff:0.0.0.0', 'own-machine'],
    ['192.168.7.20', 'own-machine'],
    ['::ffff:192.168.7.20', 'own-machine'],
    ['192.168.7.21', 'private'],
    ['fd26:7584:fd45::2', 'own-machine'],
    ['fd26:7584:fd45::3', 'private'],
    ['93.184.216.34', 'own-machine'],
    ['93.184.216.35', 'public'],
  ])('%s is %s', (text, expected) => {
    expect(classOf(text)).toBe(expected);
  });

  it('knows an interface address only from the table it is handed', () => {
    expect(classifyAddress(address('192.168.7.20'), [])).toBe('private');
    expect(classifyAddress(address('93.184.216.34'), [])).toBe('public');
    expect(classifyAddress(address('127.0.0.1'), [])).toBe('own-machine');
  });

  it.each<[string, AddressClass]>([
    ['169.254.0.0', 'metadata'],
    ['169.254.169.254', 'metadata'],
    ['169.254.170.2', 'metadata'],
    ['169.254.255.255', 'metadata'],
    ['169.253.255.255', 'public'],
    ['169.255.0.0', 'public'],
    ['fe80::', 'metadata'],
    ['fe80::1', 'metadata'],
    ['fe80::a9fe:a9fe', 'metadata'],
    ['febf:ffff:ffff:ffff:ffff:ffff:ffff:ffff', 'metadata'],
    ['fe7f:ffff::1', 'private'],
    ['fec0::', 'private'],
    ['100.100.100.200', 'metadata'],
    ['100.100.100.199', 'private'],
    ['100.100.100.201', 'private'],
    ['168.63.129.16', 'metadata'],
    ['168.63.129.15', 'public'],
    ['168.63.129.17', 'public'],
    ['fd00:ec2::254', 'metadata'],
    ['fd00:ec2::23', 'metadata'],
    ['fd00:ec2::253', 'private'],
    ['fd20:ce::254', 'metadata'],
    ['fd20:ce::253', 'private'],
    ['fd00:c1::a9fe:a9fe', 'metadata'],
    ['fd00:c1::a9fe:a9ff', 'private'],
    ['::ffff:169.254.169.254', 'metadata'],
  ])('%s is %s', (text, expected) => {
    expect(classOf(text)).toBe(expected);
  });

  it.each<[string, string, string, string, string]>([
    ['10.0.0.0/8', '10.0.0.0', '10.255.255.255', '9.255.255.255', '11.0.0.0'],
    ['100.64.0.0/10', '100.64.0.0', '100.127.255.255', '100.63.255.255', '100.128.0.0'],
    ['172.16.0.0/12', '172.16.0.0', '172.31.255.255', '172.15.255.255', '172.32.0.0'],
    ['192.0.0.0/24', '192.0.0.0', '192.0.0.255', '191.255.255.255', '192.0.1.0'],
    ['192.0.2.0/24', '192.0.2.0', '192.0.2.255', '192.0.1.255', '192.0.3.0'],
    ['192.88.99.0/24', '192.88.99.0', '192.88.99.255', '192.88.98.255', '192.88.100.0'],
    ['192.168.0.0/16', '192.168.0.0', '192.168.255.255', '192.167.255.255', '192.169.0.0'],
    ['198.18.0.0/15', '198.18.0.0', '198.19.255.255', '198.17.255.255', '198.20.0.0'],
    ['198.51.100.0/24', '198.51.100.0', '198.51.100.255', '198.51.99.255', '198.51.101.0'],
    ['203.0.113.0/24', '203.0.113.0', '203.0.113.255', '203.0.112.255', '203.0.114.0'],
    ['2001::/23', '2001::', '2001:1ff:ffff:ffff:ffff:ffff:ffff:ffff', '2000:ffff::1', '2001:200::'],
    ['2001:db8::/32', '2001:db8::', '2001:db8:ffff:ffff:ffff:ffff:ffff:ffff', '2001:db7:ffff::1', '2001:db9::'],
    ['2002::/16', '2002::', '2002:ffff:ffff:ffff:ffff:ffff:ffff:ffff', '2001:ffff::1', '2003::'],
    ['3fff::/20', '3fff::', '3fff:fff:ffff:ffff:ffff:ffff:ffff:ffff', '3ffe:ffff::1', '3fff:1000::'],
  ])('%s is private from %s to %s, and public at %s and %s', (_block, first, last, before, after) => {
    expect(classOf(first)).toBe('private');
    expect(classOf(last)).toBe('private');
    expect(classOf(before)).toBe('public');
    expect(classOf(after)).toBe('public');
  });

  it.each([
    '224.0.0.0',
    '239.255.255.255',
    '240.0.0.0',
    '255.255.255.255',
    '::7f00:1',
    '100::1',
    '64:ff9b:1::1',
    '1fff:ffff::1',
    '4000::',
    '5f00::1',
    'e000::1',
    'fc00::',
    'fd12:3456:789a::1',
    'ff02::1',
    'ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff',
    '::ffff:10.0.0.5',
  ])('%s is private', (text) => {
    expect(classOf(text)).toBe('private');
  });

  it.each([
    '1.1.1.1',
    '8.8.8.8',
    '223.255.255.255',
    '192.31.196.1',
    '192.52.193.1',
    '192.175.48.1',
    '2000::',
    '2600::1',
    '2620:4f:8000::1',
    '3ffe::1',
    '3fff:ffff:ffff:ffff:ffff:ffff:ffff:ffff',
    '::ffff:8.8.8.8',
  ])('%s is public', (text) => {
    expect(classOf(text)).toBe('public');
  });

  it.each<[string, AddressClass]>([
    ['64:ff9b::7f00:1', 'own-machine'],
    ['64:ff9b::c0a8:714', 'own-machine'],
    ['64:ff9b::a9fe:a9fe', 'metadata'],
    ['64:ff9b::a00:5', 'private'],
    ['64:ff9b::808:808', 'public'],
    ['64:ff9a:ffff:ffff:ffff:ffff:808:808', 'private'],
    ['64:ff9b::1:808:808', 'private'],
  ])('a translated address is what the IPv4 address it carries is: %s is %s', (text, expected) => {
    expect(classOf(text)).toBe(expected);
  });
});

describe('neverReachableClass', () => {
  it.each<[string, 'own-machine' | 'metadata' | undefined]>([
    ['127.0.0.1', 'own-machine'],
    ['127.0.0.0/8', 'own-machine'],
    ['127.64.0.0/10', 'own-machine'],
    ['0.0.0.0', 'own-machine'],
    ['0.0.0.0/8', 'own-machine'],
    ['::1', 'own-machine'],
    ['::', 'own-machine'],
    ['::ffff:127.0.0.1', 'own-machine'],
    ['169.254.169.254', 'metadata'],
    ['169.254.0.0/16', 'metadata'],
    ['fe80::/10', 'metadata'],
    ['fe80::/64', 'metadata'],
    ['100.100.100.200', 'metadata'],
    ['168.63.129.16', 'metadata'],
    ['fd00:ec2::254', 'metadata'],
    ['fd00:ec2::23', 'metadata'],
    ['fd20:ce::254', 'metadata'],
    ['fd00:c1::a9fe:a9fe', 'metadata'],
    ['126.0.0.0/7', undefined],
    ['0.0.0.0/7', undefined],
    ['0.0.0.0/0', undefined],
    ['::/0', undefined],
    ['169.254.0.0/15', undefined],
    ['100.64.0.0/10', undefined],
    ['fc00::/7', undefined],
    ['fd00:ec2::/32', undefined],
    ['10.0.0.0/8', undefined],
    ['192.168.7.20', undefined],
  ])('%s: %s', (text, expected) => {
    expect(neverReachableClass(range(text))).toBe(expected);
  });
});

describe('isTranslatedRange', () => {
  it('knows a range written in the translation prefix', () => {
    expect(isTranslatedRange(range('64:ff9b::/96'))).toBe(true);
    expect(isTranslatedRange(range('64:ff9b::a00:0/104'))).toBe(true);
    expect(isTranslatedRange(range('64:ff9b::a00:5'))).toBe(true);
    expect(isTranslatedRange(range('64:ff9b::/95'))).toBe(false);
    expect(isTranslatedRange(range('64:ff9b:1::/48'))).toBe(false);
    expect(isTranslatedRange(range('10.0.0.0/8'))).toBe(false);
  });
});
