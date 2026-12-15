/**
 * The one address of this server a dialog shows for the other device to
 * type. A served tab is reached at the address its own bar shows, which
 * is the one that works from elsewhere; a host that is the server
 * itself shows the first address its network gave it, when it knows
 * one.
 */

import type { Host } from '@openheaders/ui/shared/host-vocabulary';

export interface ListenAddress {
  host: string;
  iface?: string;
}

const LOOPBACK = '127.0.0.1';

export function serverAddressShown(
  host: Host,
  listening?: { port: number; addresses: readonly ListenAddress[] },
): string | null {
  if (host === 'web') return window.location.host;
  if (listening === undefined) return null;
  const reachable = listening.addresses.find((address) => address.host !== LOOPBACK) ?? listening.addresses[0];
  return reachable === undefined ? null : `${reachable.host}:${listening.port}`;
}

/** This server as a command line takes it: a link, where the host knows its own. */
export function serverUrlShown(host: Host): string | null {
  return host === 'web' ? window.location.origin : null;
}

/**
 * The one link for a device with no box for a code: the page of this
 * server that hands it a token. A served tab's own origin serves it.
 */
export function pairingLinkShown(
  host: Host,
  code: string,
  links: ReadonlyArray<{ url: string; iface: string | null }>,
): string | null {
  if (host === 'web') return `${window.location.origin}/pair/${code}`;
  const reachable = links.find((link) => !link.url.includes(`//${LOOPBACK}:`)) ?? links[0];
  return reachable?.url ?? null;
}

/** The addresses besides the one shown, for the part a dialog keeps closed. */
export function otherAddresses(
  shown: string | null,
  listening: { port: number; addresses: readonly ListenAddress[] },
): Array<{ address: string; iface: string | null }> {
  return listening.addresses
    .map((address) => ({ address: `${address.host}:${listening.port}`, iface: address.iface ?? null }))
    .filter((entry) => entry.address !== shown);
}
