/**
 * AsyncAPI's Adds — which part an Add writes into an AsyncAPI text and
 * under which section, the way the text's version writes its parts
 * (`asyncapi-rule`). What a part's text is is `asyncapi-snippets`';
 * where the text lands is `yaml-insert`'s.
 *
 * A top section takes its own part; every kind of reusable part the
 * text's version keeps takes one under its section of `components`. A
 * text whose channels write their operations themselves has no section
 * for one: an operation lands in the document's last channel that has
 * room for it, under the word that channel does not write yet — the
 * channel a person has just added, as a new operation of a text with a
 * section for them names the last channel. With no room in any, such a
 * text takes none.
 *
 * A part that is in the text takes what it does not say yet the same
 * way: the field's text is `asyncapi-fields`', and it lands as the
 * part's last lines. A list of names takes its next the same way too,
 * in a text a page writes values into: a reference to the part, written
 * as the list's last item, the list's key with it where the part writes
 * none yet.
 */

import {
  ASYNCAPI_NAMED_COMPONENT_KINDS,
  ASYNCAPI_OPERATION_ID,
  type AsyncApiChannelOperation,
  type AsyncApiNamedComponentKind,
  type AsyncApiRule,
  asyncApiChannelOperationKeys,
  asyncApiChannelOperationRoom,
} from '@openheaders/core/asyncapi';
import type { YAMLMap } from 'yaml';
import { isMap, isScalar } from 'yaml';
import { asyncApiFieldSnippet } from './asyncapi-fields';
import type { AsyncApiComponentKind } from './asyncapi-part-keys';
import { asyncApiPageWrites, asyncApiRuleSaid } from './asyncapi-rule';
import {
  ASYNCAPI_CHANNEL_SNIPPET,
  ASYNCAPI_COMPONENT_SNIPPETS,
  ASYNCAPI_MESSAGE_SNIPPET,
  ASYNCAPI_OPERATION_SNIPPET,
  ASYNCAPI_SCHEMA_SNIPPET,
  ASYNCAPI_SERVER_SNIPPET,
  type AsyncApiSnippet,
  asyncApiChannelOperationSnippet,
  scalarString,
} from './asyncapi-snippets';
import type { SpecPartField, SpecPartListed } from './spec-insertion';
import { findPair, keyString, keysAt, mapAt, mapKeys, nodeRange, type YamlInsertPlan, yamlScalar } from './yaml-insert';

export type AsyncApiInsertTarget =
  | { kind: 'asyncServer' }
  | { kind: 'asyncChannel' }
  | { kind: 'asyncOperation' }
  | { kind: 'asyncSchema' }
  | { kind: 'asyncMessage' }
  /** A reusable part of any other kind, under its section of `components`. */
  | { kind: 'asyncComponent'; section: AsyncApiNamedComponentKind };

/** The sections whose entries are the document's own parts. */
export type AsyncApiTopSection = 'servers' | 'channels' | 'operations';

const TOP_TARGETS: Readonly<Record<AsyncApiTopSection, AsyncApiInsertTarget>> = {
  servers: { kind: 'asyncServer' },
  channels: { kind: 'asyncChannel' },
  operations: { kind: 'asyncOperation' },
};

/** What an Add on a top section writes. */
export function asyncApiSectionInsert(section: AsyncApiTopSection): AsyncApiInsertTarget {
  return TOP_TARGETS[section];
}

function isNamedKind(kind: AsyncApiComponentKind): kind is AsyncApiNamedComponentKind {
  return ASYNCAPI_NAMED_COMPONENT_KINDS.some((named) => named === kind);
}

/** What an Add on a kind of reusable part writes. */
export function asyncApiComponentInsert(kind: AsyncApiComponentKind): AsyncApiInsertTarget {
  if (isNamedKind(kind)) return { kind: 'asyncComponent', section: kind };
  return kind === 'schemas' ? { kind: 'asyncSchema' } : { kind: 'asyncMessage' };
}

/** How a text writes its parts; null for one that declares no version of the format. */
function ruleWritten(root: YAMLMap): AsyncApiRule | null {
  const version = scalarString(root, 'asyncapi');
  return version === null ? null : asyncApiRuleSaid(version);
}

/** Whether a text declares a version of the format a page writes values into. */
function pageWritesInto(root: YAMLMap): boolean {
  const rule = ruleWritten(root);
  return rule !== null && asyncApiPageWrites(rule);
}

/**
 * The keys a channel writes, where it takes an operation more: a
 * mapping in block style that is no reference, or a channel that says
 * nothing yet. Null for any other.
 */
function channelKeys(value: unknown): string[] | null {
  if (value === null || (isScalar(value) && value.value === null)) return [];
  if (!isMap(value) || value.flow || findPair(value, '$ref') !== null) return null;
  return [...mapKeys(value)];
}

