/**
 * OpenAPI's cards — what an OpenAPI document says of a part: an
 * operation its URL, authorization, parameters by place, body and
 * responses; a schema its properties and what refers to it; the
 * document's head its title, version and servers. A part the document
 * says nothing more about keeps the card the outline gave it.
 */

import type { SpecFormat } from '@openheaders/core/types';
import { type OutlineStep, partLink } from './outline-card';
import { type SchemaDialect, schemaFacts, schemaFields, schemaType } from './schema-fields';
import {
  factsSection,
  factText,
  fieldsSection,
  linksSection,
  plainField,
  type SpecCardBody,
  type SpecCardField,
  type SpecCardHeading,
  type SpecCardHeadingLabel,
  type SpecCardLink,
  type SpecCardSection,
  type SpecCardTypePart,
} from './spec-card-shapes';
import { isLocalRef, isRecord, type Json, list, own, pointerSegments, refOf, resolved, text } from './spec-doc-values';
import { SPEC_FORMAT_LABELS } from './spec-format-labels';
import type { SpecOutlineNode } from './spec-outline';

const SCHEMA_REF_PREFIX = '#/components/schemas/';

const PLACE_LABELS: ReadonlyMap<string, SpecCardHeadingLabel> = new Map([
  ['path', 'pathParameters'],
  ['query', 'queryParameters'],
  ['header', 'headerParameters'],
  ['cookie', 'cookieParameters'],
]);

function schemaKey(name: string): string {
  return `schema:${name}`;
}

function schemeKey(name: string): string {
  return `securityScheme:${name}`;
}

function refPart(root: Json, ref: string): SpecCardTypePart {
  if (!isLocalRef(ref)) return { text: ref, external: true };
  const name = pointerSegments(ref).pop() ?? ref;
  const held = ref.startsWith(SCHEMA_REF_PREFIX) && own(own(root.components, 'schemas'), name) !== undefined;
  return held ? { text: name, outlineKey: schemaKey(name) } : { text: name };
}

function openApiDialect(root: Json): SchemaDialect {
  return {
    root,
    refPart: (ref) => refPart(root, ref),
    facts: [
      ['format', 'bare'],
      ['default', 'value'],
      ['enum', 'list'],
    ],
  };
}

function externalField(ref: string): SpecCardField {
  return plainField('$ref', { type: [{ text: ref, external: true }] });
}

/** Parameters by place, a path's first and an operation's own over them. */
function parameterSections(dialect: SchemaDialect, ...lists: unknown[]): SpecCardSection[] {
  const byPlace = new Map<string, Map<string, SpecCardField>>();
  const unread: SpecCardField[] = [];
  for (const raw of lists.flatMap(list)) {
    const { value: parameter, external } = resolved(dialect.root, raw);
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
      type: schemaType(dialect, schema),
      facts: schemaFacts(dialect, schema),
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

function bodySection(dialect: SchemaDialect, requestBody: unknown): SpecCardSection[] {
  const heading: SpecCardHeading = { kind: 'label', label: 'body' };
  const { value: body, external } = resolved(dialect.root, requestBody);
  if (external !== undefined) return [fieldsSection(heading, [], { of: [{ text: external, external: true }] })];
  const media = firstMedia(own(body, 'content'));
  if (media === null) return [];
  return [
    fieldsSection(heading, schemaFields(dialect, media.schema), {
      chips: [media.mediaType],
      of: refOf(media.schema) !== undefined ? schemaType(dialect, media.schema) : [],
    }),
  ];
}

function responsesSection(dialect: SchemaDialect, responses: unknown): SpecCardSection[] {
  if (!isRecord(responses)) return [];
  const fields: SpecCardField[] = [];
  for (const [status, raw] of Object.entries(responses)) {
    const { value: response, external } = resolved(dialect.root, raw);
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
      type: schemaType(dialect, schema),
      facts: media !== null ? [{ text: media.mediaType }] : [],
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
    fields.push(plainField(name, { type: [{ text: said }] }));
  }
  return fields;
}

function described(value: unknown): Pick<SpecCardBody, 'description'> {
  const description = text(own(value, 'description'));
  return description !== undefined ? { description } : {};
}

function serverFields(servers: unknown): SpecCardField[] {
  const fields: SpecCardField[] = [];
  for (const server of list(servers)) {
    const url = text(own(server, 'url'));
    if (url === undefined) continue;
    fields.push(plainField(url, described(server)));
  }
  return fields;
}

export function openApiHeadCard(root: Json, format: SpecFormat, groups: readonly SpecOutlineNode[]): SpecCardBody {
  const subtitle = text(own(root.info, 'version'));
  const servers = serverFields(root.servers);
  return {
    title: text(own(root.info, 'title')) ?? '',
    chip: SPEC_FORMAT_LABELS[format],
    deprecated: false,
    ...(subtitle !== undefined ? { subtitle } : {}),
    ...described(root.info),
    sections: [
      ...(servers.length > 0
        ? [
            {
              ...fieldsSection({ kind: 'group', outlineKey: 'servers', text: 'servers' }, servers),
              ...(groups.some((group) => group.key === 'servers' && group.offset !== null)
                ? { headingKey: 'servers' }
                : {}),
            },
          ]
        : []),
      ...authorizationSection(root, root.security),
    ],
  };
}

function operationCard(
  dialect: SchemaDialect,
  base: SpecCardBody,
  node: SpecOutlineNode,
  pathKey: string,
): SpecCardBody {
  const { root } = dialect;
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
      ...parameterSections(dialect, pathItem.parameters, operation.parameters),
      ...bodySection(dialect, operation.requestBody),
      ...responsesSection(dialect, operation.responses),
    ],
  };
}

