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
 */

import {
  type OpenApiServerRule,
  type OpenApiServers,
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

/** The name a server goes by; undefined for one that goes by none, and for a part that is no server. */
export function openApiServerName(reading: OpenApiReading, part: OpenApiPart): string | undefined {
  return part.kind === SERVERS ? openApiServersOf(reading).names.get(Number(part.path[1])) : undefined;
}
