/**
 * Who may call a mock on a server (the mocks plan — ruling 6, amended
 * at S8a).
 *
 * The Host is the server's one address for its mocks and no other: a
 * name the app itself answers to never answers a mock. A server whose
 * address is on this computer answers to `localhost` and to the
 * loopback literal alike.
 *
 * Allowed without the mock naming them: our extension alone, whose own
 * sends the browser marks as the extension's. A page of any site calls
 * a server's mock only once the mock names it.
 */

import { isExtensionOrigin } from '../daemon/admission-matrix';
import type { MockPlacePolicy } from './who-may-call';

const THIS_COMPUTER = ['localhost', '127.0.0.1'];

/** A Host as the address's scheme reads it: lower-cased, the scheme's own port left out. */
function hostOf(scheme: string, authority: string): string | null {
  try {
    return new URL(`${scheme}//${authority}`).host;
  } catch {
    return null;
  }
}

/** `address` is the server's address for its mocks: scheme and host, a port where it has one. */
export function createServerMockPolicy(address: string): MockPlacePolicy {
  const stated = new URL(address);
  const owned = new Set([stated.host]);
  if (THIS_COMPUTER.includes(stated.hostname)) {
    for (const name of THIS_COMPUTER) owned.add(stated.port === '' ? name : `${name}:${stated.port}`);
  }
  return {
    ownsHost: (host) => {
      if (host === undefined) return false;
      const called = hostOf(stated.protocol, host);
      return called !== null && owned.has(called);
    },
    allowsOrigin: isExtensionOrigin,
  };
}
