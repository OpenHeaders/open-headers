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
 * parameter is carried in, a security scheme's type, where a key a
 * scheme asks for is carried, and the way a parameter's value is
 * written out, which goes by the place the parameter says it is carried
 * in. True or false is the text's syntax's to say, wherever it is
 * written.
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
 * place, each takes its description and its one example with no name,
 * and a parameter how its value is written out. That a call must carry
 * one is its row's to tick and no field here (`openapi-flags`); its name
 * and its place are what it is listed by. That a part is no longer to
 * be used is a tick's too, wherever the part is written: an operation's,
 * a parameter's, a header's — and a schema's, which is offered no such
 * keyword (`openapi-schemas`).
 * A part gives its examples one way and never both, so a field the part
 * says another way is none it lacks (`unless`). Nor is the value of a
 * reusable example that says its value another way its text's examples
 * do, by the version the text declares
 * (`@openheaders/core/openapi-bodies`); nor, by the same, a schema of
 * its own and how its value is written out for a parameter that is the
 * whole query string, which says its value under a content type.
 *
 * A field the format has a part say from a later version on is listed
 * in a text of that version alone, asked of the format's own rule for
 * it by the version the text declares (`@openheaders/core/openapi-*`):
 * a server's name, what a tag says of where it stands, a response's
 * summary, the two ways more an example says its value, the content
 * type the whole query string is said under and that place itself, a
 * cookie's own way of being written out, and where a scheme's
 * authorization server says its metadata. A field whose first text
 * names another part, or must stand apart from its neighbours', is
 * written by what the text holds: a tag's parent the first tag it can
 * stand under, as a requirement first names the first scheme
 * (`openapi-insert`), and none where the text lists no such tag; a
 * server's name one no server goes by yet.
 *
 * Any other part is known by where it is written: an item of `servers`
 * or of `tags`, an entry of a section of `components`, and an operation
 * under a path, a webhook or a reusable path item. A field is listed
 * only where the text takes one: under a mapping in block style
 * (`yaml-mapping`).
 */

import {
  OPENAPI_EXAMPLE_SENT_KEYWORD,
  OPENAPI_WHOLE_QUERY_PLACE,
  openApiBodyRule,
  openApiExampleTakes,
  openApiWholeQueryPlace,
} from '@openheaders/core/openapi-bodies';
import { openApiServerNamesWritten, openApiServerRule } from '@openheaders/core/openapi-servers';
import { OPENAPI_OAUTH_METADATA, openApiSignInRule } from '@openheaders/core/openapi-sign-in';
import { openApiTagRule, openApiTags, openApiTagsWritten } from '@openheaders/core/openapi-tags';
import { openApiCookieStyles, openApiWordRule } from '@openheaders/core/openapi-words';
import { numberedSpecVersion, type SpecVersion } from '@openheaders/core/spec-version';
import type { YAMLMap } from 'yaml';
import { isScalar } from 'yaml';
import { OPENAPI_EXAMPLE, OPENAPI_EXAMPLES, openApiExampleAt } from './openapi-examples';
import { OPENAPI_COMPONENT_KINDS } from './openapi-part-keys';
import { openApiHeldAt, openApiOperationHolder } from './openapi-places';
import type { OpenApiPartKind, OpenApiReading } from './openapi-reading';
import { openApiSchemaAt, openApiSchemaKeywords } from './openapi-schemas';
import { openApiTagParentsOf } from './openapi-tags';
import type { SchemaSaid } from './schema-keywords';
import { isRecord, own, refOf, text, valueAt } from './spec-doc-values';
import { type SpecPartField, type SpecSnippet, uniqueName } from './spec-insertion';
import { findPair, yamlScalar } from './yaml-insert';
import { yamlMappingAt } from './yaml-mapping';

interface Field {
  keyword: string;
  /** Its first text; by what the text holds where it names another part, null where the text holds none to name. */
  snippet: SpecSnippet | ((said: Written) => SpecSnippet | null);
  /** The values the format takes under the keyword, where it takes no other. */
  oneOf?: readonly string[];
  /**
   * Whether a part takes this field no more: one that says the same
   * thing another way, and one of a text whose version has no such field.
   */
  unless?: (said: Written) => boolean;
}

/** One value on its keyword's line; the value is what ends up selected. */
function line(keyword: string, value: string): SpecSnippet {
  return { lines: [`${keyword}: ${value}`], token: value };
}

/** A field that says one value on its keyword's line. */
function plain(keyword: string, value: string, oneOf?: readonly string[]): Field {
  return { keyword, snippet: line(keyword, value), ...(oneOf !== undefined ? { oneOf } : {}) };
}

