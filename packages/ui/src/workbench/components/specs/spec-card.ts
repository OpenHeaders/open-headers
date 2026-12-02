/**
 * A spec part's card — what the preview shows for the part the caret is
 * in, derived from the text and never stored.
 *
 * Every part has one. An OpenAPI part reads the document: an operation
 * its URL, authorization, parameters by place, body and responses; a
 * schema its properties and what refers to it; the document's head its
 * title, version and servers. A part of the other formats, and any part
 * the document says nothing more about, reads the outline alone: its
 * name, a declared type, what it holds.
 *
 * A name that is a part of the same text carries that part's outline
 * key, so the card can lead there; a key is given only for a part the
 * text holds. A reference to another file is named as written and never
 * read. The card holds no sentence of its own: a fixed heading is a
 * label the view words, everything else is what the document wrote.
 */

import type { SpecFormat } from '@openheaders/core/types';
import { parseSpecDocument } from './spec-doc-path';
import { SPEC_FORMAT_LABELS } from './spec-format-labels';
import type { SpecOutlineNode } from './spec-outline';

/** A run of a declared type: plain text, or a schema's name. */
export interface SpecCardTypePart {
  text: string;
  /** The outline key of the schema this names, when the text holds it. */
  outlineKey?: string;
  /** A reference to another file — named as written, not read. */
  external?: boolean;
}

export interface SpecCardField {
  name: string;
  type: SpecCardTypePart[];
  /** What the document says beside the type, in its own keywords: a format, a default, the allowed values. */
  facts: string[];
  required: boolean;
  deprecated: boolean;
  description?: string;
}

export interface SpecCardLink {
  label: string;
  /** The part's outline key; absent for a name the text holds no part for. */
  outlineKey?: string;
  /** The outline key of the group this names — worded as the sidebar words it. */
  group?: string;
  /** An operation's method. */
  method?: string;
  /** Quiet text after the label: a declared type, a count, the scopes asked. */
  detail?: string;
}

export type SpecCardHeadingLabel =
  | 'authorization'
  | 'pathParameters'
  | 'queryParameters'
  | 'headerParameters'
  | 'cookieParameters'
  | 'body'
  | 'responses'
  | 'operations'
  | 'variables'
  | 'usedBy';

export type SpecCardHeading =
  /** A fixed heading, worded by the view. */
  | { kind: 'label'; label: SpecCardHeadingLabel }
  /** A group's name, worded as the sidebar words it; `text` where it has no wording. */
  | { kind: 'group'; outlineKey: string; text: string }
  /** What the document wrote: a path, a flow, a place. */
  | { kind: 'text'; text: string };

interface SpecCardSectionBase {
  heading: SpecCardHeading | null;
  /** The outline key of the part the heading names, when the text holds it. */
  headingKey?: string;
  /** Marks beside the heading: a media type. */
  chips: string[];
}

export type SpecCardSection =
  | (SpecCardSectionBase & {
      kind: 'fields';
      /** The schema the fields are of, when it has a name. */
      of: SpecCardTypePart[];
      fields: SpecCardField[];
    })
  | (SpecCardSectionBase & { kind: 'links'; links: SpecCardLink[] });

export interface SpecCardCrumb {
  text: string;
  /** The outline key of the group this crumb is — worded as the sidebar words it. */
  group?: string;
}

export interface SpecCard {
  /** Where the part sits, from its outermost group down; empty for the document's head. */
  where: SpecCardCrumb[];
  /** The part's name; empty where the document's head gives none. */
  title: string;
  /** The outline key of the group the card is of — its title is worded as the sidebar words it. */
  titleGroup?: string;
  method?: string;
  chip?: string;
  deprecated: boolean;
  /** One quiet line under the title: a version, an operation's id, a schema's own facts. */
  subtitle?: string;
  url?: string;
  /** Markdown, as the document wrote it. */
  description?: string;
  sections: SpecCardSection[];
  /** The card names a reference to another file. */
  external: boolean;
}

type Json = Record<string, unknown>;

export interface SpecCardSource {
  format: SpecFormat;
  groups: readonly SpecOutlineNode[];
  /** An OpenAPI document as plain values; null for the other formats, whose cards read the outline alone. */
  root: Json | null;
}

const SCHEMA_REF_PREFIX = '#/components/schemas/';

