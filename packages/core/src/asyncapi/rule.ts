/**
 * How an AsyncAPI document writes its parts, by the version the
 * document's text declares.
 *
 * A 3.x text writes a channel under a name, its address beside it, and
 * its operations in a section of their own: each says its direction and
 * names its channel by a reference, and lists the channel's messages it
 * is of. A server says its host and the path on it apart. A part names
 * another by a reference. A place that holds a schema says the schema's
 * format itself, the schema under it.
 *
 * A 2.x text writes a channel under its address, and the channel writes
 * its operations itself: each under the word for its direction, with
 * the message it is of. A server says one URL. A channel names its
 * servers, and a server and an operation the security schemes they ask
 * for, by name. A parameter says its schema under a key of its own, a
 * message the schema format of its payload beside it, and the document
 * its tags beside its info. It keeps fewer kinds of reusable part.
 *
 * A text that declares no version is read by the newest rule: nothing
 * says it is an older one's.
 */

import { type SpecVersion, specVersionBefore } from '../spec-version';
import { ASYNCAPI_NAMED_COMPONENT_KINDS, type AsyncApiNamedComponentKind } from './types';

export interface AsyncApiRule {
  /** Whether a channel is written under its address and writes its operations itself. */
  readonly inChannels: boolean;
  /** The key a server says its host under. */
  readonly serverHost: string;
  /** The key a server says the path on its host under; null where the host's key says the whole address. */
  readonly serverPath: string | null;
  /** Whether a part names another of the document's own by its name where it writes no reference. */
  readonly byName: boolean;
  /** The key a channel's parameter says its schema under; null where it says what it takes itself. */
  readonly parameterSchema: string | null;
  /**
   * The key of a message whose schema the message says the format of
   * beside it; null where a place that holds a schema says the format
   * itself, and writes the schema under it.
   */
  readonly schemaFormatOf: string | null;
  /** The names that lead from the document's root to where it says its own tags and docs. */
  readonly ownFacts: readonly string[];
  /** The kinds of reusable part a text keeps beside its schemas and its messages, in the order their groups are listed. */
  readonly namedKinds: readonly AsyncApiNamedComponentKind[];
}

/** The kinds of reusable part a 3.x text keeps that a 2.x text has no section for. */
const SINCE_3: readonly AsyncApiNamedComponentKind[] = [
  'operations',
  'replies',
  'replyAddresses',
  'tags',
  'externalDocs',
];

const BEFORE_3: AsyncApiRule = {
  inChannels: true,
  serverHost: 'url',
  serverPath: null,
  byName: true,
  parameterSchema: 'schema',
  schemaFormatOf: 'payload',
  ownFacts: [],
  namedKinds: ASYNCAPI_NAMED_COMPONENT_KINDS.filter((kind) => !SINCE_3.includes(kind)),
};

/** How a text of the newest version writes its parts. */
export const ASYNCAPI_NEWEST_RULE: AsyncApiRule = {
  inChannels: false,
  serverHost: 'host',
  serverPath: 'pathname',
  byName: false,
  parameterSchema: null,
  schemaFormatOf: null,
  ownFacts: ['info'],
  namedKinds: ASYNCAPI_NAMED_COMPONENT_KINDS,
};

/** Every rule a version's text writes its parts by, the newest first. */
export const ASYNCAPI_RULES: readonly AsyncApiRule[] = [ASYNCAPI_NEWEST_RULE, BEFORE_3];

export function asyncApiRule(declared: SpecVersion | null): AsyncApiRule {
  return declared !== null && specVersionBefore(declared, 3) ? BEFORE_3 : ASYNCAPI_NEWEST_RULE;
}

/** The key a list of tags is written under: the document's own, and a part's. */
export const ASYNCAPI_TAGS = 'tags';

/** Where a text lists the document's own tags: the names from its root down to the list. */
export function asyncApiOwnTagsAt(rule: AsyncApiRule): readonly string[] {
  return [...rule.ownFacts, ASYNCAPI_TAGS];
}
