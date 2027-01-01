/**
 * What a remote's address is, and whether its caller may name it.
 *
 * An address a caller names is handed to git as it stands, and git
 * decides from its text alone what runs: a program, a network
 * transport, or a read of the host's own disk. So the text is read
 * HERE the way git reads it, before git is asked anything.
 *
 *   - A remote's address is a network address for anyone but the host's
 *     operator: a folder of the host, and an address that runs a
 *     program, are the operator's alone to name.
 *   - The network schemes are the four git itself holds as always safe.
 *
 * The reading follows git's own order (`transport_get`, then
 * `url_is_local_not_ssh`): a name before `::` is a program of that
 * name; `scheme://` is that scheme, compared as written; with neither,
 * a colon ahead of any slash makes the short ssh form — unless a `://`
 * follows, which git takes for a protocol it does not know — and
 * anything else is a path of the host.
 */

/** An address as git reads it. */
export type RemoteAddressForm =
  /** `<name>::<address>` — git runs the program `git-remote-<name>`. */
  | { form: 'program'; name: string }
  /** `<scheme>://…` — the scheme as written; one git does not carry itself is a program of that name. */
  | { form: 'url'; scheme: string }
  /** `[user@]host:path` — ssh, `host` being the text ahead of the first colon. */
  | { form: 'ssh'; host: string }
  /** A path of the host: a repository's folder, or a bundle file. */
  | { form: 'folder' }
  /** No address: `://` after a name that is no scheme, which git takes for a protocol it does not know. */
  | { form: 'none' };

/** The addresses a caller may name. */
export type RemoteAddressGround =
  /** Any address git takes — the host's operator. */
  | 'any'
  /** A network address alone. */
  | 'network';

/** The four schemes git allows by default with no configuration asked. */
const NETWORK_SCHEMES: ReadonlySet<string> = new Set(['git', 'http', 'https', 'ssh']);

/** Git's scheme characters: a letter or digit, and past the first `+`, `-` and `.`. */
function isSchemeChar(ch: string, first: boolean): boolean {
  return /^[A-Za-z0-9]$/.test(ch) || (!first && (ch === '+' || ch === '-' || ch === '.'));
}

export function readRemoteAddress(address: string): RemoteAddressForm {
  let end = 0;
  while (end < address.length && isSchemeChar(address[end], end === 0)) end += 1;
  const name = address.slice(0, end);
  if (address.startsWith('::', end)) return { form: 'program', name };
  if (end > 0 && address.startsWith('://', end)) return { form: 'url', scheme: name };
  const colon = address.indexOf(':');
  const slash = address.indexOf('/');
  if (colon === -1 || (slash !== -1 && slash < colon)) return { form: 'folder' };
  if (address.includes('://')) return { form: 'none' };
  return { form: 'ssh', host: address.slice(0, colon) };
}

/**
 * Whether `address` may be named on `ground`. On the network ground a
 * short ssh form's host is longer than one character: where git runs on
 * Windows a single character ahead of a colon is a drive, and the
 * address a path of the host.
 */
export function isRemoteAddressOnGround(address: string, ground: RemoteAddressGround): boolean {
  if (ground === 'any') return true;
  const read = readRemoteAddress(address);
  if (read.form === 'url') return NETWORK_SCHEMES.has(read.scheme);
  if (read.form === 'ssh') return [...read.host].length > 1;
  return false;
}
