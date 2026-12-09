/**
 * The reader of this machine's own interface addresses, over a table a
 * case hands in and over the machine the suite runs on.
 */

import { describe, expect, it } from 'vitest';
import { type AddressBytes, parseAddress, sameAddress } from '../../src/live/egress-rule/ip-range';
import { type InterfaceTable, machineAddresses } from '../../src/live/egress-rule/machine-addresses';

function address(text: string): AddressBytes {
  const parsed = parseAddress(text);
  if (parsed === undefined) throw new Error(`not an address: ${text}`);
  return parsed;
}

const has = (addresses: readonly AddressBytes[], text: string): boolean =>
  addresses.some((own) => sameAddress(own, address(text)));

const TABLE: InterfaceTable = {
  lo0: [
    {
      address: '127.0.0.1',
      netmask: '255.0.0.0',
      family: 'IPv4',
      mac: '00:00:00:00:00:00',
      internal: true,
      cidr: '127.0.0.1/8',
    },
    {
      address: '::1',
      netmask: 'ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff',
      family: 'IPv6',
      mac: '00:00:00:00:00:00',
      internal: true,
      cidr: '::1/128',
      scopeid: 0,
    },
  ],
  en0: [
    {
      address: '192.168.7.20',
      netmask: '255.255.255.0',
      family: 'IPv4',
      mac: '02:00:00:00:00:01',
      internal: false,
      cidr: '192.168.7.20/24',
    },
    {
      address: 'fe80::1c2d:3e4f:5a6b:7c8d%en0',
      netmask: 'ffff:ffff:ffff:ffff::',
      family: 'IPv6',
      mac: '02:00:00:00:00:01',
      internal: false,
      cidr: 'fe80::1c2d:3e4f:5a6b:7c8d/64',
      scopeid: 4,
    },
  ],
  utun3: [
    {
      address: 'fd26:7584:fd45::2',
      netmask: 'ffff:ffff:ffff:ffff::',
      family: 'IPv6',
      mac: '00:00:00:00:00:00',
      internal: false,
      cidr: 'fd26:7584:fd45::2/64',
      scopeid: 0,
    },
  ],
  awdl0: undefined,
};

describe('machineAddresses', () => {
  it('reads every address of every interface, internal ones among them', () => {
    const addresses = machineAddresses(TABLE);
    expect(addresses).toHaveLength(5);
    expect(has(addresses, '127.0.0.1')).toBe(true);
    expect(has(addresses, '::1')).toBe(true);
    expect(has(addresses, '192.168.7.20')).toBe(true);
    expect(has(addresses, 'fe80::1c2d:3e4f:5a6b:7c8d')).toBe(true);
    expect(has(addresses, 'fd26:7584:fd45::2')).toBe(true);
    expect(has(addresses, '192.168.7.21')).toBe(false);
  });

  it('answers nothing for a machine with no interface', () => {
    expect(machineAddresses({})).toEqual([]);
  });

  it('reads the machine it runs on when handed no table', () => {
    expect(has(machineAddresses(), '127.0.0.1')).toBe(true);
  });
});