/** The document's last channel with room for an operation, and the one it has room for; null where none has. */
function operationRoom(root: YAMLMap, rule: AsyncApiRule): { channel: string; room: AsyncApiChannelOperation } | null {
  for (const held of [...(mapAt(root, ['channels'])?.items ?? [])].reverse()) {
    const channel = keyString(held);
    const keys = channelKeys(held.value);
    const room = channel === null || keys === null ? null : asyncApiChannelOperationRoom(rule, keys);
    if (channel !== null && room !== null) return { channel, room };
  }
  return null;
}

/** An operation written into the channel that has room for it; null where none has. */
function channelOperationPlan(root: YAMLMap, rule: AsyncApiRule): YamlInsertPlan | null {
  const place = operationRoom(root, rule);
  if (place === null) return null;
  return {
    snippet: asyncApiChannelOperationSnippet(root, rule, place.room.key),
    section: { path: ['channels', place.channel], seq: false },
  };
}

function written(target: AsyncApiInsertTarget): { path: string[]; snippet: AsyncApiSnippet } {
  switch (target.kind) {
    case 'asyncServer':
      return { path: ['servers'], snippet: ASYNCAPI_SERVER_SNIPPET };
    case 'asyncChannel':
      return { path: ['channels'], snippet: ASYNCAPI_CHANNEL_SNIPPET };
    case 'asyncOperation':
      return { path: ['operations'], snippet: ASYNCAPI_OPERATION_SNIPPET };
    case 'asyncSchema':
      return { path: ['components', 'schemas'], snippet: ASYNCAPI_SCHEMA_SNIPPET };
    case 'asyncMessage':
      return { path: ['components', 'messages'], snippet: ASYNCAPI_MESSAGE_SNIPPET };
    case 'asyncComponent':
      return { path: ['components', target.section], snippet: ASYNCAPI_COMPONENT_SNIPPETS[target.section] };
  }
}

/**
 * Whether a text takes an operation more: always where it keeps them in
 * a section of their own; where its channels write them, while one of
 * its channels — `held` is how many each writes — has room.
 */
export function asyncApiTakesOperation(rule: AsyncApiRule, held: readonly number[]): boolean {
  const words = asyncApiChannelOperationKeys(rule).length;
  return !rule.inChannels || held.some((count) => count < words);
}

/**
 * What a target writes into the AsyncAPI text whose root mapping is
 * `root`, and where; null for a text that declares no version, for a
 * kind of reusable part its version keeps no section for, and for an
 * operation where no channel has room for one.
 */
export function asyncApiInsertPlan(root: YAMLMap, target: AsyncApiInsertTarget): YamlInsertPlan | null {
  const rule = ruleWritten(root);
  if (rule === null) return null;
  if (target.kind === 'asyncOperation' && rule.inChannels) return channelOperationPlan(root, rule);
  if (target.kind === 'asyncComponent' && !rule.namedKinds.includes(target.section)) return null;
  const { path, snippet } = written(target);
  return { snippet: snippet(root, keysAt(root, path), rule), section: { path, seq: false } };
}

/**
 * A field a part of the text does not say yet, written as the part's
 * last: the part's own mapping is the section it lands in. Null for a
 * text that declares no version, and wherever the part takes no such
 * field (`asyncapi-fields`).
 */
export function asyncApiFieldPlan(root: YAMLMap, field: SpecPartField): YamlInsertPlan | null {
  if (ruleWritten(root) === null) return null;
  const snippet = asyncApiFieldSnippet(root, field);
  return snippet === null ? null : { snippet, section: { path: [...field.path], seq: false } };
}

/**
 * Where the part that starts at a place of the text says the name it
 * goes by, where that is not the key it is written under: an operation
 * a channel writes itself, the id it says. Null for any other part.
 */
export function asyncApiSaidNameAt(root: YAMLMap, offset: number): string[] | null {
  const rule = ruleWritten(root);
  if (rule === null) return null;
  for (const held of mapAt(root, ['channels'])?.items ?? []) {
    const channel = keyString(held);
    if (channel === null || !isMap(held.value)) continue;
    for (const key of asyncApiChannelOperationKeys(rule)) {
      const written = findPair(held.value, key);
      if (written !== null && nodeRange(written.key)?.[0] === offset) {
        return ['channels', channel, key, ASYNCAPI_OPERATION_ID];
      }
    }
  }
  return null;
}

/** Which item of a list, each as the text writes it, is the reference written `written`; -1 where none is. */
export function asyncApiListedIndex(items: readonly unknown[], written: string): number {
  return items.findIndex((item) => isMap(item) && scalarString(item, '$ref') === written);
}

/**
 * A part a list of the text names from now on, written as the list's
 * last item: a reference to it, which is what ends up selected. Null
 * for a text a page writes no value into.
 */
export function asyncApiListedPlan(root: YAMLMap, { path, written }: SpecPartListed): YamlInsertPlan | null {
  if (!pageWritesInto(root)) return null;
  const token = yamlScalar(written);
  return { snippet: { lines: [`$ref: ${token}`], token }, section: { path: [...path], seq: true } };
}
