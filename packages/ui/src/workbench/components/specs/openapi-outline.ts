/**
 * OpenAPI outline derivation — the structure pane's groups for an
 * OpenAPI spec, computed from the source text and never stored (the
 * spec text is the source of truth; the outline recomputes on the
 * parse-on-idle result).
 *
 * `yaml.parseDocument` is the single position source for BOTH
 * syntaxes: YAML 1.2 is a strict superset of JSON, so a `.json` root
 * file parses through the same AST and every node carries a
 * `range: [start, valueEnd, nodeEnd]` character offset the editor maps
 * to a line via `getPositionAt`. The Files group is entity data
 * (`spec.files`), composed by the pane.
 *
 * The groups stand in vendor order: Servers / Tags / Paths / Webhooks /
 * Components / Security. A group that takes a new part (`openapi-insert`)
 * is listed with no part in it, at no place; Webhooks, and the kinds of
 * reusable part other than schemas and security schemes, are listed
 * where the text holds one.
 *
 * A path or a webhook written as a reference to a reusable path item
 * lists the operations that item writes, each at its own place in the
 * text; the reusable item is one row, as every reusable part is. Such a
 * path takes no new operation: one written under it would stand beside
 * its reference.
 */

import type { Pair, YAMLMap } from 'yaml';
import { isMap, isScalar, isSeq } from 'yaml';
import type { OpenApiInsertTarget } from './openapi-insert';
import {
  isOpenApiOperationVerb,
  OPENAPI_COMPONENT_KINDS,
  type OpenApiComponentKind,
  openApiComponentGroupKey,
  openApiComponentKey,
  openApiOperationKey,
  openApiPathKey,
  openApiSecurityKey,
  openApiServerKey,
  openApiTagKey,
  openApiWebhookKey,
  openApiWebhookOperationKey,
} from './openapi-part-keys';
import { isLocalRef, MAX_REFERENCE_HOPS, pointerSegments } from './spec-doc-values';
import type { SpecOutlineKind, SpecOutlineNode } from './spec-outline';
import { findPair, keyString, nodeRange, parseYamlRoot } from './yaml-insert';
import { yamlNodeAt } from './yaml-node';

/** The kind a reusable part's row is of; any kind not named here is a plain reusable part. */
const COMPONENT_ROW_KINDS: Partial<Record<OpenApiComponentKind, SpecOutlineKind>> = {
  schemas: 'schema',
  securitySchemes: 'securityScheme',
};

/** What an Add on a kind's group writes; a kind not named here takes none, and its group stands only over a part. */
const COMPONENT_INSERTS: Partial<Record<OpenApiComponentKind, OpenApiInsertTarget>> = {
  schemas: { kind: 'schema' },
  securitySchemes: { kind: 'securityScheme' },
};

function nodeOffset(node: unknown): number | null {
  return nodeRange(node)?.[0] ?? null;
}

/** End of the node's own source text (`range[2]` — past trailing content). */
function nodeEnd(node: unknown): number | null {
  return nodeRange(node)?.[2] ?? null;
}

function pairOffset(pair: Pair): number | null {
  return nodeOffset(pair.key) ?? nodeOffset(pair.value);
}

/** A pair's section spans key start → value end. */
function pairEnd(pair: Pair): number | null {
  return nodeEnd(pair.value) ?? nodeEnd(pair.key);
}

/** Spread-ready `end` — present only when the AST carries one. */
function endOf(end: number | null): { end?: number } {
  return end !== null ? { end } : {};
}

/** Scalar string property of a map node, e.g. a server's `url`. */
function scalarProp(node: unknown, key: string): string | null {
  if (!isMap(node)) return null;
  const pair = findPair(node, key);
  if (!pair || !isScalar(pair.value)) return null;
  const value = pair.value.value;
  return typeof value === 'string' || typeof value === 'number' ? String(value) : null;
}

/** A group over a section of the document; `insert` is what the section takes. */
function group(
  key: string,
  label: string,
  pair: Pair | null,
  children: SpecOutlineNode[],
  insert?: OpenApiInsertTarget,
): SpecOutlineNode {
  return {
    key,
    label,
    kind: 'group',
    offset: pair ? pairOffset(pair) : null,
    ...endOf(pair ? pairEnd(pair) : null),
    ...(insert !== undefined ? { insert } : {}),
    children,
  };
}

function seqItems(pair: Pair | null): unknown[] {
  return pair && isSeq(pair.value) ? pair.value.items : [];
}

function mapEntries(pair: Pair | null): { name: string; entry: Pair }[] {
  if (!pair || !isMap(pair.value)) return [];
  return pair.value.items.flatMap((entry) => {
    const name = keyString(entry);
    return name === null ? [] : [{ name, entry }];
  });
}

function buildServers(pair: Pair | null): SpecOutlineNode {
  const children = seqItems(pair).map(
    (item, index): SpecOutlineNode => ({
      key: openApiServerKey(index),
      label: scalarProp(item, 'url') ?? `servers[${index}]`,
      kind: 'server',
      offset: nodeOffset(item),
      ...endOf(nodeEnd(item)),
      children: [],
    }),
  );
  return group('servers', 'servers', pair, children, { kind: 'server' });
}

