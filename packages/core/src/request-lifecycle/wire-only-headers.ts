/**
 * The request headers only the wire holds.
 *
 * A capture reads a request twice: as it left the page — the debugger's
 * request event, the browser's request events — and as it went out on the
 * wire. A header the second reading holds and the first does not was written
 * by the browser once the page was done with the request: the `Cache-Control`
 * and `Pragma` of a cache mode, the `If-None-Match` of a revalidation, the
 * host, the cookie. The page's code never set it, so a request the page makes
 * again leaves it to the browser.
 */

/**
 * The names, in lower case and in the wire's order, of the wire's headers
 * the earlier reading of the same request does not hold.
 */
export function wireOnlyHeaderNames(wire: Iterable<string>, before: Iterable<string>): string[] {
  const held = new Set<string>();
  for (const name of before) held.add(name.toLowerCase());
  const only = new Set<string>();
  for (const name of wire) {
    const lowerName = name.toLowerCase();
    if (!held.has(lowerName)) only.add(lowerName);
  }
  return [...only];
}
