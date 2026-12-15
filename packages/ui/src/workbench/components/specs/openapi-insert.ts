/**
 * OpenAPI's scaffolded parts — what an outline row's Add writes into an
 * OpenAPI text and under which section. Where the text lands is
 * `yaml-insert`'s.
 *
 * Inserted names mint a uniqueness suffix so a second click never
 * creates a duplicate key; an operation takes the path's first free
 * verb, of those the text's version writes one under
 * (`openapi-operations`). No plan for a path the text no longer holds,
 * or one with no free verb left.
 *
 * Which head takes what is said here once, for the outline's rows and
 * for the page's heads: a top section its own part, a path an operation,
 * and of the kinds of reusable part the two a text is first given — a
 * schema and a security scheme. Webhooks and the other kinds take none.
 * A reusable part lands where the text keeps its kind, by the version
 * it declares (`openapi-parts`); a text that says where it is served in
 * parts lists no servers, and is written none (`openapi-servers`).
 *
 * A part that is in the text takes what it does not say yet the same
 * way: the field's text is `openapi-fields`', and it lands as the
 * part's last lines.
 *
 * An operation says whose its ways to sign in are by what it writes
 * under `security` (`openapi-security`), so each of the three is a text
 * of that entry: none at all to take the document's, an empty list for
 * no sign-in, and for its own the document's ways written out as the
 * operation's — a requirement a `- ` line, a scheme on it with the
 * scopes asked — so a call signs in as before until a way is changed.
 * Where the document asks for none, its own starts as the one
 * requirement an Add writes. Where the entry lands is the syntax's
 * (`yaml-entry-lines`).
 *
 * An entry that goes by a name of an open set (`openapi-open-sets`) is
 * first written by its set. A response an operation is given under a
 * status says the one thing the format asks of every response, its
 * description: what HTTP calls the status where it has a name for it
 * (`openapi-statuses`), and the words a response's description is first
 * written with otherwise. A body under a content type and a header of a
 * response say a schema of one type: an object for a body, a string for
 * a header and for a body of a type that is text. A header of a text
 * whose headers say their type of themselves
 * (`@openheaders/core/openapi-bodies`) says that type, and no schema.
 *
 * A parameter an operation or a path item is given (`openapi-parameters`)
 * is an item of a list, and goes by no key: one written in place says
 * its name, where a call carries it — and that a call always does, for
 * one in the path, which the format asks of each — and a schema of one
 * type, a string, or that type of itself in a text whose parameters say
 * theirs so; one that names a reusable parameter is a reference to
 * it, written only where the text holds that parameter. Which item of a
 * list is a parameter of a name and a place, and which a reference, is
 * read off the items as the text writes them.
 */

import type { OpenApiBodyRule } from '@openheaders/core/openapi-bodies';
import type { OpenApiOperationRule } from '@openheaders/core/openapi-operations';
import type { OpenApiServerRule } from '@openheaders/core/openapi-servers';
import type { SpecVersion } from '@openheaders/core/spec-version';
import type { YAMLMap } from 'yaml';
import { isMap, isScalar, isSeq } from 'yaml';
import { openApiFieldSnippet } from './openapi-fields';
import type { OpenApiNameSet } from './openapi-open-sets';
import { openApiOperationRuleOf } from './openapi-operations';
import { OPENAPI_PATH_PLACE, openApiParametersAt } from './openapi-parameters';
import type { OpenApiComponentKind } from './openapi-part-keys';
import { type OpenApiPartsKept, openApiPartsKeptOf, openApiPartsSection } from './openapi-parts';
import type { OpenApiSecurityNamed } from './openapi-security';
import { openApiServerRuleOf } from './openapi-servers';
import { openApiStatusPhrase } from './openapi-statuses';
import type { SpecCardWaysOf } from './spec-card-shapes';
import { isLocalRef, pointerSegments } from './spec-doc-values';
import { type SpecPartField, type SpecPartListed, type SpecSnippet, uniqueName } from './spec-insertion';
import { yamlFlowWord } from './yaml-flow-list';
import { findPair, keysAt, mapAt, mapKeys, type YamlInsertPlan, type YamlSection, yamlScalar } from './yaml-insert';

export type OpenApiInsertTarget =
  | { kind: 'server' }
  | { kind: 'tag' }
  | { kind: 'path' }
  | { kind: 'operation'; pathKey: string }
  | { kind: 'schema' }
  | { kind: 'securityScheme' }
  | { kind: 'securityRequirement' };

/** The sections whose entries are the document's own parts, each taking one more. */
export type OpenApiTopSection = 'servers' | 'tags' | 'paths' | 'security';

