/**
 * The addresses a device on the network calls this computer at (the
 * mocks plan — ruling 6): every address the system lists that is not
 * this computer's own. An IPv6 address that holds on one link alone is
 * left out — it answers only beside its interface's name, which no
 * caller writes.
 */

import { type NetworkInterfaceInfo, networkInterfaces } from 'node:os';

export type NetworkInterfaces = NodeJS.Dict<NetworkInterfaceInfo[]>;

/** The addresses among `interfaces` a device on the network can call, each once, in the system's order. */
export function networkAddressesOf(interfaces: NetworkInterfaces): string[] {
  const addresses = new Set<string>();
  for (const infos of Object.values(interfaces)) {
    for (const info of infos ?? []) {
      if (info.internal) continue;
      if (info.family === 'IPv6' && info.scopeid !== 0) continue;
      addresses.add(info.address);
    }
  }
  return [...addresses];
}

/** This computer's network addresses as the system lists them now. */
export function networkAddresses(): string[] {
  return networkAddressesOf(networkInterfaces());
}