function buildTags(pair: Pair | null): SpecOutlineNode {
  const children = seqItems(pair).map((item, index): SpecOutlineNode => {
    const name = scalarProp(item, 'name');
    return {
      key: openApiTagKey(name, index),
      label: name ?? `tags[${index}]`,
      kind: 'tag',
      offset: nodeOffset(item),
      ...endOf(nodeEnd(item)),
      children: [],
    };
  });
  return group('tags', 'tags', pair, children, { kind: 'tag' });
}

/** The reference a mapping is written as; null for one that writes its own entries. */
function referenceOf(map: YAMLMap): string | null {
  const pair = findPair(map, '$ref');
  return pair && isScalar(pair.value) && typeof pair.value.value === 'string' ? pair.value.value : null;
}

/**
 * The path item a value is: the mapping itself, or the one a reference
 * names inside the text, followed as the reader follows one
 * (`spec-reading`). Null behind a reference to another file or to
 * nowhere, and for a value that is no mapping.
 */
function pathItemOf(root: YAMLMap, value: unknown): YAMLMap | null {
  let at = value;
  for (let hop = 0; hop < MAX_REFERENCE_HOPS; hop++) {
    if (!isMap(at)) return null;
    const ref = referenceOf(at);
    if (ref === null) return at;
    if (!isLocalRef(ref)) return null;
    at = yamlNodeAt(root, pointerSegments(ref));
  }
  return null;
}

/** The operations a path item writes, each a row keyed by its verb. */
function buildOperations(pathItem: YAMLMap | null, keyOf: (verb: string) => string): SpecOutlineNode[] {
  if (pathItem === null) return [];
  return pathItem.items.flatMap((pair): SpecOutlineNode[] => {
    const verb = keyString(pair);
    if (verb === null || !isOpenApiOperationVerb(verb)) return [];
    return [
      {
        key: keyOf(verb),
        label: scalarProp(pair.value, 'summary') ?? verb.toUpperCase(),
        kind: 'operation',
        offset: pairOffset(pair),
        ...endOf(pairEnd(pair)),
        method: verb.toUpperCase(),
        children: [],
      },
    ];
  });
}

function isReference(value: unknown): boolean {
  return isMap(value) && referenceOf(value) !== null;
}

function buildPaths(root: YAMLMap, pair: Pair | null): SpecOutlineNode {
  const children = mapEntries(pair).map(
    ({ name, entry }): SpecOutlineNode => ({
      key: openApiPathKey(name),
      label: name,
      kind: 'path',
      offset: pairOffset(entry),
      ...endOf(pairEnd(entry)),
      ...(isReference(entry.value) ? {} : { insert: { kind: 'operation', pathKey: name } }),
      children: buildOperations(pathItemOf(root, entry.value), (verb) => openApiOperationKey(name, verb)),
    }),
  );
  return group('paths', 'paths', pair, children, { kind: 'path' });
}

function buildWebhooks(root: YAMLMap, pair: Pair | null): SpecOutlineNode[] {
  const children = mapEntries(pair).map(
    ({ name, entry }): SpecOutlineNode => ({
      key: openApiWebhookKey(name),
      label: name,
      kind: 'webhook',
      offset: pairOffset(entry),
      ...endOf(pairEnd(entry)),
      children: buildOperations(pathItemOf(root, entry.value), (verb) => openApiWebhookOperationKey(name, verb)),
    }),
  );
  return children.length > 0 ? [group('webhooks', 'webhooks', pair, children)] : [];
}

function buildComponents(pair: Pair | null): SpecOutlineNode {
  const map = pair && isMap(pair.value) ? pair.value : null;
  const kinds = OPENAPI_COMPONENT_KINDS.flatMap((kind): SpecOutlineNode[] => {
    const section = map ? findPair(map, kind) : null;
    const insert = COMPONENT_INSERTS[kind];
    const children = mapEntries(section).map(
      ({ name, entry }): SpecOutlineNode => ({
        key: openApiComponentKey(kind, name),
        label: name,
        kind: COMPONENT_ROW_KINDS[kind] ?? 'component',
        offset: pairOffset(entry),
        ...endOf(pairEnd(entry)),
        children: [],
      }),
    );
    if (insert === undefined && children.length === 0) return [];
    return [group(openApiComponentGroupKey(kind), kind, section, children, insert)];
  });
  return group('components', 'components', pair, kinds);
}

function buildSecurity(pair: Pair | null): SpecOutlineNode {
  const children = seqItems(pair).map((item, index): SpecOutlineNode => {
    const names = isMap(item)
      ? item.items.map((entry) => keyString(entry)).filter((name): name is string => name !== null)
      : [];
    return {
      key: openApiSecurityKey(index),
      label: names.length > 0 ? names.join(' + ') : `security[${index}]`,
      kind: 'securityRequirement',
      offset: nodeOffset(item),
      ...endOf(nodeEnd(item)),
      children: [],
    };
  });
  return group('security', 'security', pair, children, { kind: 'securityRequirement' });
}

/**
 * Derive the outline groups from OpenAPI source text. Returns null when
 * the text does not parse to a mapping document — the caller keeps the
 * last good outline on screen (same posture as the validation strip).
 */
export function buildOpenApiOutline(content: string): SpecOutlineNode[] | null {
  const root = parseYamlRoot(content);
  if (root === null) return null;
  return [
    buildServers(findPair(root, 'servers')),
    buildTags(findPair(root, 'tags')),
    buildPaths(root, findPair(root, 'paths')),
    ...buildWebhooks(root, findPair(root, 'webhooks')),
    buildComponents(findPair(root, 'components')),
    buildSecurity(findPair(root, 'security')),
  ];
}
