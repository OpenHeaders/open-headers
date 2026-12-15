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
 * The groups stand in one order: Servers / Paths / Webhooks /
 * Components / Tags / Security. A group that takes a new part — which does is
 * `openapi-insert`'s to say — is listed with no part in it, at no place; Webhooks, and the kinds of
 * reusable part other than schemas and security schemes, are listed
 * where the text holds one — its reusable content types in a text that
 * keeps them, by the version it declares (`openapi-bodies`).
 *
 * A path or a webhook written as a reference to a reusable path item
 * lists the operations that item writes, each at its own place in the
 * text; the reusable item is one row, as every reusable part is. Such a
 * path takes no new operation: one written under it would stand beside
 * its reference.
 *
 * Which operations a path item writes goes by the version the text
 * declares (`openapi-operations`): a row for each, under its verb or
 * under its method among the path item's other methods. Where a tag
 * stands goes by it too (`openapi-tags`): a tag's row under its
 * parent's, where the text's tags say one. So does what a server's row
 * reads (`openapi-servers`): the name the server goes by, where the
 * text's servers say one, and its URL otherwise — and, in a text that
 * says where it is served in parts, a row for each address it is
 * served at, which takes no Add: such a text lists no servers. So does
 * where the reusable parts are read (`openapi-parts`): under
 * `components`, or each kind under its own section of the root, with
 * the same groups over them.
 */

import type { OpenApiOperationRule } from '@openheaders/core/openapi-operations';
import { OPENAPI_PARTS_SECTION } from '@openheaders/core/openapi-parts';
import {
  type OpenApiServerNameWritten,
  type OpenApiServerRule,
  openApiServers,
} from '@openheaders/core/openapi-servers';
import { type OpenApiTagRule, type OpenApiTagWritten, openApiTags } from '@openheaders/core/openapi-tags';

