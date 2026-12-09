/**
 * The addresses of this machine's own interfaces, as the egress rule
 * compares them. Read when asked — an interface comes and goes while a
 * server runs — and the table is a parameter, so a case hands in its
 * own.
 */

import { networkInterfaces } from 'node:os';
import { type AddressBytes, parseAddress } from './ip-range';

export type InterfaceTable = ReturnType<typeof networkInterfaces>;

export function machineAddresses(interfaces: InterfaceTable = networkInterfaces()): AddressBytes[] {
  const addresses: AddressBytes[] = [];
  for (const entries of Object.values(interfaces)) {
    for (const entry of entries ?? []) {
      const address = parseAddress(entry.address);
      if (address !== undefined) addresses.push(address);
    }
  }
  return addresses;
}
