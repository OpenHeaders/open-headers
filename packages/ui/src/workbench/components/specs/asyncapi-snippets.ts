/**
 * AsyncAPI's scaffolded parts — the text an Add writes for each kind of
 * part an AsyncAPI document holds, the way the text's version writes it
 * (`@openheaders/core/asyncapi`). Which section a part lands under is
 * `asyncapi-insert`'s; where the text lands is `yaml-insert`'s.
 *
 * A part is the least its kind must say for the reader and the built-in
 * rules to find nothing wrong in it, named as the starters name theirs — a schema and a message in PascalCase,
 * every other part in camelCase — with a number where the name is
 * taken. A new part takes after what the document already says: a
 * server its last server's protocol, a channel its last channel's form
 * of address (a URL path or a topic), an operation points at the last
 * channel, the one a person has just added, and a binding is of the
 * last server's protocol.
 *
 * A text whose channels are written under their addresses names a new
 * channel by an address, and says of it a description alone: what such
 * a channel carries is its operations'. An operation such a channel
 * writes is the word for its direction, the id it goes by and its own
 * message.
 *
 * A tag of the document's own is an item of a list: it says its name
 * itself, apart from the names the list's other tags say.
 */

import {
  ASYNCAPI_OPERATION_ID,
  ASYNCAPI_OPERATION_MESSAGE,
  type AsyncApiChannelOperationKey,
  type AsyncApiNamedComponentKind,
  type AsyncApiRule,
  asyncApiChannelOperationKeys,
} from '@openheaders/core/asyncapi';
import type { YAMLMap } from 'yaml';
import { isMap, isScalar } from 'yaml';
import { type SpecSnippet, uniqueName } from './spec-insertion';
import { findPair, keysAt, mapAt, yamlScalar } from './yaml-insert';

/** A part's text, named apart from the names its section already holds, as a text of a rule writes it. */
export type AsyncApiSnippet = (root: YAMLMap, taken: ReadonlySet<string>, rule: AsyncApiRule) => SpecSnippet;

const SERVERS = ['servers'];
const CHANNELS = ['channels'];

const DEFAULT_PROTOCOL = 'ws';
const PLACEHOLDER_CHANNEL = 'newChannel';

/** The key a protocol's bindings are written under, where it is not the protocol's own name. */
const BINDING_KEYS: Readonly<Record<string, string>> = {
  wss: 'ws',
  mqtts: 'mqtt',
  'secure-mqtt': 'mqtt',
  amqps: 'amqp',
  https: 'http',
  'kafka-secure': 'kafka',
};

export function scalarString(map: YAMLMap, key: string): string | null {
  const pair = findPair(map, key);
  if (!pair || !isScalar(pair.value)) return null;
  const value = pair.value.value;
  return typeof value === 'string' || typeof value === 'number' ? String(value) : null;
}

/** A property of a section's last entry — what the part landing under it takes after. */
function lastEntryProp(root: YAMLMap, section: string[], prop: string): string | null {
  const last = mapAt(root, section)?.items.at(-1);
  return last !== undefined && isMap(last.value) ? scalarString(last.value, prop) : null;
}

function named(base: string, taken: ReadonlySet<string>, body: (token: string) => string[]): SpecSnippet {
  const token = uniqueName(base, taken, '');
  return { lines: [`${token}:`, ...body(token).map((line) => `  ${line}`)], token };
}

/** A part that says the same lines whatever the document holds. */
function fixed(base: string, ...body: string[]): AsyncApiSnippet {
  return (_root, taken) => named(base, taken, () => body);
}

/** The protocol a new server speaks: the document's last server's, as written. */
export function newServerProtocol(root: YAMLMap): string {
  return yamlScalar(lastEntryProp(root, SERVERS, 'protocol') ?? DEFAULT_PROTOCOL);
}

/** The address the document's last channel is reached at: the one it says, or the one it is written under. */
function lastChannelAddress(root: YAMLMap, rule: AsyncApiRule): string | null {
  return rule.inChannels ? ([...keysAt(root, CHANNELS)].at(-1) ?? null) : lastEntryProp(root, CHANNELS, 'address');
}

/** The address a new channel is reached at, in the form the document's last channel writes its own. */
export function newChannelAddress(root: YAMLMap, rule: AsyncApiRule): string {
  return lastChannelAddress(root, rule)?.startsWith('/') === true ? '/new-channel' : 'new/channel';
}

/**
 * A reference to the document's last channel, as written. With no
 * channel yet it names the one an Add would write, and the strip under
 * the text says the channel is not there.
 */
export function lastChannelRef(root: YAMLMap): string {
  const name = [...keysAt(root, CHANNELS)].at(-1) ?? PLACEHOLDER_CHANNEL;
  // A JSON Pointer to a channel by its key, `~` and `/` written out.
  return yamlScalar(`#/channels/${name.replace(/~/g, '~0').replace(/\//g, '~1')}`);
}

/** The key the bindings of the protocol the document's last server speaks are written under, as written. */
export function newBindingKey(root: YAMLMap): string {
  const protocol = lastEntryProp(root, SERVERS, 'protocol') ?? DEFAULT_PROTOCOL;
  return yamlScalar(Object.hasOwn(BINDING_KEYS, protocol) ? BINDING_KEYS[protocol] : protocol);
}

/** A tag of the document's own: an item of a list, which says its name itself and so starts at its first line. */
export const ASYNCAPI_TAG_SNIPPET: AsyncApiSnippet = (_root, taken) => {
  const token = uniqueName('newTag', taken, '');
  return { lines: [`name: ${token}`, 'description: Tag description'], token, headed: true };
};

