/**
 * OpenAPI's fields — what each kind of part an OpenAPI document holds
 * can say of itself, by the keyword the document writes it under, and
 * the text a field is first written with. Which part of a text takes a
 * field is `openapi-insert`'s; where the text lands is `yaml-insert`'s.
 *
 * A field's first text is the least it must say for the reader to find
 * nothing wrong in it, worded as the scaffolded parts word theirs
 * (`openapi-insert`).
 *
 * A field the format takes one of a set under says the set: the place a
 * parameter is carried in, a security scheme's type, and where a key a
 * scheme asks for is carried. True or false is the text's syntax's to
 * say, wherever it is written.
 *
 * A field that names or lists other parts — an operation's tags, its
 * parameters, the schemes it asks for, a response's links — is not
 * listed: which parts it names is a pick, and a text written for it
 * would pick for the person. A schema's own keywords are not listed
 * yet, nor is anything of a callback or of a security requirement.
 *
 * A part is known by where it is written: an item of `servers` or of
 * `tags`, an entry of a section of `components`, and an operation under
 * a path, a webhook or a reusable path item. A field is listed only
 * where the text takes one: under a mapping in block style
 * (`yaml-mapping`).
 */

import type { YAMLMap } from 'yaml';
import { isScalar } from 'yaml';
import { isOpenApiOperationVerb, OPENAPI_COMPONENT_KINDS } from './openapi-part-keys';
import type { OpenApiPartKind, OpenApiReading } from './openapi-reading';
import { isRecord, own, refOf, text, valueAt } from './spec-doc-values';
import type { SpecPartField, SpecSnippet } from './spec-insertion';
import { findPair } from './yaml-insert';
import { yamlMappingAt } from './yaml-mapping';

interface Field {
  keyword: string;
  snippet: SpecSnippet;
  /** The values the format takes under the keyword, where it takes no other. */
  oneOf?: readonly string[];
}

/** A field that says one value on its keyword's line; the value is what ends up selected. */
function plain(keyword: string, value: string, oneOf?: readonly string[]): Field {
  return {
    keyword,
    snippet: { lines: [`${keyword}: ${value}`], token: value },
    ...(oneOf !== undefined ? { oneOf } : {}),
  };
}

/** A field whose value is written under its keyword, with the word of it that ends up selected. */
function under(keyword: string, token: string, body: string[]): Field {
  return { keyword, snippet: { lines: [`${keyword}:`, ...body.map((line) => `  ${line}`)], token } };
}

const DOCS_URL = 'https://openheaders.com/docs';
const PARAMETER_PLACES = ['path', 'query', 'header', 'cookie'] as const;
const KEY_PLACES = ['query', 'header', 'cookie'] as const;
const SCHEME_TYPES = ['apiKey', 'http', 'mutualTLS', 'oauth2', 'openIdConnect'] as const;

const summary = (part: string) => plain('summary', `${part} summary`);
const description = (part: string) => plain('description', `${part} description`);
const REQUIRED = plain('required', 'true');
const DEPRECATED = plain('deprecated', 'true');
const EXTERNAL_DOCS = under('externalDocs', DOCS_URL, [`url: ${DOCS_URL}`]);
const SCHEMA = under('schema', 'string', ['type: string']);
const CONTENT = under('content', 'application/json', ['application/json:', '  schema:', '    type: object']);

/** What a part of each kind can say, in the order its object lists them; a kind not named here says none yet. */
const FIELDS: Partial<Record<OpenApiPartKind, readonly Field[]>> = {
  servers: [
    plain('url', 'https://api.openheaders.com'),
    description('Server'),
    under('variables', 'newVariable', ['newVariable:', '  default: value']),
  ],
  tags: [plain('name', 'new-tag'), description('Tag'), EXTERNAL_DOCS],
  operations: [
    summary('Operation'),
    description('Operation'),
    plain('operationId', 'newOperation'),
    under('requestBody', 'application/json', ['content:', '  application/json:', '    schema:', '      type: object']),
    under('responses', 'OK', [`'200':`, '  description: OK']),
    DEPRECATED,
    EXTERNAL_DOCS,
  ],
  pathItems: [summary('Path'), description('Path')],
  securitySchemes: [plain('type', 'http', SCHEME_TYPES), description('Security scheme')],
  parameters: [
    plain('name', 'newParameter'),
    plain('in', 'query', PARAMETER_PLACES),
    description('Parameter'),
    REQUIRED,
    DEPRECATED,
    SCHEMA,
    plain('example', 'value'),
  ],
  headers: [description('Header'), REQUIRED, DEPRECATED, SCHEMA],
  responses: [description('Response'), CONTENT],
  requestBodies: [description('Request body'), CONTENT, REQUIRED],
  examples: [summary('Example'), description('Example'), plain('value', 'value')],
  links: [plain('operationId', 'newOperation'), description('Link')],
};

