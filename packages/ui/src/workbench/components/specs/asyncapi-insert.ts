/**
 * AsyncAPI's Adds — which part an Add writes into an AsyncAPI text of
 * the newest form (`asyncapi-rule`) and under which section. What a part's text is is `asyncapi-snippets`';
 * where the text lands is `yaml-insert`'s.
 *
 * The parts are the newest form's, where servers, channels and operations
 * are each a map of named entries: a 2.x text, which writes them
 * another way, gets no plan. A top section takes its own part; every
 * kind of reusable part takes one under its section of `components`.
 *
 * A part that is in the text takes what it does not say yet the same
 * way: the field's text is `asyncapi-fields`', and it lands as the
 * part's last lines. A list of names takes its next the same way too:
 * a reference to the part, written as the list's last item, the list's
 * key with it where the part writes none yet.
 */

import { ASYNCAPI_NAMED_COMPONENT_KINDS, type AsyncApiNamedComponentKind } from '@openheaders/core/asyncapi';
import type { YAMLMap } from 'yaml';
import { isMap } from 'yaml';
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
  scalarString,
} from './asyncapi-snippets';
import type { SpecPartField, SpecPartListed } from './spec-insertion';
import { keysAt, type YamlInsertPlan, yamlScalar } from './yaml-insert';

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

/** Whether a text declares a version of the format a page writes into. */
function pageWritesInto(root: YAMLMap): boolean {
  const version = scalarString(root, 'asyncapi');
  return version !== null && asyncApiPageWrites(asyncApiRuleSaid(version));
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

/** What a target writes into the AsyncAPI text whose root mapping is `root`, and where; null for a text a page does not write into. */
export function asyncApiInsertPlan(root: YAMLMap, target: AsyncApiInsertTarget): YamlInsertPlan | null {
  if (!pageWritesInto(root)) return null;
  const { path, snippet } = written(target);
  return { snippet: snippet(root, keysAt(root, path)), section: { path, seq: false } };
}

/**
 * A field a part of the text does not say yet, written as the part's
 * last: the part's own mapping is the section it lands in. Null for a
 * text a page does not write into, and wherever the part takes no such
 * field (`asyncapi-fields`).
 */
export function asyncApiFieldPlan(root: YAMLMap, field: SpecPartField): YamlInsertPlan | null {
  if (!pageWritesInto(root)) return null;
  const snippet = asyncApiFieldSnippet(root, field);
  return snippet === null ? null : { snippet, section: { path: [...field.path], seq: false } };
}

/** Which item of a list, each as the text writes it, is the reference written `written`; -1 where none is. */
export function asyncApiListedIndex(items: readonly unknown[], written: string): number {
  return items.findIndex((item) => isMap(item) && scalarString(item, '$ref') === written);
}

/**
 * A part a list of the text names from now on, written as the list's
 * last item: a reference to it, which is what ends up selected. Null
 * for a text a page does not write into.
 */
export function asyncApiListedPlan(root: YAMLMap, { path, written }: SpecPartListed): YamlInsertPlan | null {
  if (!pageWritesInto(root)) return null;
  const token = yamlScalar(written);
  return { snippet: { lines: [`$ref: ${token}`], token }, section: { path: [...path], seq: true } };
}
