/**
 * Where a document that lists no servers says it is served
 * (`server-rule`): the host that serves it (`host`), the path every
 * path of it stands under (`basePath`) and the schemes a call is sent
 * over (`schemes`). It is served at one address for each scheme, in the
 * order it lists them. An operation that lists schemes of its own is
 * called over those: they stand for the document's.
 *
 * A request is sent over `http` or `https`. A scheme of another kind is
 * listed for a socket, and is the address of no request.
 *
 * What the document leaves out the format has a caller take from where
 * the document itself was read, which a text does not say. With no
 * scheme a request is sent over, its address is written with `https`;
 * with no host, it is the base path alone. Both are said, so a reader
 * can say what the address was not given.
 */

/** The keyword a document says the host that serves it under. */
export const OPENAPI_HOST = 'host';
/** The keyword a document says the path every path of it stands under. */
export const OPENAPI_BASE_PATH = 'basePath';
/** The keyword a document, and an operation of it, lists the schemes a call is sent over under. */
export const OPENAPI_SCHEMES = 'schemes';

/** The schemes a request is sent over. */
const REQUEST_SCHEMES: readonly string[] = ['https', 'http'];

/** The scheme an address is written with where the document says none a request is sent over. */
const UNSAID_SCHEME = 'https';

export interface OpenApiAddresses {
  /** The addresses a request is sent to, one for each scheme it is sent over, in the order the schemes are listed. */
  readonly urls: readonly string[];
  /** Whether the document says the host that serves it. */
  readonly hostSaid: boolean;
  /** Whether a scheme a request is sent over is listed. */
  readonly schemeSaid: boolean;
  /** The schemes listed that no request is sent over. */
  readonly otherSchemes: readonly string[];
  /**
   * Where the scheme each address is written with stands in the list
   * that says the schemes, address by address; empty where the
   * addresses are written with a scheme no list says.
   */
  readonly schemesAt: readonly number[];
}

/** What a document's root writes that is read here, each under the format's keyword for it. */
interface Written {
  [OPENAPI_HOST]?: unknown;
  [OPENAPI_BASE_PATH]?: unknown;
  [OPENAPI_SCHEMES]?: unknown;
}

function written(root: unknown): Written {
  if (typeof root !== 'object' || root === null) return {};
  const says: Written = root;
  return says;
}

function word(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** The base path as an address carries it: from a slash, and with none at its end. */
function basePathOf(value: unknown): string {
  const path = word(value).replace(/\/+$/, '');
  return path === '' || path.startsWith('/') ? path : `/${path}`;
}

/**
 * The addresses a document that says where it is served in parts is
 * served at. `ownSchemes` is the list of schemes an operation writes of
 * its own, which stands for the document's wherever it is a list.
 */
export function openApiAddresses(root: unknown, ownSchemes?: unknown): OpenApiAddresses {
  const says = written(root);
  const list: readonly unknown[] = Array.isArray(ownSchemes)
    ? ownSchemes
    : Array.isArray(says.schemes)
      ? says.schemes
      : [];
  const listed = list.flatMap((scheme, at) =>
    typeof scheme === 'string' ? [{ scheme: scheme.toLowerCase(), at }] : [],
  );
  const sent = listed.filter(({ scheme }) => REQUEST_SCHEMES.includes(scheme));
  const schemes = sent.map(({ scheme }) => scheme);
  const host = word(says.host);
  const basePath = basePathOf(says.basePath);
  return {
    urls:
      host === ''
        ? [basePath]
        : (schemes.length > 0 ? schemes : [UNSAID_SCHEME]).map((scheme) => `${scheme}://${host}${basePath}`),
    hostSaid: host !== '',
    schemeSaid: schemes.length > 0,
    otherSchemes: listed.map(({ scheme }) => scheme).filter((scheme) => !REQUEST_SCHEMES.includes(scheme)),
    schemesAt: host === '' ? [] : sent.map(({ at }) => at),
  };
}
