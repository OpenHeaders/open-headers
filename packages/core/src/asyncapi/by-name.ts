/**
 * What a text that names parts by their names (`AsyncApiRule.byName`)
 * names so, and where: said in keys and names, for the reader of a
 * text's syntax and the reader of what the text says alike.
 *
 * A channel lists the servers it is on, each by the name the document's
 * own servers go by: a list of words. The list came with 2.2, and a
 * text of a version before it takes none.
 *
 * A server, an operation a channel writes and an operation's trait say
 * how a connection may sign in: a list of ways, any one of them enough.
 * A way names the security schemes it needs, each by the name the
 * reusable schemes go by, and under each name the scopes asked of that
 * scheme: a list of words, which the name has to say even where it
 * holds none. A server says its ways in every version; an operation and
 * an operation's trait from 2.4 on. A scheme is asked scopes where its
 * type is one a connection is given scopes by.
 *
 * A security scheme says its type, one of a set its version closes: the
 * set grew with 2.1.
 */

import { type SpecVersion, specVersionAtLeast } from '../spec-version';
import { type AsyncApiChannelOperation, asyncApiChannelOperation } from './channel-operations';
import type { AsyncApiRule } from './rule';

const REUSABLE = 'components';

/** The key a channel lists its servers under. */
export const ASYNCAPI_CHANNEL_SERVERS = 'servers';
/** The key a part says its ways to sign in under. */
export const ASYNCAPI_SECURITY = 'security';

/**
 * The names that lead on from an entry of a section — the document's
 * own, or the reusable one — to a place inside it: none for the entry
 * itself. Null for a place that is in no entry of the section.
 */
function inEntryOf(path: readonly string[], section: string): readonly string[] | null {
  const own = path[0] === REUSABLE ? path.slice(1) : path;
  return own[0] === section && own.length >= 2 ? own.slice(2) : null;
}

/**
 * The operation a channel writes at a place, the document's own channel
 * or a reusable one; null for any other place.
 */
export function asyncApiOperationWrittenAt(
  rule: AsyncApiRule,
  path: readonly string[],
): AsyncApiChannelOperation | null {
  const inChannel = inEntryOf(path, 'channels');
  return inChannel?.length === 1 ? asyncApiChannelOperation(rule, inChannel[0]) : null;
}

/** Whether the part written at a place lists servers by their names: a channel. */
export function asyncApiNamesServers(rule: AsyncApiRule, holder: readonly string[]): boolean {
  return rule.byName && inEntryOf(holder, 'channels')?.length === 0;
}

/** Whether a channel of a text of a version takes a list of servers where it writes none. */
export function asyncApiChannelListsServers(declared: SpecVersion | null): boolean {
  return declared !== null && specVersionAtLeast(declared, 2, 2);
}

/**
 * Whether the part written at a place asks for security schemes by
 * their names: a server, an operation a channel writes, an operation's
 * trait.
 */
export function asyncApiAsksSchemes(rule: AsyncApiRule, holder: readonly string[]): boolean {
  if (!rule.byName) return false;
  if (inEntryOf(holder, 'servers')?.length === 0) return true;
  if (asyncApiOperationWrittenAt(rule, holder) !== null) return true;
  return holder.length === 3 && holder[0] === REUSABLE && holder[1] === 'operationTraits';
}

/**
 * Whether such a part of a text of a version takes a list of ways where
 * it writes none: a server always, an operation and an operation's
 * trait from the version that brought theirs.
 */
export function asyncApiTakesSecurity(
  rule: AsyncApiRule,
  declared: SpecVersion | null,
  holder: readonly string[],
): boolean {
  if (!asyncApiAsksSchemes(rule, holder)) return false;
  return inEntryOf(holder, 'servers') !== null || (declared !== null && specVersionAtLeast(declared, 2, 4));
}

/**
 * What a place is of what a text says of signing in: a list of ways, or
 * a way at its index in one. Null for any other place.
 */
export function asyncApiSecurityAt(rule: AsyncApiRule, path: readonly string[]): 'list' | 'way' | null {
  const last = path[path.length - 1];
  if (last === ASYNCAPI_SECURITY) return asyncApiAsksSchemes(rule, path.slice(0, -1)) ? 'list' : null;
  const lists = last !== undefined && /^\d+$/.test(last) && path[path.length - 2] === ASYNCAPI_SECURITY;
  return lists && asyncApiAsksSchemes(rule, path.slice(0, -2)) ? 'way' : null;
}

/** Whether a place is the scopes a way asks of a scheme: the scheme's name, under the way. */
export function asyncApiScopesAt(rule: AsyncApiRule, path: readonly string[]): boolean {
  return path.length > 0 && asyncApiSecurityAt(rule, path.slice(0, -1)) === 'way';
}

/** The types of scheme a way asks scopes of. */
const TAKES_SCOPES: ReadonlySet<string> = new Set(['oauth2', 'openIdConnect']);

/** Whether a way asks scopes of a scheme of a type. */
export function asyncApiSchemeTakesScopes(type: string): boolean {
  return TAKES_SCOPES.has(type);
}

const SCHEME_TYPES = [
  'userPassword',
  'apiKey',
  'X509',
  'symmetricEncryption',
  'asymmetricEncryption',
  'httpApiKey',
  'http',
  'oauth2',
  'openIdConnect',
] as const;
const SCHEME_TYPES_SINCE_2_1 = [...SCHEME_TYPES, 'plain', 'scramSha256', 'scramSha512', 'gssapi'] as const;

/** The types a security scheme of a text of a version is one of; the newest set for a text that declares none. */
export function asyncApiSecuritySchemeTypes(declared: SpecVersion | null): readonly string[] {
  return declared !== null && !specVersionAtLeast(declared, 2, 1) ? SCHEME_TYPES : SCHEME_TYPES_SINCE_2_1;
}
