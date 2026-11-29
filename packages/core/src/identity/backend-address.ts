/**
 * One server address, however the administrator wrote it down. A person
 * is told a host, a `host:port`, or the URL of the server's web tab —
 * never a scheme and a port as separate facts — so the wizard takes one
 * string and this parser normalizes it into the canonical `ws://` /
 * `wss://` socket URL every dialer reads.
 *
 *   - `192.168.1.20`            → `ws://192.168.1.20:8137`   (a bare host takes the product's default port)
 *   - `oh.example.com:19337`    → `ws://oh.example.com:19337`
 *   - `::1`, `[::1]:8137`       → `ws://[::1]:8137`
 *   - `http://…` / `ws://…`     → `ws://…`                    (a typed scheme keeps its own default port)
 *   - `https://…` / `wss://…`   → `wss://…`
 *
 * A path, query or fragment is dropped: the socket lives at the origin.
 * Anything else (credentials, another scheme, no host) is null.
 */

/** The daemon's and the desktop app's default bind port. */
export const DEFAULT_BACKEND_PORT = 8137;

const SOCKET_SCHEMES: Readonly<Record<string, 'ws' | 'wss'>> = {
  'ws:': 'ws',
  'http:': 'ws',
  'wss:': 'wss',
  'https:': 'wss',
};

const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:\/\//i;

export function parseBackendAddress(raw: string): string | null {
  const text = raw.trim();
  if (!text) return null;
  const hasScheme = HAS_SCHEME.test(text);
  let candidate = text;
  if (!hasScheme) {
    // A bare IPv6 literal carries more than one colon and no brackets;
    // the URL parser needs it wrapped to tell it from `host:port`.
    const bareIpv6 = !text.startsWith('[') && (text.match(/:/g) ?? []).length > 1;
    candidate = `ws://${bareIpv6 ? `[${text}]` : text}`;
  }
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return null;
  }
  const scheme = SOCKET_SCHEMES[parsed.protocol];
  if (scheme === undefined || parsed.hostname === '' || parsed.username !== '' || parsed.password !== '') {
    return null;
  }
  const port = parsed.port !== '' ? parsed.port : hasScheme ? '' : String(DEFAULT_BACKEND_PORT);
  return port ? `${scheme}://${parsed.hostname}:${port}` : `${scheme}://${parsed.hostname}`;
}

const IPV4_LITERAL = /^\d{1,3}(\.\d{1,3}){3}$/;

/**
 * Suffixes no public name carries — mDNS, the special-use names of
 * RFC 6761 and RFC 8375, ICANN's `.internal`, and the private
 * namespaces RFC 6762 appendix G lists. What a hosts file or a site's
 * own DNS names a machine by.
 */
const PRIVATE_SUFFIXES: readonly string[] = [
  '.local',
  '.localhost',
  '.internal',
  '.intranet',
  '.private',
  '.lan',
  '.home',
  '.corp',
  '.test',
  '.home.arpa',
];

/**
 * A host that names a machine on this computer or its own network: an
 * IP literal, a single label (`localhost`, `build-box`) or a name under
 * a private suffix. Anything else reads as a public DNS name — the kind
 * a certificate is issued for — though a hosts file can point any name
 * anywhere, which only resolving it would tell.
 */
export function isPrivateBackendHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, '');
  if (host.startsWith('[') || IPV4_LITERAL.test(host) || !host.includes('.')) return true;
  return PRIVATE_SUFFIXES.some((suffix) => host.endsWith(suffix));
}

/**
 * The socket URLs to try for what a person typed, in order of
 * preference. A scheme or a port says where: one address, as
 * {@link parseBackendAddress} reads it. A bare private host is the
 * product's default port alone. A bare public name is the server's own
 * page first — `wss://name`, behind a certificate on 443 — and the
 * default port after it. Empty for an address that does not parse.
 */
export function backendAddressCandidates(raw: string): readonly string[] {
  const canonical = parseBackendAddress(raw);
  if (canonical === null) return [];
  const text = raw.trim();
  if (HAS_SCHEME.test(text)) return [canonical];
  const { hostname } = new URL(canonical);
  if (isPrivateBackendHost(hostname)) return [canonical];
  // A bare name and a typed `name:8137` canonicalize alike; only the
  // first left the port open.
  if (new URL(`ws://${text}`).port !== '') return [canonical];
  return [`wss://${hostname}`, canonical];
}
