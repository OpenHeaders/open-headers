/**
 * The addresses a device on the network calls this computer at, read
 * from what the system lists: this computer's own left out, an IPv6
 * address of one link alone left out, each address once.
 */

import { describe, expect, it } from 'vitest';
import { type NetworkInterfaces, networkAddressesOf } from '../../src/mock';

const V4 = { family: 'IPv4', netmask: '255.255.255.0', mac: '00:00:00:00:00:00', internal: false } as const;
const V6 = { family: 'IPv6', netmask: 'ffff:ffff:ffff:ffff::', mac: '00:00:00:00:00:00', internal: false } as const;

const MACHINE: NetworkInterfaces = {
  lo0: [
    { ...V4, address: '127.0.0.1', cidr: '127.0.0.1/8', internal: true },
    { ...V6, address: '::1', cidr: '::1/128', internal: true, scopeid: 0 },
  ],
  en0: [
    { ...V6, address: 'fe80::1c2d:3e4f:5a6b:7c8d', cidr: 'fe80::1c2d:3e4f:5a6b:7c8d/64', scopeid: 11 },
    { ...V4, address: '192.168.1.20', cidr: '192.168.1.20/24' },
    { ...V6, address: '2001:db8::20', cidr: '2001:db8::20/64', scopeid: 0 },
  ],
  utun4: [{ ...V4, address: '10.8.0.3', cidr: '10.8.0.3/24' }],
  bridge0: [{ ...V4, address: '192.168.1.20', cidr: '192.168.1.20/24' }],
  down0: undefined,
};

describe('the network addresses of a machine', () => {
  it('are every address but its own and those of one link alone, each once, in the system’s order', () => {
    expect(networkAddressesOf(MACHINE)).toEqual(['192.168.1.20', '2001:db8::20', '10.8.0.3']);
  });

  it('are none on a machine with no network', () => {
    expect(networkAddressesOf({ lo0: MACHINE.lo0 })).toEqual([]);
    expect(networkAddressesOf({})).toEqual([]);
  });
});
