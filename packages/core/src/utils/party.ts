/**
 * First or third party, decided in one place: a request is first party where it
 * goes to the site of the page that makes it — its registrable domain, every
 * subdomain and any port of it.
 *
 * It runs inside pages too: beside two modules of the same kind it imports
 * nothing, and must not bring the rest of core there.
 */

import { doesHostMatchDomains } from './host-match';
import { registrableDomain } from './registrable-domain';

export type Party = 'firstParty' | 'thirdParty';

/** Tells the party of each request `initiatorUrl` makes. A page with no site of
 *  its own is nobody's first party. */
export function partyFrom(initiatorUrl: string): (url: string) => Party {
  const site = registrableDomain(initiatorUrl);
  return (url) => {
    if (site === null) return 'thirdParty';
    try {
      return doesHostMatchDomains(new URL(url).hostname, [site]) ? 'firstParty' : 'thirdParty';
    } catch {
      return 'thirdParty';
    }
  };
}