const TOP_TARGETS: Readonly<Record<OpenApiTopSection, OpenApiInsertTarget>> = {
  servers: { kind: 'server' },
  tags: { kind: 'tag' },
  paths: { kind: 'path' },
  security: { kind: 'securityRequirement' },
};

const COMPONENT_TARGETS: Partial<Record<OpenApiComponentKind, OpenApiInsertTarget>> = {
  schemas: { kind: 'schema' },
  securitySchemes: { kind: 'securityScheme' },
};

/** What an Add on a top section writes. */
export function openApiSectionInsert(section: OpenApiTopSection): OpenApiInsertTarget {
  return TOP_TARGETS[section];
}

/** What an Add on a kind of reusable part writes; undefined for a kind that takes none. */
export function openApiComponentInsert(kind: OpenApiComponentKind): OpenApiInsertTarget | undefined {
  return COMPONENT_TARGETS[kind];
}

/** What an Add on a path writes: an operation under it. */
export function openApiPathInsert(pathKey: string): OpenApiInsertTarget {
  return { kind: 'operation', pathKey };
}

/** The verbs an Add writes an operation under, the likeliest first. */
const OPERATION_VERBS = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options', 'query'];

const SECTIONS: Record<'server' | 'tag' | 'path' | 'securityRequirement', YamlSection> = {
  server: { path: ['servers'], seq: true },
  tag: { path: ['tags'], seq: true },
  path: { path: ['paths'], seq: false },
  securityRequirement: { path: ['security'], seq: true },
};

/**
 * The rules a text's Adds go by, each its declared version's way: which
 * operations a path item writes, where the reusable parts are kept, and
 * how the text says where it is served.
 */
export interface OpenApiInsertRules extends OpenApiPartsKept {
  operationRule: OpenApiOperationRule;
  serverRule: OpenApiServerRule;
}

/** The rules a text's Adds go by, read off the text itself. */
export function openApiInsertRulesOf(content: string): OpenApiInsertRules {
  return {
    ...openApiPartsKeptOf(content),
    operationRule: openApiOperationRuleOf(content),
    serverRule: openApiServerRuleOf(content),
  };
}

/** The section a text keeps its reusable parts of a kind under; null for a kind it keeps none of. */
function partsSection(kept: OpenApiPartsKept, kind: OpenApiComponentKind): YamlSection | null {
  const path = openApiPartsSection(kept, kind);
  return path === null ? null : { path: [...path], seq: false };
}

function serverSnippet(): SpecSnippet {
  const token = 'https://api.openheaders.com';
  return { lines: [`url: '${token}'`, `description: 'Server description'`], token };
}

function existingTagNames(root: YAMLMap): Set<string> {
  const names = new Set<string>();
  const tags = findPair(root, 'tags');
  if (tags && isSeq(tags.value)) {
    for (const item of tags.value.items) {
      if (!isMap(item)) continue;
      const name = findPair(item, 'name');
      if (name && isScalar(name.value) && typeof name.value.value === 'string') names.add(name.value.value);
    }
  }
  return names;
}

function tagSnippet(root: YAMLMap): SpecSnippet {
  const token = uniqueName('new-tag', existingTagNames(root), '-');
  return { lines: [`name: '${token}'`, `description: 'Tag description'`], token };
}

function operationLines(verb: string): string[] {
  return [`${verb}:`, `  summary: 'New operation'`, '  responses:', `    '200':`, `      description: 'OK'`];
}

function pathSnippet(root: YAMLMap): SpecSnippet {
  const token = uniqueName('/new-path', keysAt(root, SECTIONS.path.path), '-');
  return { lines: [`${token}:`, ...operationLines('get').map((line) => `  ${line}`)], token };
}

function operationSnippet(root: YAMLMap, pathKey: string, rule: OpenApiOperationRule): SpecSnippet | null {
  const paths = mapAt(root, SECTIONS.path.path);
  const pathPair = paths ? findPair(paths, pathKey) : null;
  if (!pathPair) return null;
  const taken = isMap(pathPair.value) ? mapKeys(pathPair.value) : new Set<string>();
  const verb = OPERATION_VERBS.find((candidate) => rule.verbs.includes(candidate) && !taken.has(candidate));
  return verb === undefined ? null : { lines: operationLines(verb), token: 'New operation' };
}

function schemaSnippet(root: YAMLMap, section: YamlSection): SpecSnippet {
  const token = uniqueName('NewSchema', keysAt(root, section.path), '');
  return { lines: [`${token}:`, '  type: object'], token };
}