/** A field whose value is written under its keyword, with the word of it that ends up selected. */
function under(keyword: string, token: string, body: string[]): Field {
  return { keyword, snippet: { lines: [`${keyword}:`, ...body.map((line) => `  ${line}`)], token } };
}

/** The version a text declares, by what it writes under its version's keyword. */
function declaredOf(version: string | undefined): SpecVersion | null {
  return version === undefined ? null : numberedSpecVersion(version);
}

/** One of the format's rules by the version, asked of what a text writes under its version's keyword. */
const ruleBy =
  <Rule>(ruleOf: (declared: SpecVersion | null) => Rule) =>
  (version: string | undefined): Rule =>
    ruleOf(declaredOf(version));

const bodyRuleOf = ruleBy(openApiBodyRule);
const serverRuleOf = ruleBy(openApiServerRule);
const tagRuleOf = ruleBy(openApiTagRule);
const signInRuleOf = ruleBy(openApiSignInRule);
const wordRuleOf = ruleBy(openApiWordRule);

const DOCS_URL = 'https://openheaders.com/docs';
const COOKIE_PLACE = 'cookie';
/** The places a parameter of every version's text is carried in. */
const PARAMETER_PLACES = ['path', 'query', 'header', COOKIE_PLACE] as const;
/** Those of a text whose parameters can be the whole query string, that place after the one it stands for. */
const PARAMETER_PLACES_WHOLE = ['path', 'query', OPENAPI_WHOLE_QUERY_PLACE, 'header', COOKIE_PLACE] as const;
const KEY_PLACES = ['query', 'header', 'cookie'] as const;
const SCHEME_TYPES = ['apiKey', 'http', 'mutualTLS', 'oauth2', 'openIdConnect'] as const;
/**
 * The ways a parameter's value is written out, by the place a call
 * carries it in, the format's own for the place first. A place that
 * takes one way alone has none to pick and is not named: a header. A
 * cookie's are its text's version's to say (`stylesOf`).
 */
const STYLES: Readonly<Record<string, readonly string[]>> = {
  path: ['simple', 'label', 'matrix'],
  query: ['form', 'spaceDelimited', 'pipeDelimited', 'deepObject'],
};

/** The ways the value of a parameter carried in a place is written out; undefined where the place leaves none to pick. */
function stylesOf(place: string | undefined, version: string | undefined): readonly string[] | undefined {
  if (place === COOKIE_PLACE) {
    const styles = openApiCookieStyles(wordRuleOf(version));
    return styles.length > 1 ? styles : undefined;
  }
  return place !== undefined && Object.hasOwn(STYLES, place) ? STYLES[place] : undefined;
}

const summary = (part: string) => plain('summary', `${part} summary`);
const description = (part: string) => plain('description', `${part} description`);
const REQUIRED = plain('required', 'true');
const EXTERNAL_DOCS = under('externalDocs', DOCS_URL, [`url: ${DOCS_URL}`]);
const SCHEMA = under('schema', 'string', ['type: string']);
const CONTENT = under('content', 'application/json', ['application/json:', '  schema:', '    type: object']);
/** The one example a parameter and a header give with no name, where they name none. */
const EXAMPLE: Field = { ...plain(OPENAPI_EXAMPLE, 'value'), unless: ({ says }) => says(OPENAPI_EXAMPLES) };

/** A keyword a reusable example says its value under, where its text's examples say it and it stands apart from none the example writes. */
function exampleValue(keyword: string): Field {
  return {
    ...plain(keyword, 'value'),
    unless: ({ says, version }) => !openApiExampleTakes(bodyRuleOf(version), keyword, says),
  };
}

/** A server's name, where its text's servers say one: one no server of the text goes by yet. */
const SERVER_NAME: Field = {
  keyword: 'name',
  snippet: ({ document }) => {
    const taken = new Set(openApiServerNamesWritten(own(document(), 'servers')).map((server) => server.name));
    return line('name', uniqueName('new-server', taken, '-'));
  },
  unless: ({ version }) => !serverRuleOf(version).names,
};

const tagsFlat = ({ version }: Written) => !tagRuleOf(version).nests;
const TAG_SUMMARY: Field = { ...summary('Tag'), unless: tagsFlat };
const TAG_KIND: Field = { ...plain('kind', 'nav'), unless: tagsFlat };
/** The tag a tag stands under, where its text's tags say one: the first the tag can stand under, none where there is none. */
const TAG_PARENT: Field = {
  keyword: 'parent',
  snippet: ({ at, document, version }) => {
    const tags = openApiTags(tagRuleOf(version), openApiTagsWritten(own(document(), 'tags')));
    const [first] = openApiTagParentsOf(tags, Number(at[at.length - 1])) ?? [];
    return first === undefined ? null : line('parent', yamlScalar(first));
  },
  unless: tagsFlat,
};

