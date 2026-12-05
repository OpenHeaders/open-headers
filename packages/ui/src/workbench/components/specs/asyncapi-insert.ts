/**
 * AsyncAPI's scaffolded parts — what an outline row's Add writes into
 * an AsyncAPI 3 text and under which section. Where the text lands is
 * `yaml-insert`'s.
 *
 * The parts are AsyncAPI 3's, where servers, channels and operations
 * are each a map of named entries: a 2.x text, which writes them
 * another way, gets no plan. Names are written as the starters write
 * them — a server, a channel and an operation in camelCase, a schema
 * and a message in PascalCase — with a number where one is taken. A new
 * part takes after the entry it lands under: a server its protocol, a
 * channel its address's form (a URL path or a topic), and an operation
 * points at the last channel, the one a person has just added.
 */

import { asyncApiMajorVersion } from '@openheaders/core/asyncapi';
import type { YAMLMap } from 'yaml';
import { isMap, isScalar } from 'yaml';
import { type SpecSnippet, uniqueName } from './spec-insertion';
import { findPair, keysAt, mapAt, type YamlInsertPlan, yamlScalar } from './yaml-insert';

export type AsyncApiInsertTarget =
  | { kind: 'asyncServer' }
  | { kind: 'asyncChannel' }
  | { kind: 'asyncOperation' }
  | { kind: 'asyncSchema' }
  | { kind: 'asyncMessage' };

const SECTIONS: Record<AsyncApiInsertTarget['kind'], string[]> = {
  asyncServer: ['servers'],
  asyncChannel: ['channels'],
  asyncOperation: ['operations'],
  asyncSchema: ['components', 'schemas'],
  asyncMessage: ['components', 'messages'],
};

const DEFAULT_PROTOCOL = 'ws';
const PLACEHOLDER_CHANNEL = 'newChannel';

function scalarString(map: YAMLMap, key: string): string | null {
  const pair = findPair(map, key);
  if (!pair || !isScalar(pair.value)) return null;
  const value = pair.value.value;
  return typeof value === 'string' || typeof value === 'number' ? String(value) : null;
}

function isAsyncApi3(root: YAMLMap): boolean {
  const version = scalarString(root, 'asyncapi');
  return version !== null && asyncApiMajorVersion(version) === '3';
}

/** A property of a section's last entry — what the part landing under it takes after. */
function lastEntryProp(root: YAMLMap, section: string[], prop: string): string | null {
  const last = mapAt(root, section)?.items.at(-1);
  return last !== undefined && isMap(last.value) ? scalarString(last.value, prop) : null;
}

function serverSnippet(root: YAMLMap): SpecSnippet {
  const token = uniqueName('newServer', keysAt(root, SECTIONS.asyncServer), '');
  const protocol = lastEntryProp(root, SECTIONS.asyncServer, 'protocol') ?? DEFAULT_PROTOCOL;
  return {
    lines: [
      `${token}:`,
      '  host: api.openheaders.com',
      `  protocol: ${yamlScalar(protocol)}`,
      '  description: Server description',
    ],
    token,
  };
}

function channelSnippet(root: YAMLMap): SpecSnippet {
  const token = uniqueName(PLACEHOLDER_CHANNEL, keysAt(root, SECTIONS.asyncChannel), '');
  const asPath = lastEntryProp(root, SECTIONS.asyncChannel, 'address')?.startsWith('/') === true;
  return {
    lines: [
      `${token}:`,
      `  address: ${asPath ? '/new-channel' : 'new/channel'}`,
      '  messages:',
      '    newMessage:',
      '      payload:',
      '        type: object',
    ],
    token,
  };
}

/** A JSON Pointer to a channel by its key, `~` and `/` written out. */
function channelPointer(name: string): string {
  return `#/channels/${name.replace(/~/g, '~0').replace(/\//g, '~1')}`;
}

function operationSnippet(root: YAMLMap): SpecSnippet {
  const token = uniqueName('newOperation', keysAt(root, SECTIONS.asyncOperation), '');
  // With no channel yet the reference names the one an Add would write,
  // and the strip under the text says the channel is not there.
  const channel = [...keysAt(root, SECTIONS.asyncChannel)].at(-1) ?? PLACEHOLDER_CHANNEL;
  return {
    lines: [
      `${token}:`,
      '  action: send',
      '  channel:',
      `    $ref: ${yamlScalar(channelPointer(channel))}`,
      '  summary: New operation',
    ],
    token,
  };
}

function schemaSnippet(root: YAMLMap): SpecSnippet {
  const token = uniqueName('NewSchema', keysAt(root, SECTIONS.asyncSchema), '');
  return { lines: [`${token}:`, '  type: object'], token };
}

function messageSnippet(root: YAMLMap): SpecSnippet {
  const token = uniqueName('NewMessage', keysAt(root, SECTIONS.asyncMessage), '');
  return { lines: [`${token}:`, '  payload:', '    type: object'], token };
}

const SNIPPETS: Record<AsyncApiInsertTarget['kind'], (root: YAMLMap) => SpecSnippet> = {
  asyncServer: serverSnippet,
  asyncChannel: channelSnippet,
  asyncOperation: operationSnippet,
  asyncSchema: schemaSnippet,
  asyncMessage: messageSnippet,
};

/** What a target writes into the AsyncAPI text whose root mapping is `root`, and where; null for a text that is not AsyncAPI 3. */
export function asyncApiInsertPlan(root: YAMLMap, target: AsyncApiInsertTarget): YamlInsertPlan | null {
  if (!isAsyncApi3(root)) return null;
  return { snippet: SNIPPETS[target.kind](root), section: { path: SECTIONS[target.kind], seq: false } };
}