function securitySchemeSnippet(root: YAMLMap, section: YamlSection): SpecSnippet {
  const token = uniqueName('NewSecurityScheme', keysAt(root, section.path), '');
  return { lines: [`${token}:`, '  type: apiKey', '  in: header', `  name: 'X-Api-Key'`], token };
}

function securityRequirementSnippet(root: YAMLMap, kept: OpenApiPartsKept): SpecSnippet {
  // Reference the first declared scheme so the inserted requirement is
  // immediately valid; the placeholder name otherwise.
  const schemes = partsSection(kept, 'securitySchemes');
  const declared = schemes === null ? [] : [...keysAt(root, schemes.path)];
  const token = declared[0] ?? 'NewSecurityScheme';
  return { lines: [`${token}: []`], token };
}

/**
 * What a target writes into the OpenAPI text whose root mapping is
 * `root`, and where; null where it has nothing to write. `rules` is
 * what the text's Adds go by.
 */
export function openApiInsertPlan(
  root: YAMLMap,
  target: OpenApiInsertTarget,
  rules: OpenApiInsertRules,
): YamlInsertPlan | null {
  switch (target.kind) {
    case 'server':
      return rules.serverRule.inParts ? null : { snippet: serverSnippet(), section: SECTIONS.server };
    case 'tag':
      return { snippet: tagSnippet(root), section: SECTIONS.tag };
    case 'path':
      return { snippet: pathSnippet(root), section: SECTIONS.path };
    case 'schema': {
      const section = partsSection(rules, 'schemas');
      return section === null ? null : { snippet: schemaSnippet(root, section), section };
    }
    case 'securityScheme': {
      const section = partsSection(rules, 'securitySchemes');
      return section === null ? null : { snippet: securitySchemeSnippet(root, section), section };
    }
    case 'securityRequirement':
      return { snippet: securityRequirementSnippet(root, rules), section: SECTIONS.securityRequirement };
    case 'operation': {
      const snippet = operationSnippet(root, target.pathKey, rules.operationRule);
      return snippet === null
        ? null
        : { snippet, section: { path: [...SECTIONS.path.path, target.pathKey], seq: false } };
    }
  }
}

/**
 * A field a part of the text does not say yet, written as the part's
 * last: the part's own mapping is the section it lands in. Null
 * wherever the part takes no such field (`openapi-fields`), by the
 * version the text declares.
 */
export function openApiFieldPlan(
  root: YAMLMap,
  field: SpecPartField,
  declared: SpecVersion | null,
): YamlInsertPlan | null {
  const snippet = openApiFieldSnippet(root, field, declared);
  return snippet === null ? null : { snippet, section: { path: [...field.path], seq: false } };
}

/** A response as an operation first writes one under a status, its description what ends up selected. */
function responseSnippet(status: string): SpecSnippet {
  const token = yamlScalar(openApiStatusPhrase(status) ?? 'Response description');
  return { lines: [`${yamlScalar(status)}:`, `  description: ${token}`], token };
}

/** The lines a holder first says a type of one word by: under `schema`, or of itself where the text's holders say theirs so. */
function typeLines(type: string, rule: OpenApiBodyRule): string[] {
  return rule.byParameters ? [`type: ${type}`] : ['schema:', `  type: ${type}`];
}

/** An entry that says a schema of one type and no more, the type what ends up selected. */
function typedSnippet(name: string, lines: readonly string[], type: string): SpecSnippet {
  return { lines: [`${yamlScalar(name)}:`, ...lines.map((line) => `  ${line}`)], token: type };
}

const ENTRY_SNIPPETS: Readonly<Record<OpenApiNameSet, (name: string, rule: OpenApiBodyRule) => SpecSnippet>> = {
  status: responseSnippet,
  // A body of a type that is text is a string; of any other, an object until it says otherwise.
  contentType: (name) => {
    const type = name.startsWith('text/') ? 'string' : 'object';
    return typedSnippet(name, ['schema:', `  type: ${type}`], type);
  },
  header: (name, rule) => typedSnippet(name, typeLines('string', rule), 'string'),
};

/**
 * An entry as its holder first writes one under a name of an open set:
 * a response, a body, a header. `rule` is what the text's bodies say,
 * by the version it declares.
 */
export function openApiEntrySnippet(set: OpenApiNameSet, name: string, rule: OpenApiBodyRule): SpecSnippet {
  return ENTRY_SNIPPETS[set](name, rule);
}

/**
 * A parameter as a list first writes one in place, its type what ends
 * up selected. `rule` is what the text's bodies say, by the version it
 * declares.
 */
