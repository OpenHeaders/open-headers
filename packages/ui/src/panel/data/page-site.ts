/**
 * The inspected page as a site — its origin, its host and the
 * registrable domain the host sits under — and how another host
 * relates to it. Pure; the one place the panel decides "another host
 * of this page's own site" (the request list's Subdomain filter, the
 * Storage window's cookie hosts).
 */

import { registrableDomain } from '@openheaders/core/utils';

export interface PageSite {
  origin: string;
  host: string;
  /** `null` when the origin has no host to read a domain from. */
  domain: string | null;
}

export function readPageSite(origin: string): PageSite {
  const domain = registrableDomain(origin);
  return { origin, host: domain === null ? '' : new URL(origin).hostname, domain };
}

/**
 * Whether `host` is another host under the page's registrable domain —
 * `api.openheaders.com` from `app.openheaders.com`, the apex from a
 * subdomain. The page's own host is not one.
 */
export function isSiblingHost(host: string, site: PageSite): boolean {
  const { domain } = site;
  if (domain === null) return false;
  return host !== site.host && (host === domain || host.endsWith(`.${domain}`));
}