const PLACE_LABELS: ReadonlyMap<string, SpecCardHeadingLabel> = new Map([
  ['path', 'pathParameters'],
  ['query', 'queryParameters'],
  ['header', 'headerParameters'],
  ['cookie', 'cookieParameters'],
]);

const COMPOSERS: readonly (readonly [string, string])[] = [
  ['oneOf', ' | '],
  ['anyOf', ' | '],
  ['allOf', ' & '],
];

/** How far a schema is followed into what it is made of. */
const MAX_SCHEMA_DEPTH = 4;
/** How many allowed values a field names before it trails off. */
const MAX_ENUM_VALUES = 8;

function isRecord(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function text(value: unknown): string | undefined {
  if (typeof value === 'string') return value === '' ? undefined : value;
  return typeof value === 'number' || typeof value === 'boolean' ? String(value) : undefined;
}

/** A value under a name the document's author chose. */
function own(value: unknown, key: string): unknown {
  return isRecord(value) && Object.hasOwn(value, key) ? value[key] : undefined;
}

function refOf(value: unknown): string | undefined {
  return isRecord(value) && typeof value.$ref === 'string' ? value.$ref : undefined;
}

function pointerSegments(pointer: string): string[] {
  return pointer
    .slice(2)
    .split('/')
    .map((segment) => segment.replace(/~1/g, '/').replace(/~0/g, '~'));
}

function pointerTarget(root: Json, pointer: string): unknown {
  let at: unknown = root;
  for (const segment of pointerSegments(pointer)) {
    at = Array.isArray(at) ? at[Number(segment)] : own(at, segment);
    if (at === undefined) return undefined;
  }
  return at;
}

/** What a value is once its local references are followed; a reference to another file stays as written. */
function resolved(root: Json, value: unknown): { value: unknown; external?: string } {
  let at = value;
  for (let hop = 0; hop < MAX_SCHEMA_DEPTH; hop++) {
    const ref = refOf(at);
    if (ref === undefined) return { value: at };
    if (!ref.startsWith('#/')) return { value: undefined, external: ref };
    at = pointerTarget(root, ref);
  }
  return { value: undefined };
}

function schemaKey(name: string): string {
  return `schema:${name}`;
}

function schemeKey(name: string): string {
  return `securityScheme:${name}`;
}

function refPart(root: Json, ref: string): SpecCardTypePart {
  if (!ref.startsWith('#/')) return { text: ref, external: true };
  const name = pointerSegments(ref).pop() ?? ref;
  const held = ref.startsWith(SCHEMA_REF_PREFIX) && own(own(root.components, 'schemas'), name) !== undefined;
  return held ? { text: name, outlineKey: schemaKey(name) } : { text: name };
}

function joined(members: SpecCardTypePart[][], joiner: string): SpecCardTypePart[] {
  return members.flatMap((member, index) => (index === 0 ? member : [{ text: joiner }, ...member]));
}

/** A schema's declared type, a schema it names kept as a name that leads to it. */
function schemaType(root: Json, schema: unknown, depth = 0): SpecCardTypePart[] {
  if (!isRecord(schema) || depth > MAX_SCHEMA_DEPTH) return [];
  const ref = refOf(schema);
  if (ref !== undefined) return [refPart(root, ref)];
  for (const [keyword, joiner] of COMPOSERS) {
    const members = list(schema[keyword])
      .map((member) => schemaType(root, member, depth + 1))
      .filter((member) => member.length > 0);
    if (members.length > 0) return joined(members, joiner);
  }
  const type = Array.isArray(schema.type)
    ? schema.type.filter((entry) => typeof entry === 'string').join(' | ')
    : text(schema.type);
  if (type === 'array' || (type === undefined && schema.items !== undefined)) {
    const items = schemaType(root, schema.items, depth + 1);
    if (items.length === 0) return [{ text: 'array' }];
    return items.length === 1 ? [...items, { text: '[]' }] : [{ text: '(' }, ...items, { text: ')[]' }];
  }
  if (type !== undefined && type !== '') return [{ text: type }];
  if (isRecord(schema.properties)) return [{ text: 'object' }];
  return Array.isArray(schema.enum) ? [{ text: 'enum' }] : [];
}

function factValue(value: unknown): string {
  return typeof value === 'string' ? value : JSON.stringify(value);
}

function schemaFacts(schema: unknown): string[] {
  if (!isRecord(schema) || refOf(schema) !== undefined) return [];
  const facts: string[] = [];
  const format = text(schema.format);
  if (format !== undefined) facts.push(format);
  if (schema.default !== undefined) facts.push(`default: ${factValue(schema.default)}`);
  if (Array.isArray(schema.enum) && schema.enum.length > 0) {
    const values = schema.enum.slice(0, MAX_ENUM_VALUES).map(factValue).join(', ');
    facts.push(`enum: ${values}${schema.enum.length > MAX_ENUM_VALUES ? ', …' : ''}`);
  }
  return facts;
}

function schemaField(root: Json, name: string, schema: unknown, required: boolean): SpecCardField {
  const description = text(own(schema, 'description'));
  return {
    name,
    type: schemaType(root, schema),
    facts: schemaFacts(schema),
    required,
    deprecated: own(schema, 'deprecated') === true,
    ...(description !== undefined ? { description } : {}),
  };
}

/** A schema's properties as fields — its own, a named schema's, and those of every part of an `allOf`. */
function schemaFields(root: Json, schema: unknown, depth = 0): SpecCardField[] {
  const target = resolved(root, schema).value;
  if (!isRecord(target) || depth > MAX_SCHEMA_DEPTH) return [];
  const fields = new Map<string, SpecCardField>();
  for (const member of list(target.allOf)) {
    for (const field of schemaFields(root, member, depth + 1)) fields.set(field.name, field);
  }
  const required = new Set(list(target.required).filter((name) => typeof name === 'string'));
  if (isRecord(target.properties)) {
    for (const [name, property] of Object.entries(target.properties)) {
      fields.set(name, schemaField(root, name, property, required.has(name)));
    }
  }
  if (fields.size === 0 && target.items !== undefined) {
    return [schemaField(root, 'items', target.items, false)];
  }
  return [...fields.values()];
}

function fieldsSection(
  heading: SpecCardHeading | null,
  fields: SpecCardField[],
  more: { chips?: string[]; of?: SpecCardTypePart[] } = {},
): SpecCardSection {
  return { kind: 'fields', heading, chips: more.chips ?? [], of: more.of ?? [], fields };
}

function linksSection(heading: SpecCardHeading | null, links: SpecCardLink[], headingKey?: string): SpecCardSection {
  return { kind: 'links', heading, chips: [], links, ...(headingKey !== undefined ? { headingKey } : {}) };
}

function externalField(ref: string): SpecCardField {
  return { name: '$ref', type: [{ text: ref, external: true }], facts: [], required: false, deprecated: false };
}

/** Parameters by place, a path's first and an operation's own over them. */
function parameterSections(root: Json, ...lists: unknown[]): SpecCardSection[] {
  const byPlace = new Map<string, Map<string, SpecCardField>>();
  const unread: SpecCardField[] = [];
  for (const raw of lists.flatMap(list)) {
    const { value: parameter, external } = resolved(root, raw);
    if (external !== undefined) unread.push(externalField(external));
    const name = text(own(parameter, 'name'));
    if (!isRecord(parameter) || name === undefined) continue;
    const place = text(parameter.in) ?? '';
    const declared = text(parameter.type);
    const schema = parameter.schema ?? (declared !== undefined ? { type: declared } : undefined);
    const description = text(parameter.description);
    const held = byPlace.get(place) ?? new Map<string, SpecCardField>();
    held.set(name, {
      name,
      type: schemaType(root, schema),
      facts: schemaFacts(schema),
      required: parameter.required === true,
      deprecated: parameter.deprecated === true,
      ...(description !== undefined ? { description } : {}),
    });
    byPlace.set(place, held);
  }
  const places = [...PLACE_LABELS.keys(), ...[...byPlace.keys()].filter((place) => !PLACE_LABELS.has(place))];
  const sections: SpecCardSection[] = [];
  for (const place of places) {
    const fields = byPlace.get(place);
    if (fields === undefined) continue;
    const label = PLACE_LABELS.get(place);
    sections.push(
      fieldsSection(label !== undefined ? { kind: 'label', label } : { kind: 'text', text: place }, [
        ...fields.values(),
      ]),
    );
  }
  if (unread.length > 0) sections.push(fieldsSection({ kind: 'text', text: 'parameters' }, unread));
  return sections;
}

/** The media type a body or a response is read in: JSON where it offers it, its first otherwise. */
function firstMedia(content: unknown): { mediaType: string; schema: unknown } | null {
  if (!isRecord(content)) return null;
  const mediaTypes = Object.keys(content);
  const mediaType = mediaTypes.find((name) => name.toLowerCase().includes('json')) ?? mediaTypes[0];
  return mediaType === undefined ? null : { mediaType, schema: own(content[mediaType], 'schema') };
}

function bodySection(root: Json, requestBody: unknown): SpecCardSection[] {
  const heading: SpecCardHeading = { kind: 'label', label: 'body' };
  const { value: body, external } = resolved(root, requestBody);
  if (external !== undefined) return [fieldsSection(heading, [], { of: [{ text: external, external: true }] })];
  const media = firstMedia(own(body, 'content'));
  if (media === null) return [];
  return [
    fieldsSection(heading, schemaFields(root, media.schema), {
      chips: [media.mediaType],
      of: refOf(media.schema) !== undefined ? schemaType(root, media.schema) : [],
    }),
  ];
}

function responsesSection(root: Json, responses: unknown): SpecCardSection[] {
  if (!isRecord(responses)) return [];
  const fields: SpecCardField[] = [];
  for (const [status, raw] of Object.entries(responses)) {
    const { value: response, external } = resolved(root, raw);
    if (external !== undefined) {
      fields.push({ ...externalField(external), name: status });
      continue;
    }
    // A response of the 2.0 shape carries its schema itself.
    const media = firstMedia(own(response, 'content'));
    const schema = media?.schema ?? own(response, 'schema');
    const description = text(own(response, 'description'));
    fields.push({
      name: status,
      type: schemaType(root, schema),
      facts: media !== null ? [media.mediaType] : [],
      required: false,
      deprecated: false,
      ...(description !== undefined ? { description } : {}),
    });
  }
  return fields.length === 0 ? [] : [fieldsSection({ kind: 'label', label: 'responses' }, fields)];
}

/** The schemes a call must carry, each leading to its own part. */
function schemeLinks(root: Json, security: unknown): SpecCardLink[] {
  const links = new Map<string, SpecCardLink>();
  const schemes = own(root.components, 'securitySchemes');
  for (const requirement of list(security)) {
    if (!isRecord(requirement)) continue;
    for (const [name, scopes] of Object.entries(requirement)) {
      const detail = list(scopes)
        .filter((scope) => typeof scope === 'string')
        .join(', ');
      links.set(name, {
        label: name,
        ...(own(schemes, name) !== undefined ? { outlineKey: schemeKey(name) } : {}),
        ...(detail !== '' ? { detail } : {}),
      });
    }
  }
  return [...links.values()];
}

function authorizationSection(root: Json, security: unknown): SpecCardSection[] {
  const links = schemeLinks(root, security);
  return links.length === 0 ? [] : [linksSection({ kind: 'label', label: 'authorization' }, links)];
}

function serverUrl(...lists: unknown[]): string | undefined {
  for (const servers of lists) {
    for (const server of list(servers)) {
      const url = text(own(server, 'url'));
      if (url !== undefined) return url;
    }
  }
  return undefined;
}

/** A row of the outline as a link; an operation with no summary reads as its path, as its row does. */
function partLink(node: SpecOutlineNode, parentLabel: string): SpecCardLink {
  return {
    label: node.method !== undefined && node.label === node.method ? parentLabel : node.label,
    ...(node.offset !== null ? { outlineKey: node.key } : {}),
    ...(node.kind === 'group' ? { group: node.key } : {}),
    ...(node.method !== undefined ? { method: node.method } : {}),
    ...(node.typeText !== undefined ? { detail: node.typeText } : {}),
  };
}

function nodeHeading(node: SpecOutlineNode): SpecCardHeading {
  return node.kind === 'group'
    ? { kind: 'group', outlineKey: node.key, text: node.label }
    : { kind: 'text', text: node.label };
}

/** What a part holds, as links: its parts, or each part that holds parts under its own heading. */
function holdingSections(node: SpecOutlineNode): SpecCardSection[] {
  if (node.children.length === 0) return [];
  if (!node.children.some((child) => child.children.length > 0)) {
    return [
      linksSection(
        null,
        node.children.map((child) => partLink(child, node.label)),
      ),
    ];
  }
  return node.children.map((child) =>
    linksSection(
      nodeHeading(child),
      child.children.map((part) => partLink(part, child.label)),
      child.offset !== null ? child.key : undefined,
    ),
  );
}

/** Whether a value holds a reference to the schema, anywhere under it. */
function refersTo(value: unknown, schemaName: string): boolean {
  const seen = new Set<unknown>();
  const pending: unknown[] = [value];
  while (pending.length > 0) {
    const at = pending.pop();
    if (typeof at !== 'object' || at === null || seen.has(at)) continue;
    seen.add(at);
    const ref = refOf(at);
    if (ref?.startsWith(SCHEMA_REF_PREFIX) && pointerSegments(ref).pop() === schemaName) return true;
    pending.push(...(Array.isArray(at) ? at : Object.values(at)));
  }
  return false;
}

/** The operations of the outline that a test on the document's operation keeps, as links. */
function operationLinks(
  root: Json,
  groups: readonly SpecOutlineNode[],
  keeps: (operation: unknown, pathItem: Json) => boolean,
): SpecCardLink[] {
  const links: SpecCardLink[] = [];
  for (const path of groups.find((group) => group.key === 'paths')?.children ?? []) {
    const pathItem = own(root.paths, path.label);
    if (!isRecord(pathItem)) continue;
    for (const operation of path.children) {
      if (operation.method === undefined) continue;
      if (keeps(pathItem[operation.method.toLowerCase()], pathItem)) links.push(partLink(operation, path.label));
    }
  }
  return links;
}

function usedBySection(root: Json, groups: readonly SpecOutlineNode[], schemaName: string): SpecCardSection {
  const links: SpecCardLink[] = [];
  const schemas = own(root.components, 'schemas');
  if (isRecord(schemas)) {
    for (const [name, schema] of Object.entries(schemas)) {
      if (name !== schemaName && refersTo(schema, schemaName)) links.push({ label: name, outlineKey: schemaKey(name) });
    }
  }
  links.push(
    ...operationLinks(
      root,
      groups,
      (operation, pathItem) => refersTo(operation, schemaName) || refersTo(pathItem.parameters, schemaName),
    ),
  );
  return linksSection({ kind: 'label', label: 'usedBy' }, links);
}

/** A part's own plain values as fields, in the document's keywords. */
function plainFields(value: Json, skip: readonly string[]): SpecCardField[] {
  const fields: SpecCardField[] = [];
  for (const [name, entry] of Object.entries(value)) {
    const said = text(entry);
    if (said === undefined || skip.includes(name)) continue;
    fields.push({ name, type: [{ text: said }], facts: [], required: false, deprecated: false });
  }
  return fields;
}

interface Step {
  node: SpecOutlineNode;
  /** Where the node sits among its group's parts — a list's part is found by it. */
  index: number;
}

/** The outline's nodes down a chain of keys, as far as the outline holds them. */
function walkChain(groups: readonly SpecOutlineNode[], chain: readonly string[]): Step[] {
  const steps: Step[] = [];
  let level = groups;
  for (const key of chain) {
    const index = level.findIndex((node) => node.key === key);
    if (index < 0) break;
    steps.push({ node: level[index], index });
    level = level[index].children;
  }
  return steps;
}

type CardBody = Omit<SpecCard, 'where' | 'external'>;

/** The card the outline alone gives: the part's name, a declared type, what it holds. */
function outlineCard(node: SpecOutlineNode, parentLabel: string): CardBody {
  const chip = node.typeText ?? node.protocol?.toUpperCase();
  return {
    title: partLink(node, parentLabel).label,
    ...(node.kind === 'group' ? { titleGroup: node.key } : {}),
    ...(node.method !== undefined ? { method: node.method } : {}),
    ...(chip !== undefined ? { chip } : {}),
    deprecated: node.deprecated === true,
    sections: holdingSections(node),
  };
}

function described(value: unknown): Pick<SpecCard, 'description'> {
  const description = text(own(value, 'description'));
  return description !== undefined ? { description } : {};
}

function serverFields(servers: unknown): SpecCardField[] {
  const fields: SpecCardField[] = [];
  for (const server of list(servers)) {
    const url = text(own(server, 'url'));
    if (url === undefined) continue;
    fields.push({ name: url, type: [], facts: [], required: false, deprecated: false, ...described(server) });
  }
  return fields;
}

function headCard(source: SpecCardSource): CardBody {
  const chip = SPEC_FORMAT_LABELS[source.format];
  const groups = source.groups.filter((group) => group.offset !== null);
  if (source.root === null) {
    const links = groups.map((group) => ({
      ...partLink(group, ''),
      ...(group.children.length > 0 ? { detail: String(group.children.length) } : {}),
    }));
    return { title: '', chip, deprecated: false, sections: links.length > 0 ? [linksSection(null, links)] : [] };
  }
  const { root } = source;
  const subtitle = text(own(root.info, 'version'));
  const servers = serverFields(root.servers);
  return {
    title: text(own(root.info, 'title')) ?? '',
    chip,
    deprecated: false,
    ...(subtitle !== undefined ? { subtitle } : {}),
    ...described(root.info),
    sections: [
      ...(servers.length > 0
        ? [
            {
              ...fieldsSection({ kind: 'group', outlineKey: 'servers', text: 'servers' }, servers),
              ...(groups.some((group) => group.key === 'servers') ? { headingKey: 'servers' } : {}),
            },
          ]
        : []),
      ...authorizationSection(root, root.security),
    ],
  };
}

function operationCard(root: Json, base: CardBody, node: SpecOutlineNode, pathKey: string): CardBody {
  const pathItem = own(root.paths, pathKey);
  const operation = node.method !== undefined ? own(pathItem, node.method.toLowerCase()) : undefined;
  if (!isRecord(pathItem) || !isRecord(operation)) return base;
  const subtitle = text(operation.operationId);
  const server = serverUrl(operation.servers, pathItem.servers, root.servers);
  return {
    ...base,
    deprecated: operation.deprecated === true,
    ...(subtitle !== undefined ? { subtitle } : {}),
    url: `${(server ?? '').replace(/\/$/, '')}${pathKey}`,
    ...described(operation),
    sections: [
      ...authorizationSection(root, Array.isArray(operation.security) ? operation.security : root.security),
      ...parameterSections(root, pathItem.parameters, operation.parameters),
      ...bodySection(root, operation.requestBody),
      ...responsesSection(root, operation.responses),
    ],
  };
}

function pathCard(root: Json, base: CardBody, node: SpecOutlineNode): CardBody {
  const pathItem = own(root.paths, node.label);
  if (!isRecord(pathItem)) return base;
  const summary = text(pathItem.description) ?? text(pathItem.summary);
  return {
    ...base,
    ...(summary !== undefined ? { description: summary } : {}),
    sections: [
      ...parameterSections(root, pathItem.parameters),
      ...(node.children.length > 0
        ? [
            linksSection(
              { kind: 'label', label: 'operations' },
              node.children.map((operation) => partLink(operation, node.label)),
            ),
          ]
        : []),
    ],
  };
}

function schemaCard(root: Json, base: CardBody, source: SpecCardSource, name: string): CardBody {
  const schema = own(own(root.components, 'schemas'), name);
  if (!isRecord(schema)) return base;
  const type = schemaType(root, schema);
  const facts = schemaFacts(schema);
  const fields = schemaFields(root, schema);
  return {
    ...base,
    ...(refOf(schema) === undefined && type.length > 0 ? { chip: type.map((part) => part.text).join('') } : {}),
    deprecated: schema.deprecated === true,
    ...(facts.length > 0 ? { subtitle: facts.join(' · ') } : {}),
    ...described(schema),
    sections: [
      ...(fields.length > 0
        ? [fieldsSection(null, fields, { of: refOf(schema) !== undefined ? type : [] })]
        : refOf(schema) !== undefined
          ? [fieldsSection(null, [], { of: type })]
          : []),
      usedBySection(root, source.groups, name),
    ],
  };
}

function securitySchemeCard(root: Json, base: CardBody, name: string): CardBody {
  const scheme = own(own(root.components, 'securitySchemes'), name);
  if (!isRecord(scheme)) return base;
  const chip = text(scheme.type);
  const fields = plainFields(scheme, ['type', 'description']);
  const flows: SpecCardSection[] = [];
  if (isRecord(scheme.flows)) {
    for (const [flowName, flow] of Object.entries(scheme.flows)) {
      if (!isRecord(flow)) continue;
      const scopes = isRecord(flow.scopes) ? Object.entries(flow.scopes) : [];
      flows.push(
        fieldsSection({ kind: 'text', text: flowName }, [
          ...plainFields(flow, []),
          ...scopes.map(([scope, said]): SpecCardField => {
            const description = text(said);
            return {
              name: scope,
              type: [],
              facts: [],
              required: false,
              deprecated: false,
              ...(description !== undefined ? { description } : {}),
            };
          }),
        ]),
      );
    }
  }
  return {
    ...base,
    ...(chip !== undefined ? { chip } : {}),
    ...described(scheme),
    sections: [...(fields.length > 0 ? [fieldsSection(null, fields)] : []), ...flows],
  };
}

function serverCard(base: CardBody, server: unknown): CardBody {
  if (!isRecord(server)) return base;
  const variables: SpecCardField[] = [];
  if (isRecord(server.variables)) {
    for (const [name, variable] of Object.entries(server.variables)) {
      variables.push({
        name,
        type: [],
        facts: schemaFacts(variable),
        required: false,
        deprecated: false,
        ...described(variable),
      });
    }
  }
  return {
    ...base,
    ...described(server),
    sections: variables.length > 0 ? [fieldsSection({ kind: 'label', label: 'variables' }, variables)] : [],
  };
}

function tagCard(root: Json, base: CardBody, source: SpecCardSource, tag: unknown): CardBody {
  const name = text(own(tag, 'name'));
  if (name === undefined) return base;
  const links = operationLinks(root, source.groups, (operation) => list(own(operation, 'tags')).includes(name));
  return {
    ...base,
    ...described(tag),
    sections: links.length > 0 ? [linksSection({ kind: 'label', label: 'operations' }, links)] : [],
  };
}

function openApiCard(root: Json, source: SpecCardSource, steps: readonly Step[], base: CardBody): CardBody {
  const { node, index } = steps[steps.length - 1];
  switch (node.kind) {
    case 'operation':
      return operationCard(root, base, node, steps[steps.length - 2]?.node.label ?? '');
    case 'path':
      return pathCard(root, base, node);
    case 'schema':
      return schemaCard(root, base, source, node.label);
    case 'securityScheme':
      return securitySchemeCard(root, base, node.label);
    case 'server':
      return serverCard(base, list(root.servers)[index]);
    case 'tag':
      return tagCard(root, base, source, list(root.tags)[index]);
    case 'securityRequirement': {
      const links = schemeLinks(root, [list(root.security)[index]]);
      return links.length > 0 ? { ...base, sections: [linksSection(null, links)] } : base;
    }
    default:
      return base;
  }
}

function namesAnotherFile(sections: readonly SpecCardSection[]): boolean {
  return sections.some(
    (section) =>
      section.kind === 'fields' &&
      (section.of.some((part) => part.external === true) ||
        section.fields.some((field) => field.type.some((part) => part.external === true))),
  );
}

/**
 * What the cards of one text are read from. An OpenAPI text is parsed
 * here, once for all its cards; the other formats bring their outline.
 */
export function readSpecCardSource(
  content: string,
  format: SpecFormat,
  groups: readonly SpecOutlineNode[],
): SpecCardSource {
  if (format !== 'openapi-3.0' && format !== 'openapi-3.1') return { format, groups, root: null };
  let value: unknown = null;
  try {
    value = parseSpecDocument(content)?.toJS() ?? null;
  } catch {
    // A document whose aliases cannot be written out reads as the outline alone.
  }
  return { format, groups, root: isRecord(value) ? value : null };
}

/**
 * The card of the part at the end of a chain of outline keys — the
 * caret's part. An empty chain is the document's head; a chain the
 * outline holds only the start of gives the card of the part it does
 * hold.
 */
export function buildSpecCard(source: SpecCardSource, chain: readonly string[]): SpecCard {
  const steps = walkChain(source.groups, chain);
  const where = steps.map(
    ({ node }): SpecCardCrumb => ({ text: node.label, ...(node.kind === 'group' ? { group: node.key } : {}) }),
  );
  let body: CardBody;
  if (steps.length === 0) {
    body = headCard(source);
  } else {
    const base = outlineCard(steps[steps.length - 1].node, steps[steps.length - 2]?.node.label ?? '');
    body = source.root === null ? base : openApiCard(source.root, source, steps, base);
  }
  return { where, ...body, external: namesAnotherFile(body.sections) };
}