const RESPONSE_SUMMARY: Field = {
  ...summary('Response'),
  unless: ({ version }) => !wordRuleOf(version).responseSummary,
};

/** Where a scheme of OAuth 2.0 says its authorization server's metadata is read, where its text's schemes say it. */
const OAUTH_METADATA: Field = {
  ...plain(OPENAPI_OAUTH_METADATA, 'https://openheaders.com/.well-known/oauth-authorization-server'),
  unless: ({ version }) => !signInRuleOf(version).serverMetadata,
};

/** Whether a parameter is the whole query string, which says its value under a content type and no other way. */
const wholeQuery = ({ place, version }: Written) => openApiWholeQueryPlace(bodyRuleOf(version), place);
/** The schema a parameter is of, where it is one name and its value. */
const PARAMETER_SCHEMA: Field = { ...SCHEMA, unless: wholeQuery };
const EXPLODE: Field = { ...plain('explode', 'true'), unless: wholeQuery };
/** The content type the whole query string says its value under: a form's, of fields. */
const QUERY_CONTENT: Field = {
  ...under('content', 'application/x-www-form-urlencoded', [
    'application/x-www-form-urlencoded:',
    '  schema:',
    '    type: object',
  ]),
  unless: (said) => !wholeQuery(said),
};

/**
 * How a parameter's value is written out: its style, where the place it
 * is carried in takes more than one, and whether the values of a list
 * or an object are each written apart.
 */
function writtenOut({ place, version }: Asked): readonly Field[] {
  const styles = stylesOf(place, version);
  return styles === undefined ? [EXPLODE] : [plain('style', styles[0], styles), EXPLODE];
}

/** What a reusable parameter can say, in the order its object lists them. */
function parameterFields(asked: Asked): readonly Field[] {
  const places = bodyRuleOf(asked.version).wholeQuery ? PARAMETER_PLACES_WHOLE : PARAMETER_PLACES;
  return [
    plain('name', 'newParameter'),
    plain('in', 'query', places),
    description('Parameter'),
    REQUIRED,
    ...writtenOut(asked),
    PARAMETER_SCHEMA,
    QUERY_CONTENT,
    EXAMPLE,
  ];
}

/**
 * What a part of each kind can say, in the order its object lists them;
 * a kind not named here says none yet. A parameter's go by its place
 * (`parameterFields`).
 */
const FIELDS: Partial<Record<OpenApiPartKind, readonly Field[]>> = {
  servers: [
    plain('url', 'https://api.openheaders.com'),
    description('Server'),
    SERVER_NAME,
    under('variables', 'newVariable', ['newVariable:', '  default: value']),
  ],
  tags: [plain('name', 'new-tag'), TAG_SUMMARY, description('Tag'), EXTERNAL_DOCS, TAG_PARENT, TAG_KIND],
  operations: [
    summary('Operation'),
    description('Operation'),
    plain('operationId', 'newOperation'),
    under('requestBody', 'application/json', ['content:', '  application/json:', '    schema:', '      type: object']),
    under('responses', 'OK', [`'200':`, '  description: OK']),
    EXTERNAL_DOCS,
  ],
  pathItems: [summary('Path'), description('Path')],
  securitySchemes: [plain('type', 'http', SCHEME_TYPES), description('Security scheme')],
  headers: [description('Header'), REQUIRED, SCHEMA, EXAMPLE],
  responses: [RESPONSE_SUMMARY, description('Response'), CONTENT],
  requestBodies: [description('Request body'), CONTENT, REQUIRED],
  examples: [
    summary('Example'),
    description('Example'),
    exampleValue('dataValue'),
    exampleValue(OPENAPI_EXAMPLE_SENT_KEYWORD),
    exampleValue('value'),
  ],
  links: [plain('operationId', 'newOperation'), description('Link')],
};

/** What an example given by name says over its value, where it is read. */
const NAMED_EXAMPLE: readonly Field[] = [summary('Example')];

type Entry = 'parameter' | 'header';

/** What a parameter and a header written in place, with no row of their own, take from a page. */
function entryFields(entry: Entry, asked: Asked): readonly Field[] {
  return entry === 'parameter'
    ? [description('Parameter'), ...writtenOut(asked), QUERY_CONTENT, EXAMPLE]
    : [description('Header'), EXAMPLE];
}

