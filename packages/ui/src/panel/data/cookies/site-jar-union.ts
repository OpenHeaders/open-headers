/**
 * One list out of several hosts' site jars. A cookie several hosts
 * share (a domain cookie) is one row; each row keeps the URL it was
 * read through — the one its not-sent note is explained against and
 * its document re-reads — preferring a host the cookie is sent to.
 * Pure.
 */

import { jarCookieRowKey, type SiteJarCookie } from './cookie-jar-cache';

export interface HostSiteJar {
  url: string;
  cookies: readonly SiteJarCookie[];
}

/** A jar row of the union: `sendable` reads "sent to one of the listed
 *  hosts", `scopeUrl` is the host URL that verdict came from. */
export interface ScopedJarCookie extends SiteJarCookie {
  scopeUrl: string;
}

export function unionSiteJars(jars: readonly HostSiteJar[]): ScopedJarCookie[] {
  const rows = new Map<string, ScopedJarCookie>();
  for (const { url, cookies } of jars) {
    for (const cookie of cookies) {
      const key = jarCookieRowKey(cookie);
      const held = rows.get(key);
      if (held === undefined || (!held.sendable && cookie.sendable)) rows.set(key, { ...cookie, scopeUrl: url });
    }
  }
  return [...rows.values()];
}
