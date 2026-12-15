/**
 * OpenAPI's servers — the name a server goes by. Whether the servers
 * of a text say a name, and which name is a server's, is the format's
 * to say by the version the text declares
 * (`@openheaders/core/openapi-servers`); this asks it of a text and of
 * a reading, once for each.
 *
 * A server that goes by a name is said by it wherever a server is
 * said: its row, its card, a name that leads to it. One that goes by
 * none is known by its URL.
 *
 * A text that lists no servers and says where it is served in parts —
 * a host, a base path, its schemes — is served at one address for each
 * scheme a request is sent over. Each address is a server, as every
 * text that lists its servers would write it: known by its URL, and
 * written where the text says what makes it a server of its own — its
 * scheme's place in the list where another address stands by another
 * scheme, the host otherwise, and the base path where the text says no
 * host. A text that says neither a host nor a base path says no
 * address, and has no server.
 */

import {
  OPENAPI_BASE_PATH,
  OPENAPI_HOST,
  OPENAPI_SCHEMES,
  type OpenApiServerRule,
  type OpenApiServers,
  openApiAddresses,
  openApiServerNamesWritten,
  openApiServerRule,
  openApiServers,
} from '@openheaders/core/openapi-servers';
import { readDeclaredSpecVersion } from '@openheaders/core/spec-version';
import type { OpenApiPart, OpenApiReading } from './openapi-reading';

const SERVERS = 'servers';

const namedBy = new WeakMap<OpenApiReading, OpenApiServers>();

/** What the servers of a text say of themselves: its declared version's way. */
export function openApiServerRuleOf(content: string): OpenApiServerRule {
  return openApiServerRule(readDeclaredSpecVersion(content, 'openapi'));
}

/** The names the servers a reading's document lists go by. */
export function openApiServersOf(reading: OpenApiReading): OpenApiServers {
  let named = namedBy.get(reading);
  if (named === undefined) {
    named = openApiServers(reading.serverRule, openApiServerNamesWritten(reading.root[SERVERS]));
    namedBy.set(reading, named);
  }
  return named;
}

/** A server of a text that says where it is served in parts: one of the addresses it is served at. */
export interface OpenApiAddressServer {
  url: string;
  /** Where the text writes what makes it a server of its own. */
  path: readonly string[];
  /** Where the scheme it is written with is listed; undefined where no list says it. */
  schemeAt?: readonly string[];
}

/** The keywords a text says where it is served under, in parts, in the order the format lists them. */
export const OPENAPI_ADDRESS_KEYWORDS: readonly string[] = [OPENAPI_HOST, OPENAPI_BASE_PATH, OPENAPI_SCHEMES];

/**
 * The servers of a document that says where it is served in parts, by
 * what its root says under those keywords, in the order its schemes are
 * listed.
 */
export function openApiAddressServers(root: unknown): OpenApiAddressServer[] {
  const { urls, hostSaid, schemesAt } = openApiAddresses(root);
  return urls.flatMap((url, index): OpenApiAddressServer[] => {
    if (url === '') return [];
    const listed = schemesAt[index];
    const schemeAt = listed === undefined ? undefined : [OPENAPI_SCHEMES, String(listed)];
    const path = schemeAt !== undefined && urls.length > 1 ? schemeAt : [hostSaid ? OPENAPI_HOST : OPENAPI_BASE_PATH];
    return [{ url, path, ...(schemeAt !== undefined ? { schemeAt } : {}) }];
  });
}

/** The name a server goes by; undefined for one that goes by none, and for a part that is no server. */
export function openApiServerName(reading: OpenApiReading, part: OpenApiPart): string | undefined {
  return part.kind === SERVERS ? openApiServersOf(reading).names.get(Number(part.path[1])) : undefined;
}