import type { Pair, YAMLMap } from 'yaml';
import { isMap, isScalar, isSeq } from 'yaml';
import {
  type OpenApiInsertTarget,
  openApiComponentInsert,
  openApiPathInsert,
  openApiSectionInsert,
} from './openapi-insert';
import { openApiOperationRuleOf, openApiOperationsWritten } from './openapi-operations';
import {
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
import { type OpenApiPartsKept, openApiPartsKeptOf, openApiPartsSection } from './openapi-parts';
import { OPENAPI_ADDRESS_KEYWORDS, openApiAddressServers, openApiServerRuleOf } from './openapi-servers';
import { openApiTagRuleOf } from './openapi-tags';
import { isLocalRef, MAX_REFERENCE_HOPS, pointerSegments } from './spec-doc-values';
import type { SpecOutlineKind, SpecOutlineNode } from './spec-outline';
import { findPair, keyString, mapAt, nodeRange, parseYamlRoot } from './yaml-insert';
import { yamlNodeAt } from './yaml-node';

/** The kind a reusable part's row is of; any kind not named here is a plain reusable part. */
const COMPONENT_ROW_KINDS: Partial<Record<OpenApiComponentKind, SpecOutlineKind>> = {
  schemas: 'schema',
  securitySchemes: 'securityScheme',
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

/** What a text's root says under one keyword, as its values read; undefined where it says a mapping or nothing there. */
function saidUnder(root: YAMLMap, keyword: string): unknown {
  const value = findPair(root, keyword)?.value;
  return isScalar(value) || isSeq(value) ? value.toJSON() : undefined;
}

/**
 * The servers of a text that says where it is served in parts
 * (`openapi-servers`): a row for each address, by its URL, at the place
 * that makes it a server of its own — an item of the list of schemes,
 * or the entry the host or the base path is written as.
 */
function buildAddressServers(root: YAMLMap): SpecOutlineNode {
  const said = Object.fromEntries(OPENAPI_ADDRESS_KEYWORDS.map((keyword) => [keyword, saidUnder(root, keyword)]));
  const children = openApiAddressServers(said).map(({ url, path }, index): SpecOutlineNode => {
    const [keyword, item] = path;
    const pair = findPair(root, keyword);
    const listed =
      item !== undefined && pair !== null && isSeq(pair.value) ? pair.value.items[Number(item)] : undefined;
    return {
      key: openApiServerKey(index),
      label: url,
      kind: 'server',
      offset: listed !== undefined ? nodeOffset(listed) : pair !== null ? pairOffset(pair) : null,
      ...endOf(listed !== undefined ? nodeEnd(listed) : pair !== null ? pairEnd(pair) : null),
      children: [],
    };
  });
  return group('servers', 'servers', null, children);
}

/**
 * The servers, a row each: by the name a server goes by, where the
 * text's servers say one (`openapi-servers`), and by its URL otherwise.
 */
function buildServers(rule: OpenApiServerRule, root: YAMLMap): SpecOutlineNode {
  if (rule.inParts) return buildAddressServers(root);
  const pair = findPair(root, 'servers');
  const items = seqItems(pair);
  const { names } = openApiServers(
    rule,
    items.flatMap((item, at): OpenApiServerNameWritten[] => {
      const name = scalarProp(item, 'name');
      return name === null || name === '' ? [] : [{ at, name }];
    }),
  );
  const children = items.map(
    (item, index): SpecOutlineNode => ({
      key: openApiServerKey(index),
      label: names.get(index) ?? scalarProp(item, 'url') ?? `servers[${index}]`,
      kind: 'server',
      offset: nodeOffset(item),
      ...endOf(nodeEnd(item)),
      children: [],
    }),
  );
  return group('servers', 'servers', pair, children, openApiSectionInsert('servers'));
}

/**
 * The tags, a row each, a tag's row under its parent's where the text's
 * tags say one (`openapi-tags`): the rows of a level stand in the
 * order the list writes them. An entry that is no tag by its name — a
 * second of one name, one that says none — is a row at the top level.
 */
function buildTags(rule: OpenApiTagRule, pair: Pair | null): SpecOutlineNode {
  const items = seqItems(pair);
  const names = items.map((item) => scalarProp(item, 'name'));
  const tags = openApiTags(
    rule,
    items.flatMap((item, at): OpenApiTagWritten[] => {
      const name = names[at];
      if (name === null || name === '') return [];
      const parent = scalarProp(item, 'parent');
      return [{ at, name, ...(parent !== null && parent !== '' ? { parent } : {}) }];
    }),
  );
  const rowOf = (index: number): SpecOutlineNode => {
    const name = names[index];
    const place = name === null ? undefined : tags.byName.get(name);
    const holds = place?.at === index ? place.holds : [];
    return {
      key: openApiTagKey(name, index),
      label: name ?? `tags[${index}]`,
      kind: 'tag',
      offset: nodeOffset(items[index]),
      ...endOf(nodeEnd(items[index])),
      children: holds.flatMap((held) => {
        const at = tags.byName.get(held)?.at;
        return at === undefined ? [] : [rowOf(at)];
      }),
    };
  };
  const under = new Set(tags.places.filter((place) => place.parents.length > 0).map((place) => place.at));
  const children = items.flatMap((_item, index) => (under.has(index) ? [] : [rowOf(index)]));
  return group('tags', 'tags', pair, children, openApiSectionInsert('tags'));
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

/** The operations a path item writes, each a row keyed by the name it is written under. */
function buildOperations(
  rule: OpenApiOperationRule,
  pathItem: YAMLMap | null,
  keyOf: (name: string) => string,
): SpecOutlineNode[] {
  if (pathItem === null) return [];
  return openApiOperationsWritten(rule, pathItem).map(
    ({ name, method, pair }): SpecOutlineNode => ({
      key: keyOf(name),
      label: scalarProp(pair.value, 'summary') ?? method,
      kind: 'operation',
      offset: pairOffset(pair),
      ...endOf(pairEnd(pair)),
      method,
      children: [],
    }),
  );
}

function isReference(value: unknown): boolean {
  return isMap(value) && referenceOf(value) !== null;
}

function buildPaths(rule: OpenApiOperationRule, root: YAMLMap, pair: Pair | null): SpecOutlineNode {
  const children = mapEntries(pair).map(
    ({ name, entry }): SpecOutlineNode => ({
      key: openApiPathKey(name),
      label: name,
      kind: 'path',
      offset: pairOffset(entry),
      ...endOf(pairEnd(entry)),
      ...(isReference(entry.value) ? {} : { insert: openApiPathInsert(name) }),
      children: buildOperations(rule, pathItemOf(root, entry.value), (written) => openApiOperationKey(name, written)),
    }),
  );
  return group('paths', 'paths', pair, children, openApiSectionInsert('paths'));
}

function buildWebhooks(rule: OpenApiOperationRule, root: YAMLMap, pair: Pair | null): SpecOutlineNode[] {
  const children = mapEntries(pair).map(
    ({ name, entry }): SpecOutlineNode => ({
      key: openApiWebhookKey(name),
      label: name,
      kind: 'webhook',
      offset: pairOffset(entry),
      ...endOf(pairEnd(entry)),
      children: buildOperations(rule, pathItemOf(root, entry.value), (written) =>
        openApiWebhookOperationKey(name, written),
      ),
    }),
  );
  return children.length > 0 ? [group('webhooks', 'webhooks', pair, children)] : [];
}

/** The entry a text writes at a place, by the names from its root down to it; null where it writes none there. */
function pairAt(root: YAMLMap, path: readonly string[]): Pair | null {
  const key = path[path.length - 1];
  const holder = mapAt(root, path.slice(0, -1));
  return holder !== null && key !== undefined ? findPair(holder, key) : null;
}

/**
 * The reusable parts, a group for each kind the text keeps, over where
 * it keeps the kind (`openapi-parts`). The group over them all stands
 * at the one section that holds them, where the text has one.
 */
function buildComponents(kept: OpenApiPartsKept, root: YAMLMap): SpecOutlineNode {
  const kinds = OPENAPI_COMPONENT_KINDS.flatMap((kind): SpecOutlineNode[] => {
    const at = openApiPartsSection(kept, kind);
    if (at === null) return [];
    const section = pairAt(root, at);
    // A kind that takes no part is listed only over one.
    const insert = openApiComponentInsert(kind);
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
  const pair = kept.partRule.atRoot ? null : findPair(root, OPENAPI_PARTS_SECTION);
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
  return group('security', 'security', pair, children, openApiSectionInsert('security'));
}

/**
 * Derive the outline groups from OpenAPI source text. Returns null when
 * the text does not parse to a mapping document — the caller keeps the
 * last good outline on screen (same posture as the validation strip).
 */
export function buildOpenApiOutline(content: string): SpecOutlineNode[] | null {
  const root = parseYamlRoot(content);
  if (root === null) return null;
  const rule = openApiOperationRuleOf(content);
  return [
    buildServers(openApiServerRuleOf(content), root),
    buildPaths(rule, root, findPair(root, 'paths')),
    ...buildWebhooks(rule, root, findPair(root, 'webhooks')),
    buildComponents(openApiPartsKeptOf(content), root),
    buildTags(openApiTagRuleOf(content), findPair(root, 'tags')),
    buildSecurity(findPair(root, 'security')),
  ];
}