/** What a security scheme can say beside its type and description, by the type it says it is. */
const SCHEME_FIELDS: Readonly<Record<string, readonly Field[]>> = {
  apiKey: [plain('name', 'X-API-Key'), plain('in', 'header', KEY_PLACES)],
  http: [plain('scheme', 'bearer'), plain('bearerFormat', 'JWT')],
  oauth2: [
    under('flows', 'clientCredentials', [
      'clientCredentials:',
      '  tokenUrl: https://openheaders.com/oauth/token',
      '  scopes:',
      '    read: Read access',
    ]),
  ],
  openIdConnect: [plain('openIdConnectUrl', 'https://openheaders.com/.well-known/openid-configuration')],
};

/** Whether a place is a path item's: a path, a webhook or a reusable path item. */
function isPathItem(path: readonly string[]): boolean {
  if (path.length === 2) return path[0] === 'paths' || path[0] === 'webhooks';
  return path.length === 3 && path[0] === 'components' && path[1] === 'pathItems';
}

/** The kind of the part written at a place; null for a place that is no part's. */
function kindAt(path: readonly string[]): OpenApiPartKind | null {
  if (path.length === 2 && (path[0] === 'servers' || path[0] === 'tags')) return path[0];
  if (path.length === 3 && path[0] === 'components') {
    return OPENAPI_COMPONENT_KINDS.find((kind) => kind === path[1]) ?? null;
  }
  const verb = path[path.length - 1];
  return verb !== undefined && isOpenApiOperationVerb(verb) && isPathItem(path.slice(0, -1)) ? 'operations' : null;
}

function fieldsOf(kind: OpenApiPartKind, type: string | undefined): readonly Field[] {
  const fields = FIELDS[kind] ?? [];
  if (kind !== 'securitySchemes' || type === undefined || !Object.hasOwn(SCHEME_FIELDS, type)) return fields;
  return [...fields, ...SCHEME_FIELDS[type]];
}

/**
 * What the part written at a place can say and does not, as the reader
 * reads it. One written as a reference says what another says and takes
 * no field of its own; nor does one the text takes no field under.
 */
export function openApiLackedFields(reading: OpenApiReading, at: readonly string[]): SpecPartField[] {
  const kind = kindAt(at);
  const written = valueAt(reading.root, at);
  if (kind === null || !isRecord(written) || refOf(written) !== undefined || !reading.takesFieldsAt(at)) return [];
  return fieldsOf(kind, text(own(written, 'type')))
    .filter((field) => !Object.hasOwn(written, field.keyword))
    .map((field) => ({ path: at, keyword: field.keyword }));
}

/**
 * The values the format takes at a place, where the place is a field of
 * a part that takes one of a set and no other; null for any other
 * place.
 */
export function openApiFieldValues(reading: OpenApiReading, at: readonly string[]): readonly string[] | null {
  const path = at.slice(0, -1);
  const kind = kindAt(path);
  const written = valueAt(reading.root, path);
  if (kind === null || !isRecord(written)) return null;
  const field = fieldsOf(kind, text(own(written, 'type'))).find((known) => known.keyword === at[at.length - 1]);
  return field?.oneOf ?? null;
}

/** The type a part says it is of, as the text's syntax reads it. */
function typeWritten(part: YAMLMap): string | undefined {
  const type = findPair(part, 'type')?.value;
  return isScalar(type) && typeof type.value === 'string' ? type.value : undefined;
}

/**
 * The text a field is first written with, into the document whose root
 * mapping is `root`; null for a place that holds no part, one written
 * as a reference, a keyword its kind does not say, and one it says
 * already.
 */
export function openApiFieldSnippet(root: YAMLMap, { path, keyword }: SpecPartField): SpecSnippet | null {
  const kind = kindAt(path);
  const part = kind === null ? null : yamlMappingAt(root, path);
  if (kind === null || part === null) return null;
  if (findPair(part, '$ref') !== null || findPair(part, keyword) !== null) return null;
  return fieldsOf(kind, typeWritten(part)).find((known) => known.keyword === keyword)?.snippet ?? null;
}