export function openApiParameterSnippet(name: string, place: string, rule: OpenApiBodyRule): SpecSnippet {
  const type = 'string';
  return {
    lines: [
      `name: ${yamlScalar(name)}`,
      `in: ${yamlScalar(place)}`,
      ...(place === OPENAPI_PATH_PLACE ? ['required: true'] : []),
      ...typeLines(type, rule),
    ],
    token: type,
  };
}

/** What an item of a list says under a key on its own line, as the text writes it; undefined where it says no plain value. */
function saidUnder(item: unknown, key: string): string | undefined {
  const value = isMap(item) ? findPair(item, key)?.value : undefined;
  if (!isScalar(value)) return undefined;
  return typeof value.value === 'string' || typeof value.value === 'number' ? String(value.value) : undefined;
}

/** The parameter an item of a list is: the item itself, or the one of the text it names by a reference. */
function parameterOf(root: YAMLMap, item: unknown): unknown {
  const ref = saidUnder(item, '$ref');
  return ref !== undefined && isLocalRef(ref) ? mapAt(root, pointerSegments(ref)) : item;
}

/**
 * Which item of a list, each as the text writes it, is a parameter of a
 * name carried in a place — written in place, or named by a reference
 * into the text whose root mapping is `root`; -1 where none is.
 */
export function openApiParameterIndex(root: YAMLMap, items: readonly unknown[], name: string, place: string): number {
  return items.findIndex((item) => {
    const parameter = parameterOf(root, item);
    return saidUnder(parameter, 'name') === name && saidUnder(parameter, 'in') === place;
  });
}

/** Which item of a list, each as the text writes it, is the reference written `written`; -1 where none is. */
export function openApiListedIndex(items: readonly unknown[], written: string): number {
  return items.findIndex((item) => saidUnder(item, '$ref') === written);
}

/**
 * A reusable part a list of the text names from now on, written as the
 * list's last item: a reference to it, which is what ends up selected.
 * Null for a list that names none — any but an operation's and a path
 * item's parameters — and for a reference to no reusable parameter the
 * text holds, where it keeps them (`kept`).
 */
export function openApiListedPlan(
  root: YAMLMap,
  { path, written }: SpecPartListed,
  kept: OpenApiPartsKept,
): YamlInsertPlan | null {
  const section = partsSection(kept, 'parameters');
  if (section === null || !openApiParametersAt(path) || !isLocalRef(written)) return null;
  const named = pointerSegments(written);
  const name = named[section.path.length];
  const reusable = section.path.every((step, index) => named[index] === step);
  if (!reusable || name === undefined || named.length !== section.path.length + 1) return null;
  const parts = mapAt(root, section.path);
  if (parts === null || findPair(parts, name) === null) return null;
  const token = yamlScalar(written);
  return { snippet: { lines: [`$ref: ${token}`], token }, section: { path: [...path], seq: true } };
}

const SECURITY = 'security';

/** A scheme as a requirement first names it: one line, with no scope asked. */
export function openApiSchemeSnippet(name: string): SpecSnippet {
  const token = yamlScalar(name);
  return { lines: [`${token}: []`], token };
}

/** A requirement as the text writes one: a scheme a line, the scopes asked on it; one that names none an empty mapping. */
function requirementLines(schemes: readonly OpenApiSecurityNamed[]): string[] {
  if (schemes.length === 0) return ['{}'];
  return schemes.map(({ name, scopes }) => `${yamlScalar(name)}: [${scopes.map(yamlFlowWord).join(', ')}]`);
}

/**
 * What an operation of the text whose root mapping is `root` writes
 * under `security` to say whose its ways to sign in are; null where it
 * is to write none, and take the document's. `asked` is what the
 * document's own list names, in its order; `kept` where the text keeps
 * its schemes.
 */
export function openApiWaysSnippet(
  root: YAMLMap,
  asked: readonly (readonly OpenApiSecurityNamed[])[],
  whose: SpecCardWaysOf,
  kept: OpenApiPartsKept,
): SpecSnippet | null {
  if (whose === 'document') return null;
  if (whose === 'none') return { lines: [`${SECURITY}: []`], token: SECURITY };
  const ways = asked.length > 0 ? asked.map(requirementLines) : [securityRequirementSnippet(root, kept).lines];
  const items = ways.flatMap(([first, ...rest]) => [`  - ${first}`, ...rest.map((line) => `    ${line}`)]);
  return { lines: [`${SECURITY}:`, ...items], token: SECURITY };
}
