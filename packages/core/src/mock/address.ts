/**
 * The address a mock answers on (the mocks plan — the address). A
 * running mock's is made from what its place lists of it: the hosts
 * that answer, bare, and the port. A stopped one's is known before
 * Start where the desktop app runs it: the port is saved with the mock.
 * Stored nowhere.
 */

/** The host the desktop app lists first for a mock it runs. */
const DESKTOP_APP_HOST = '127.0.0.1';

/** The first address that answers, as a caller writes it — an IPv6 literal in its brackets. */
export function runningMockAddress(running: { addresses: readonly string[]; port: number }): string | null {
  const [host] = running.addresses;
  if (host === undefined) return null;
  return `http://${host.includes(':') ? `[${host}]` : host}:${running.port}`;
}

/** The address a mock saved with `port` answers on once the desktop app starts it there. */
export function savedMockAddress(port: number): string {
  return `http://${DESKTOP_APP_HOST}:${port}`;
}
