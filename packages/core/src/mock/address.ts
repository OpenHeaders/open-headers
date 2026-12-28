/**
 * The address a mock answers on (the mocks plan — the address). A
 * running mock's is what its place says of it: the whole address where
 * the place gives a mock one (a server's one address for its mocks, a
 * path a mock), else the first host that answers, bare, and the port. A
 * stopped one's is known before Start where the desktop app runs it: the
 * port is saved with the mock. Stored nowhere.
 */

/** The host the desktop app lists first for a mock it runs. */
const DESKTOP_APP_HOST = '127.0.0.1';

/** The hosts a mock answers on for this computer alone. */
const THIS_COMPUTER: ReadonlySet<string> = new Set([DESKTOP_APP_HOST, '::1']);

interface AnsweringMock {
  addresses: readonly string[];
  port: number;
  address?: string;
}

/** A host and a port as a caller writes them — an IPv6 literal in its brackets. */
function addressAt(host: string, port: number): string {
  return `http://${host.includes(':') ? `[${host}]` : host}:${port}`;
}

/** The address that answers, as a caller writes it. */
export function runningMockAddress(running: AnsweringMock): string | null {
  if (running.address !== undefined) return running.address;
  const [host] = running.addresses;
  if (host === undefined) return null;
  return addressAt(host, running.port);
}

/**
 * The addresses a device on the network calls a running mock at: one a
 * host its place lists beyond this computer's own. None where the place
 * gives the mock one whole address.
 */
export function otherDeviceAddresses(running: AnsweringMock): string[] {
  if (running.address !== undefined) return [];
  return running.addresses.filter((host) => !THIS_COMPUTER.has(host)).map((host) => addressAt(host, running.port));
}

/** The address a mock saved with `port` answers on once the desktop app starts it there. */
export function savedMockAddress(port: number): string {
  return `http://${DESKTOP_APP_HOST}:${port}`;
}

/**
 * What tells one mock's address from another's at its place, for a pane
 * with no room for the whole: its path where the place answers a path a
 * mock, else its port.
 */
export function mockAddressTail(address: string): string {
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    return address;
  }
  if (url.pathname !== '/') return url.pathname;
  return url.port !== '' ? `:${url.port}` : url.host;
}
