/**
 * Who may call a mock on the desktop app (the mocks plan — ruling 6).
 *
 * The Host is the sync server's own rule: an IP literal, `localhost` or
 * an mDNS name — a name a page's DNS cannot point here.
 *
 * Allowed without the mock naming them: a page served from this
 * computer, and our extension — by its pinned id on Chromium, by its
 * scheme on Firefox and Safari, where an install's origin is random.
 */

import { isIP } from 'node:net';
import { isExtensionOrigin, isKnownHost } from '../daemon/admission-matrix';
import type { MockPlacePolicy } from './who-may-call';

function isServedFromThisComputer(origin: string): boolean {
  let hostname: string;
  try {
    hostname = new URL(origin).hostname;
  } catch {
    return false;
  }
  return hostname === 'localhost' || hostname === '[::1]' || (isIP(hostname) === 4 && hostname.startsWith('127.'));
}

export const desktopMockPolicy: MockPlacePolicy = {
  ownsHost: (host) => isKnownHost(host, []),
  allowsOrigin: (origin) => isServedFromThisComputer(origin) || isExtensionOrigin(origin),
};