/** Which of the two a place is, wherever the document writes one; null for any other place. */
function entryAt(path: readonly string[]): Entry | null {
  const held = openApiHeldAt(path);
  return held === 'parameter' || held === 'header' ? held : null;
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
    OAUTH_METADATA,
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
  const holder = openApiOperationHolder(path);
  return holder !== null && isPathItem(holder) ? 'operations' : null;
}

/** What the value written at a place says that its fields go by, and the version its text says it is of. */
interface Written extends SchemaSaid {
  version: string | undefined;
  /** Where a call carries it, as a parameter says. */
  place: string | undefined;
  /** Where it is written. */
  at: readonly string[];
  /** The document it is written in, as its values read: asked for by a field whose first text names another part. */
  document: () => unknown;
}

/** What the fields a part is listed with go by: its type, its place and its text's version. */
type Asked = Pick<Written, 'type' | 'place' | 'version'>;

function fieldsOf(kind: OpenApiPartKind, asked: Asked): readonly Field[] {
  if (kind === 'parameters') return parameterFields(asked);
  const fields = FIELDS[kind] ?? [];
  const { type } = asked;
  if (kind !== 'securitySchemes' || type === undefined || !Object.hasOwn(SCHEME_FIELDS, type)) return fields;
  return [...fields, ...SCHEME_FIELDS[type]];
}

/**
 * What a part that is no schema is listed with: one of a kind what its
 * kind does, a parameter and a header written in place their own.
 */
function partFieldsAt(path: readonly string[], asked: Asked): readonly Field[] {
  const kind = kindAt(path);
  if (kind !== null) return fieldsOf(kind, asked);
  const entry = entryAt(path);
  return entry !== null ? entryFields(entry, asked) : [];
}

/**
 * What the value written at a place is listed with: a schema what its
 * type takes, wherever it is written; a part of any other kind what its
 * kind does; a parameter and a header written in place their own.
 */
function listedAt(path: readonly string[], said: Written): readonly Field[] {
  if (openApiSchemaAt(path)) return openApiSchemaKeywords(said.version, said);
  if (openApiExampleAt(path) === 'named') return NAMED_EXAMPLE;
  return partFieldsAt(path, said);
}

/** The text a field is first written with by what its part says; null where the text holds nothing for it to name. */
function firstText({ snippet }: Field, said: Written): SpecSnippet | null {
  return typeof snippet === 'function' ? snippet(said) : snippet;
}

/**
 * What the value written at a place can say: what it is listed with,
 * less what it takes no more (`unless`) and what has no first text in
 * this document.
 */
function fieldsAt(path: readonly string[], said: Written): readonly Field[] {
  return listedAt(path, said).filter(
    (field) => (field.unless === undefined || !field.unless(said)) && firstText(field, said) !== null,
  );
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
  const said: Written = {
    type: text(own(written, 'type')),
    says,
    version: text(reading.root.openapi),
    place: text(own(written, 'in')),
    at,
    document: () => reading.root,
  };
  return fieldsAt(at, said)
    .filter((field) => !says(field.keyword))
    .map((field) => ({ path: at, keyword: field.keyword }));
}

/**
 * The values the format takes at a place, where the place is a field of
 * a part, or of a parameter written in place, that takes one of a set
 * and no other; null for any other place.
 */
export function openApiFieldValues(reading: OpenApiReading, at: readonly string[]): readonly string[] | null {
  const path = at.slice(0, -1);
  const written = valueAt(reading.root, path);
  if (!isRecord(written)) return null;
  const asked: Asked = {
    type: text(own(written, 'type')),
    place: text(own(written, 'in')),
    version: text(reading.root.openapi),
  };
  return partFieldsAt(path, asked).find((known) => known.keyword === at[at.length - 1])?.oneOf ?? null;
}

/** The word a part says under a keyword, as the text's syntax reads it: its type, the place a call carries it in. */
function wordWritten(part: YAMLMap, keyword: string): string | undefined {
  const word = findPair(part, keyword)?.value;
  return isScalar(word) && typeof word.value === 'string' ? word.value : undefined;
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
    type: wordWritten(written, 'type'),
    says: (known) => findPair(written, known) !== null,
    version: versionWritten(root),
    place: wordWritten(written, 'in'),
    at: path,
    document: () => root.toJSON(),
  };
  const field = fieldsAt(path, said).find((known) => known.keyword === keyword);
  return field === undefined ? null : firstText(field, said);
}
