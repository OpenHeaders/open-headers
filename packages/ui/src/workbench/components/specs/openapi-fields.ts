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
 * would pick for the person. Nothing of a callback or of a security
 * requirement is listed yet.
 *
 * A schema says what its type takes in the dialect of the text's
 * version (`openapi-schemas`), and is asked wherever one is written: a
 * reusable schema, and any schema written inside one or under a part —
 * a property, an array's items, a body's.
 *
 * An example given by name is no part with a row of its own
 * (`openapi-examples`): where it is written in place it takes its
 * summary, the one line read over its value. Nor is a parameter an
 * operation or a path lists, or a header a response says: written in
 * place, each takes its one example with no name — and no more yet. A
 * part gives its examples one way and never both, so a field the part
 * says another way is none it lacks (`unless`).
 *
 * Any other part is known by where it is written: an item of `servers`
 * or of `tags`, an entry of a section of `components`, and an operation
 * under a path, a webhook or a reusable path item. A field is listed
 * only where the text takes one: under a mapping in block style
 * (`yaml-mapping`).
 */

import type { YAMLMap } from 'yaml';
import { isScalar } from 'yaml';
import { OPENAPI_EXAMPLE, OPENAPI_EXAMPLES, openApiExampleAt } from './openapi-examples';
import { isOpenApiOperationVerb, OPENAPI_COMPONENT_KINDS } from './openapi-part-keys';
import { openApiHeldAt } from './openapi-places';
import type { OpenApiPartKind, OpenApiReading } from './openapi-reading';
import { openApiSchemaAt, openApiSchemaKeywords } from './openapi-schemas';
import type { SchemaSaid } from './schema-keywords';
import { isRecord, own, refOf, text, valueAt } from './spec-doc-values';
import type { SpecPartField, SpecSnippet } from './spec-insertion';
import { findPair } from './yaml-insert';
import { yamlMappingAt } from './yaml-mapping';

interface Field {
  keyword: string;
  snippet: SpecSnippet;
  /** The values the format takes under the keyword, where it takes no other. */
  oneOf?: readonly string[];
  /** The keyword a part says the same thing another way under: one that says it takes this field no more. */
  unless?: string;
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
/** The one example a parameter and a header give with no name, where they name none. */
const EXAMPLE: Field = { ...plain(OPENAPI_EXAMPLE, 'value'), unless: OPENAPI_EXAMPLES };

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
    EXAMPLE,
  ],
  headers: [description('Header'), REQUIRED, DEPRECATED, SCHEMA, EXAMPLE],
  responses: [description('Response'), CONTENT],
  requestBodies: [description('Request body'), CONTENT, REQUIRED],
  examples: [summary('Example'), description('Example'), plain('value', 'value')],
  links: [plain('operationId', 'newOperation'), description('Link')],
};

/** What an example given by name says over its value, where it is read. */
const NAMED_EXAMPLE: readonly Field[] = [summary('Example')];

/** What a parameter and a header written in place, with no row of their own, take from a page. */
const ENTRY: readonly Field[] = [EXAMPLE];

/** Whether a place is a parameter's or a header's, wherever the document writes one. */
function isEntry(path: readonly string[]): boolean {
  const held = openApiHeldAt(path);
  return held === 'parameter' || held === 'header';
}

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

/** What the value written at a place says that its fields go by, and the version its text says it is of. */
interface Written extends SchemaSaid {
  version: string | undefined;
}

/**
 * What the value written at a place is listed with: a schema what its
 * type takes, wherever it is written; a part of any other kind what its
 * kind does; a parameter and a header written in place their own.
 */
function listedAt(path: readonly string[], said: Written): readonly Field[] {
  if (openApiSchemaAt(path)) return openApiSchemaKeywords(said.version, said);
  if (openApiExampleAt(path) === 'named') return NAMED_EXAMPLE;
  const kind = kindAt(path);
  if (kind !== null) return fieldsOf(kind, said.type);
  return isEntry(path) ? ENTRY : [];
}

/** What the value written at a place can say: what it is listed with, less what it says another way already. */
function fieldsAt(path: readonly string[], said: Written): readonly Field[] {
  return listedAt(path, said).filter(({ unless }) => unless === undefined || !said.says(unless));
}

/**
 * What the part or the schema written at a place can say and does not,
 * as the reader reads it. One written as a reference says what another
 * says and takes no field of its own; nor does one the text takes no
 * field under.
 */
export function openApiLackedFields(reading: OpenApiReading, at: readonly string[]): SpecPartField[] {
  const written = valueAt(reading.root, at);
  if (!isRecord(written) || refOf(written) !== undefined || !reading.takesFieldsAt(at)) return [];
  const says = (keyword: string) => Object.hasOwn(written, keyword);
  const said: Written = { type: text(own(written, 'type')), says, version: text(reading.root.openapi) };
  return fieldsAt(at, said)
    .filter((field) => !says(field.keyword))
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

/** The version a text says it is of, as the text's syntax reads it: a text, or the number it reads as. */
function versionWritten(root: YAMLMap): string | undefined {
  const version = findPair(root, 'openapi')?.value;
  if (!isScalar(version)) return undefined;
  return typeof version.value === 'string' || typeof version.value === 'number' ? String(version.value) : undefined;
}

/**
 * The text a field is first written with, into the document whose root
 * mapping is `root`; null for a place that holds neither a part nor a
 * schema, one written as a reference, a keyword it does not say, and
 * one it says already.
 */
export function openApiFieldSnippet(root: YAMLMap, { path, keyword }: SpecPartField): SpecSnippet | null {
  const written = yamlMappingAt(root, path);
  if (written === null || findPair(written, '$ref') !== null || findPair(written, keyword) !== null) return null;
  const said: Written = {
    type: typeWritten(written),
    says: (known) => findPair(written, known) !== null,
    version: versionWritten(root),
  };
  return fieldsAt(path, said).find((known) => known.keyword === keyword)?.snippet ?? null;
}
