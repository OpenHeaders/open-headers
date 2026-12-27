/**
 * The address a running mock answers on (the mocks plan — the address),
 * made from what its place lists of it: the hosts that answer, bare,
 * and the port. Stored nowhere.
 */

/** The first address that answers, as a caller writes it — an IPv6 literal in its brackets. */
export function runningMockAddress(running: { addresses: readonly string[]; port: number }): string | null {
  const [host] = running.addresses;
  if (host === undefined) return null;
  return `http://${host.includes(':') ? `[${host}]` : host}:${running.port}`;
}
