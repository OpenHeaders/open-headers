/**
 * A rule's URL Pattern, read in one place. The grammar is the browser's own
 * (`urlFilter` of declarativeNetRequest), and the browser's answer is the
 * reference for everything here:
 *
 *   - the text is found ANYWHERE in the address, in any capitals;
 *   - `*` is any run of characters;
 *   - `|` at the start or the end ties it to that end of the address;
 *   - `||` at the start ties it to the start of the host or of a subdomain;
 *   - `^` is a separator: one character that is no letter, digit, `_`, `-`,
 *     `.` or `%`; the last one is also met by the end of the address.
 *
 * {@link urlFilterOf} is what the browser is given. Whoever else judges or
 * narrows by a pattern reads that same text, by {@link parseUrlFilter} or as a
 * regex ({@link urlPatternRegexSource}).
 */

/** Where a host ends, in an address or in a pattern. */
const HOST_END = '/?^|';

/**
 * An authored pattern in the form the browser matches by. It is the pattern as
 * typed, but for what no address the browser sees can have: a default port, and
 * letters outside ASCII, which a host carries as punycode and the rest
 * percent-encoded. The browser refuses `||*`, which says no more than `*`.
 */
export function urlFilterOf(pattern: string): string {
  const typed = pattern.trim().replace(/^\|\|(?=\*)/, '');
  return withoutDefaultPort(inAscii(typed)) || '*';
}

const SCHEME_AND_HOST = new RegExp(`^(\\|{0,2}(?:[a-z*][a-z0-9+.*-]*://)?)([^${HOST_END}]*)`, 'i');

function inAscii(text: string): string {
  // biome-ignore lint/suspicious/noControlCharactersInRegex: the range is ASCII itself
  const foreign = /[^\x00-\x7F]+/g;
  if (!foreign.test(text)) return text;
  const [head = '', scheme = '', host = ''] = SCHEME_AND_HOST.exec(text) ?? [];
  const ownHost = host.replace(/[^.:*@]+/g, (label) => hostOf(label) ?? label);
  return scheme + ownHost + text.slice(head.length).replace(foreign, percentEncoded);
}

/** Half a character, which has no encoding, as an address has it. */
function percentEncoded(text: string): string {
  return encodeURIComponent(text.replace(/\p{Cs}/gu, '\uFFFD'));
}

/** A host name as an address carries it, or `null` where none can. */
export function hostOf(name: string): string | null {
  try {
    const { hostname, href } = new URL(`http://${name}`);
    return href === `http://${hostname}/` ? hostname : null;
  } catch {
    return null;
  }
}

function withoutDefaultPort(filter: string): string {
  const [head = '', scheme = '', host = ''] = SCHEME_AND_HOST.exec(filter) ?? [];
  const isSecure = /^\|{0,2}(?:https|wss):/i.test(scheme);
  const isPlain = /^\|{0,2}(?:http|ws):/i.test(scheme);
  const bare = host.replace(isSecure ? /:443$/ : isPlain ? /:80$/ : /:(?:80|443)$/, '');
  if (bare === host || bare === '') return filter;
  // `host:80` with nothing after it names the port's whole number.
  return scheme + bare + (filter.slice(head.length) || '/');
}

/** A `urlFilter` taken apart. */
export interface UrlFilterParts {
  /** Where its text must begin. */
  start: 'anywhere' | 'address' | 'host';
  /** What is looked for, `*` and `^` in it; empty = every address. */
  text: string;
  /** Whether the address must end with it. */
  isWholeEnd: boolean;
}

/** A `*` at either end says what an open end says, so it is left out. */
export function parseUrlFilter(filter: string): UrlFilterParts {
  const [anchor = ''] = /^\|{0,2}/.exec(filter) ?? [];
  const rest = filter.slice(anchor.length);
  const inner = rest.endsWith('|') ? rest.slice(0, -1) : rest;
  const isWholeEnd = inner !== rest && !inner.endsWith('*') && inner !== '';
  const start = inner.startsWith('*') || anchor === '' ? 'anywhere' : anchor === '|' ? 'address' : 'host';
  return { start, text: inner.replace(/^\*+|\*+$/g, ''), isWholeEnd };
}

const REGEX_START: Record<UrlFilterParts['start'], string> = {
  anywhere: '',
  address: '^',
  host: '^[^:/?#]+://(?:[^/?#]*[.@])?',
};

/**
 * The pattern as a regex source, for `new RegExp(source, 'i')` and for the
 * browser's own regex rules alike: neither has what the other lacks here.
 */
export function urlPatternRegexSource(pattern: string): string {
  const { start, text, isWholeEnd } = parseUrlFilter(urlFilterOf(pattern));
  const source = escapeRegex(text)
    .replace(/(?:\\\*)+/g, '.*')
    .replace(/\\\^$/, '(?:[^\\w.%-]|$)')
    .replaceAll('\\^', '[^\\w.%-]');
  return `${REGEX_START[start]}${source}${isWholeEnd ? '$' : ''}` || '.*';
}

export function escapeRegex(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