function pathCard(dialect: SchemaDialect, base: SpecCardBody, node: SpecOutlineNode): SpecCardBody {
  const pathItem = own(dialect.root.paths, node.label);
  if (!isRecord(pathItem)) return base;
  const summary = text(pathItem.description) ?? text(pathItem.summary);
  return {
    ...base,
    ...(summary !== undefined ? { description: summary } : {}),
    sections: [
      ...parameterSections(dialect, pathItem.parameters),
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

function schemaCard(
  dialect: SchemaDialect,
  base: SpecCardBody,
  groups: readonly SpecOutlineNode[],
  name: string,
): SpecCardBody {
  const { root } = dialect;
  const schema = own(own(root.components, 'schemas'), name);
  if (!isRecord(schema)) return base;
  const type = schemaType(dialect, schema);
  const facts = schemaFacts(dialect, schema);
  const fields = schemaFields(dialect, schema);
  return {
    ...base,
    ...(refOf(schema) === undefined && type.length > 0 ? { chip: type.map((part) => part.text).join('') } : {}),
    deprecated: schema.deprecated === true,
    ...(facts.length > 0 ? { subtitle: facts.map(factText).join(' · ') } : {}),
    ...described(schema),
    sections: [
      ...(fields.length > 0
        ? [fieldsSection(null, fields, { of: refOf(schema) !== undefined ? type : [] })]
        : refOf(schema) !== undefined
          ? [fieldsSection(null, [], { of: type })]
          : []),
      usedBySection(root, groups, name),
    ],
  };
}

function securitySchemeCard(root: Json, base: SpecCardBody, name: string): SpecCardBody {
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
            return plainField(scope, description !== undefined ? { description } : {});
          }),
        ]),
      );
    }
  }
  return {
    ...base,
    ...(chip !== undefined ? { chip } : {}),
    ...described(scheme),
    sections: [...(fields.length > 0 ? [factsSection(null, fields)] : []), ...flows],
  };
}

function serverCard(dialect: SchemaDialect, base: SpecCardBody, server: unknown): SpecCardBody {
  if (!isRecord(server)) return base;
  const variables: SpecCardField[] = [];
  if (isRecord(server.variables)) {
    for (const [name, variable] of Object.entries(server.variables)) {
      variables.push(plainField(name, { facts: schemaFacts(dialect, variable), ...described(variable) }));
    }
  }
  return {
    ...base,
    ...described(server),
    sections: variables.length > 0 ? [fieldsSection({ kind: 'label', label: 'variables' }, variables)] : [],
  };
}

function tagCard(root: Json, base: SpecCardBody, groups: readonly SpecOutlineNode[], tag: unknown): SpecCardBody {
  const name = text(own(tag, 'name'));
  if (name === undefined) return base;
  const links = operationLinks(root, groups, (operation) => list(own(operation, 'tags')).includes(name));
  return {
    ...base,
    ...described(tag),
    sections: links.length > 0 ? [linksSection({ kind: 'label', label: 'operations' }, links)] : [],
  };
}

/** The card of the part at the end of the steps; `base` is what the outline gave it. */
export function openApiPartCard(
  root: Json,
  groups: readonly SpecOutlineNode[],
  steps: readonly OutlineStep[],
  base: SpecCardBody,
): SpecCardBody {
  const dialect = openApiDialect(root);
  const { node, index } = steps[steps.length - 1];
  switch (node.kind) {
    case 'operation':
      return operationCard(dialect, base, node, steps[steps.length - 2]?.node.label ?? '');
    case 'path':
      return pathCard(dialect, base, node);
    case 'schema':
      return schemaCard(dialect, base, groups, node.label);
    case 'securityScheme':
      return securitySchemeCard(root, base, node.label);
    case 'server':
      return serverCard(dialect, base, list(root.servers)[index]);
    case 'tag':
      return tagCard(root, base, groups, list(root.tags)[index]);
    case 'securityRequirement': {
      const links = schemeLinks(root, [list(root.security)[index]]);
      return links.length > 0 ? { ...base, sections: [linksSection(null, links)] } : base;
    }
    default:
      return base;
  }
}
