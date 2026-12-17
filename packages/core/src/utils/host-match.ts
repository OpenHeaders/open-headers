/**
 * Test a hostname against a DNR-style domain list: a domain matches the
 * host itself and every subdomain (`openheaders.com` matches both
 * `openheaders.com` and `app.openheaders.com`). Mirrors Chrome's
 * `initiatorDomains` / `excludedInitiatorDomains` semantics.
 *
 * A module of its own with nothing imported: a script in every page runs it
 * too, and must not bring the rest of core there.
 */
export function doesHostMatchDomains(host: string, domains: readonly string[]): boolean {
  const h = host.toLowerCase();
  for (const d of domains) {
    const domain = d.trim().toLowerCase();
    if (!domain) continue;
    if (h === domain || h.endsWith(`.${domain}`)) return true;
  }
  return false;
}