const server: AsyncApiSnippet = (root, taken, rule) =>
  named('newServer', taken, () => [
    `${rule.serverHost}: api.openheaders.com`,
    `protocol: ${newServerProtocol(root)}`,
    'description: Server description',
  ]);

const CHANNEL_DESCRIPTION = 'description: Channel description';

/** A channel a name leads to: it says its address and lists its messages. */
const namedChannel: AsyncApiSnippet = (root, taken, rule) =>
  named(PLACEHOLDER_CHANNEL, taken, () => [
    `address: ${newChannelAddress(root, rule)}`,
    'messages:',
    '  newMessage:',
    '    payload:',
    '      type: object',
  ]);

/** A channel of the document: under a name, or under its address where the text writes its channels so. */
const channel: AsyncApiSnippet = (root, taken, rule) => {
  if (!rule.inChannels) return namedChannel(root, taken, rule);
  const token = yamlScalar(uniqueName(newChannelAddress(root, rule), taken, ''));
  return { lines: [`${token}:`, `  ${CHANNEL_DESCRIPTION}`], token };
};

/** A reusable channel: under a name in every text, saying what a channel of the text's form says. */
const reusableChannel: AsyncApiSnippet = (root, taken, rule) =>
  rule.inChannels ? named(PLACEHOLDER_CHANNEL, taken, () => [CHANNEL_DESCRIPTION]) : namedChannel(root, taken, rule);

/** The ids the operations the document's channels write go by. */
function operationIds(root: YAMLMap, rule: AsyncApiRule): Set<string> {
  const ids = new Set<string>();
  for (const held of mapAt(root, CHANNELS)?.items ?? []) {
    if (!isMap(held.value)) continue;
    for (const key of asyncApiChannelOperationKeys(rule)) {
      const written = findPair(held.value, key)?.value;
      const id = isMap(written) ? scalarString(written, ASYNCAPI_OPERATION_ID) : null;
      if (id !== null) ids.add(id);
    }
  }
  return ids;
}

/** The id a new operation of such a text goes by: apart from every other operation's. */
export function newOperationId(root: YAMLMap, rule: AsyncApiRule): string {
  return uniqueName('newOperation', operationIds(root, rule), '');
}

/**
 * An operation a channel writes itself, under the word for its
 * direction: the id it goes by, apart from every other operation's, and
 * its own message. The part starts at the word; the id is what a person
 * names it by.
 */
export function asyncApiChannelOperationSnippet(
  root: YAMLMap,
  rule: AsyncApiRule,
  key: AsyncApiChannelOperationKey,
): SpecSnippet {
  const token = newOperationId(root, rule);
  return {
    lines: [
      `${key}:`,
      `  ${ASYNCAPI_OPERATION_ID}: ${token}`,
      '  summary: New operation',
      '  description: Operation description',
      `  ${ASYNCAPI_OPERATION_MESSAGE}:`,
      '    payload:',
      '      type: object',
    ],
    token,
    headed: true,
  };
}

const operation: AsyncApiSnippet = (root, taken) =>
  named('newOperation', taken, () => [
    'action: send',
    'channel:',
    `  $ref: ${lastChannelRef(root)}`,
    'summary: New operation',
    'description: Operation description',
  ]);

/**
 * A binding of the protocol the document's last server speaks, with
 * nothing set: what a protocol's binding may say, and the versions it
 * comes in, are that protocol's own.
 */
function binding(base: string): AsyncApiSnippet {
  return (root, taken) => named(base, taken, () => [`${newBindingKey(root)}: {}`]);
}

export const ASYNCAPI_SERVER_SNIPPET = server;
export const ASYNCAPI_CHANNEL_SNIPPET = channel;
export const ASYNCAPI_OPERATION_SNIPPET = operation;
export const ASYNCAPI_SCHEMA_SNIPPET = fixed('NewSchema', 'type: object');
export const ASYNCAPI_MESSAGE_SNIPPET = fixed('NewMessage', 'payload:', '  type: object');

/** A reusable part of every other kind, by its section of `components`. */
export const ASYNCAPI_COMPONENT_SNIPPETS: Readonly<Record<AsyncApiNamedComponentKind, AsyncApiSnippet>> = {
  securitySchemes: fixed('newSecurityScheme', 'type: userPassword', 'description: Security scheme description'),
  servers: server,
  serverVariables: fixed('newServerVariable', 'default: value', 'description: Server variable description'),
  channels: reusableChannel,
  operations: operation,
  replies: fixed('newReply', 'address:', '  location: $message.header#/replyTo'),
  replyAddresses: fixed(
    'newReplyAddress',
    'location: $message.header#/replyTo',
    'description: Reply address description',
  ),
  parameters: fixed('newParameter', 'description: Parameter description'),
  correlationIds: fixed(
    'newCorrelationId',
    'location: $message.header#/correlationId',
    'description: Correlation ID description',
  ),
  operationTraits: fixed('newOperationTrait', 'description: Operation trait description'),
  messageTraits: fixed('newMessageTrait', 'contentType: application/json'),
  tags: (_root, taken) => named('newTag', taken, (token) => [`name: ${token}`, 'description: Tag description']),
  externalDocs: fixed('newExternalDocs', 'url: https://openheaders.com/docs', 'description: External docs description'),
  serverBindings: binding('newServerBinding'),
  channelBindings: binding('newChannelBinding'),
  operationBindings: binding('newOperationBinding'),
  messageBindings: binding('newMessageBinding'),
};
