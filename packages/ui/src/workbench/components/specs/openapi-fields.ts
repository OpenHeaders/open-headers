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
 * A text older than 3 has its parts say some of this another way, each
 * asked of the same rules by the version it declares. An operation
 * says no body of its own and a response no content: a response says
 * its schema of itself. A parameter is carried in no cookie, and in one
 * of the two places of a body; one that is the whole body says a
 * schema, and any other, a header too, says its type of itself — what
 * a schema of its type takes, its type one of those the format has it
 * say — and neither how its value is written out nor an example; the
 * items of one that is a list say theirs the same way, however deep. A
 * security scheme is one of three types, carries a key in no cookie,
 * and names its one flow of itself, with what that flow asks beside it.
 * Its schemas are of a dialect with no one value and no list of
 * examples.
 *
 * Any other part is known by where it is written: an item of `tags`,
 * and of `servers` in a text that lists them, an entry of a section the
 * text keeps a kind of reusable part under, by the version it declares
 * (`@openheaders/core/openapi-parts`), and an operation under a path, a
 * webhook or a reusable path item. A field is listed only where the
 * text takes one: under a mapping in block style (`yaml-mapping`).
 */

import {
  OPENAPI_BODY_PLACE,
  OPENAPI_EXAMPLE_SENT_KEYWORD,
  openApiBodyRule,
  openApiExampleTakes,
  openApiOwnTypes,
  openApiParameterPlaces,
  openApiWholeQueryPlace,
} from '@openheaders/core/openapi-bodies';
import { openApiPartRule, openApiPartsPlace } from '@openheaders/core/openapi-parts';
import { openApiServerNamesWritten, openApiServerRule } from '@openheaders/core/openapi-servers';
import {
  OPENAPI_OAUTH_METADATA,
  OPENAPI_OWN_FLOW,
  openApiKeyPlaces,
  openApiOwnFlowKeywords,
  openApiOwnFlows,
  openApiSchemeTypes,
  openApiSignInRule,
} from '@openheaders/core/openapi-sign-in';
import { openApiTagRule, openApiTags, openApiTagsWritten } from '@openheaders/core/openapi-tags';
import { openApiCookieStyles, openApiWordRule } from '@openheaders/core/openapi-words';
import type { SpecVersion } from '@openheaders/core/spec-version';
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

const DOCS_URL = 'https://openheaders.com/docs';
const COOKIE_PLACE = 'cookie';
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
function stylesOf(place: string | undefined, declared: SpecVersion | null): readonly string[] | undefined {
  if (place === COOKIE_PLACE) {
    const styles = openApiCookieStyles(openApiWordRule(declared));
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
    unless: ({ says, declared }) => !openApiExampleTakes(openApiBodyRule(declared), keyword, says),
  };
}

/** A server's name, where its text's servers say one: one no server of the text goes by yet. */
const SERVER_NAME: Field = {
  keyword: 'name',
  snippet: ({ document }) => {
    const taken = new Set(openApiServerNamesWritten(own(document(), 'servers')).map((server) => server.name));
    return line('name', uniqueName('new-server', taken, '-'));
  },
  unless: ({ declared }) => !openApiServerRule(declared).names,
};

const tagsFlat = ({ declared }: Written) => !openApiTagRule(declared).nests;
const TAG_SUMMARY: Field = { ...summary('Tag'), unless: tagsFlat };
const TAG_KIND: Field = { ...plain('kind', 'nav'), unless: tagsFlat };
/** The tag a tag stands under, where its text's tags say one: the first the tag can stand under, none where there is none. */
const TAG_PARENT: Field = {
  keyword: 'parent',
  snippet: ({ at, document, declared }) => {
    const tags = openApiTags(openApiTagRule(declared), openApiTagsWritten(own(document(), 'tags')));
    const [first] = openApiTagParentsOf(tags, Number(at[at.length - 1])) ?? [];
    return first === undefined ? null : line('parent', yamlScalar(first));
  },
  unless: tagsFlat,
};

const RESPONSE_SUMMARY: Field = {
  ...summary('Response'),
  unless: ({ declared }) => !openApiWordRule(declared).responseSummary,
};

/** Whether a part is of a text whose operations say their body among their parameters, and whose responses say theirs of themselves. */
const byParameters = ({ declared }: Asked) => openApiBodyRule(declared).byParameters;
/** The body an operation says of its own, where its text's operations say one. */
const REQUEST_BODY: Field = {
  ...under('requestBody', 'application/json', ['content:', '  application/json:', '    schema:', '      type: object']),
  unless: byParameters,
};
/** What a response carries by content type, where its text's responses say it so. */
const RESPONSE_CONTENT: Field = { ...CONTENT, unless: byParameters };
/** The schema a response says of itself, where its text's responses say theirs so. */
const RESPONSE_SCHEMA: Field = {
  ...under('schema', 'object', ['type: object']),
  unless: (said) => !byParameters(said),
};
/** The schema a parameter that is the whole body of a call says. */
const BODY_SCHEMA = under('schema', 'object', ['type: object']);

/** Where a scheme of OAuth 2.0 says its authorization server's metadata is read, where its text's schemes say it. */
const OAUTH_METADATA: Field = {
  ...plain(OPENAPI_OAUTH_METADATA, 'https://openheaders.com/.well-known/oauth-authorization-server'),
  unless: ({ declared }) => !openApiSignInRule(declared).serverMetadata,
};

/** Whether a parameter is the whole query string, which says its value under a content type and no other way. */
const wholeQuery = ({ place, declared }: Written) => openApiWholeQueryPlace(openApiBodyRule(declared), place);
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
function writtenOut({ place, declared }: Asked): readonly Field[] {
  const styles = stylesOf(place, declared);
  return styles === undefined ? [EXPLODE] : [plain('style', styles[0], styles), EXPLODE];
}

/**
 * What a parameter or a header that says its type of itself takes
 * beside its description: what a schema of its type does, in its text's
 * dialect, its type one of those the format has one carried in its
 * place say.
 */
function ownTypeFields(asked: Asked, place: string | undefined): readonly Field[] {
  const types = openApiOwnTypes(place);
  return openApiSchemaKeywords(asked.declared, asked)
    .filter(({ keyword }) => keyword !== 'description')
    .map((field): Field => (field.keyword === 'type' ? { ...field, oneOf: types } : field));
}

/**
 * What a parameter says its value by in a text whose parameters say
 * their type of themselves: a schema where it is the whole body of a
 * call, its own type otherwise.
 */
function ownValueFields(asked: Asked): readonly Field[] {
  return asked.place === OPENAPI_BODY_PLACE ? [BODY_SCHEMA] : ownTypeFields(asked, asked.place);
}

/** What a reusable parameter can say, in the order its object lists them. */
function parameterFields(asked: Asked): readonly Field[] {
  const rule = openApiBodyRule(asked.declared);
  return [
    plain('name', 'newParameter'),
    plain('in', 'query', openApiParameterPlaces(rule)),
    description('Parameter'),
    REQUIRED,
    ...(rule.byParameters ? ownValueFields(asked) : [...writtenOut(asked), PARAMETER_SCHEMA, QUERY_CONTENT, EXAMPLE]),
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
    REQUEST_BODY,
    under('responses', 'OK', [`'200':`, '  description: OK']),
    EXTERNAL_DOCS,
  ],
  pathItems: [summary('Path'), description('Path')],
  headers: [description('Header'), REQUIRED, SCHEMA, EXAMPLE],
  responses: [RESPONSE_SUMMARY, description('Response'), RESPONSE_CONTENT, RESPONSE_SCHEMA],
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
  if (byParameters(asked)) {
    return entry === 'parameter'
      ? [description('Parameter'), ...ownValueFields(asked)]
      : [description('Header'), ...ownTypeFields(asked, undefined)];
  }
  return entry === 'parameter'
    ? [description('Parameter'), ...writtenOut(asked), QUERY_CONTENT, EXAMPLE]
    : [description('Header'), EXAMPLE];
}

/** Which of the two a place is, wherever the document writes one; null for any other place. */
function entryAt(path: readonly string[]): Entry | null {
  const held = openApiHeldAt(path);
  return held === 'parameter' || held === 'header' ? held : null;
}

/** The type a security scheme is first written with: HTTP sign-in, where its text's schemes are of it. */
const SCHEME_TYPE = 'http';
/** The flow a scheme that names its one flow of itself is first written with. */
const OWN_FLOW = 'application';

/** What a scheme says of the flow it names of itself, each by its keyword. */
const OWN_FLOW_FIELDS: Readonly<Record<string, Field>> = {
  authorizationUrl: plain('authorizationUrl', 'https://openheaders.com/oauth/authorize'),
  tokenUrl: plain('tokenUrl', 'https://openheaders.com/oauth/token'),
  scopes: under('scopes', 'read', ['read: Read access']),
};

/**
 * What a security scheme can say beside its type and description, by
 * the type it says it is, in a text whose schemes say each flow under
 * the flow's name. A key's are every text's (`schemeFields`).
 */
const SCHEME_FIELDS: Readonly<Record<string, readonly Field[]>> = {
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

/**
 * The kind of the part written at a place of a text of a version; null
 * for a place that is no part's. A text that lists no servers has none
 * at an item of such a list, and a reusable part stands where the text
 * keeps its kind.
 */
function kindAt(path: readonly string[], declared: SpecVersion | null): OpenApiPartKind | null {
  if (path.length === 2 && path[0] === 'tags') return 'tags';
  if (path.length === 2 && path[0] === 'servers') return openApiServerRule(declared).inParts ? null : 'servers';
  const kept = openApiPartsPlace(openApiPartRule(declared), path);
  if (kept !== null && path.length === kept.names + 1) {
    return OPENAPI_COMPONENT_KINDS.find((kind) => kind === kept.kind) ?? null;
  }
  const holder = openApiOperationHolder(path);
  return holder !== null && isPathItem(holder) ? 'operations' : null;
}

/** What the value written at a place says that its fields go by, and the version its text declares. */
interface Written extends SchemaSaid {
  /** The version its text declares; null for a text that declares none. */
  declared: SpecVersion | null;
  /** Where a call carries it, as a parameter says. */
  place: string | undefined;
  /** The flow it names of itself, as a security scheme of a text whose schemes say theirs so. */
  flow: string | undefined;
  /** Where it is written. */
  at: readonly string[];
  /** The document it is written in, as its values read: asked for by a field whose first text names another part. */
  document: () => unknown;
}

/** What the fields a part is listed with go by: its type and what it writes, its place, its flow and its text's version. */
type Asked = Pick<Written, 'type' | 'says' | 'place' | 'flow' | 'declared'>;

/**
 * What a security scheme can say: its type, one of those its text's
 * schemes are of, its description, and what its type asks — a key its
 * name and where a call carries it; a scheme of OAuth 2.0 its flows,
 * or, in a text whose schemes name their one flow of themselves, that
 * flow's name and what the flow asks beside it.
 */
function schemeFields({ type, flow, declared }: Asked): readonly Field[] {
  const rule = openApiSignInRule(declared);
  const types = openApiSchemeTypes(rule);
  const own = [
    plain('type', types.includes(SCHEME_TYPE) ? SCHEME_TYPE : types[0], types),
    description('Security scheme'),
  ];
  if (type === 'apiKey') return [...own, plain('name', 'X-API-Key'), plain('in', 'header', openApiKeyPlaces(rule))];
  if (!rule.oneFlow)
    return type !== undefined && Object.hasOwn(SCHEME_FIELDS, type) ? [...own, ...SCHEME_FIELDS[type]] : own;
  if (type !== 'oauth2') return own;
  const asks = openApiOwnFlowKeywords(flow).flatMap((keyword) =>
    Object.hasOwn(OWN_FLOW_FIELDS, keyword) ? [OWN_FLOW_FIELDS[keyword]] : [],
  );
  return [...own, plain(OPENAPI_OWN_FLOW, OWN_FLOW, openApiOwnFlows(rule)), ...asks];
}

function fieldsOf(kind: OpenApiPartKind, asked: Asked): readonly Field[] {
  if (kind === 'parameters') return parameterFields(asked);
  if (kind === 'securitySchemes') return schemeFields(asked);
  return FIELDS[kind] ?? [];
}

/**
 * Whether a place is the items of a parameter or a header that says
 * its type of itself, however deep: what each item is, it says the
 * same way.
 */
function ownItemsAt(path: readonly string[], asked: Asked): boolean {
  if (!byParameters(asked)) return false;
  let end = path.length;
  while (end > 0 && path[end - 1] === 'items') end--;
  return end < path.length && entryAt(path.slice(0, end)) !== null;
}

/**
 * What a part that is no schema is listed with: one of a kind what its
 * kind does, a parameter and a header written in place their own, and
 * the items of one that says its type of itself what that type takes.
 */
function partFieldsAt(path: readonly string[], asked: Asked): readonly Field[] {
  const kind = kindAt(path, asked.declared);
  if (kind !== null) return fieldsOf(kind, asked);
  const entry = entryAt(path);
  if (entry !== null) return entryFields(entry, asked);
  return ownItemsAt(path, asked) ? ownTypeFields(asked, undefined) : [];
}

/**
 * What the value written at a place is listed with: a schema what its
 * type takes, wherever it is written; a part of any other kind what its
 * kind does; a parameter and a header written in place their own.
 */
function listedAt(path: readonly string[], said: Written): readonly Field[] {
  if (ownItemsAt(path, said)) return partFieldsAt(path, said);
  if (openApiSchemaAt(path)) return openApiSchemaKeywords(said.declared, said);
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
    declared: reading.declared,
    place: text(own(written, 'in')),
    flow: text(own(written, OPENAPI_OWN_FLOW)),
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
    says: (keyword) => Object.hasOwn(written, keyword),
    place: text(own(written, 'in')),
    flow: text(own(written, OPENAPI_OWN_FLOW)),
    declared: reading.declared,
  };
  return partFieldsAt(path, asked).find((known) => known.keyword === at[at.length - 1])?.oneOf ?? null;
}

/** The word a part says under a keyword, as the text's syntax reads it: its type, the place a call carries it in. */
function wordWritten(part: YAMLMap, keyword: string): string | undefined {
  const word = findPair(part, keyword)?.value;
  return isScalar(word) && typeof word.value === 'string' ? word.value : undefined;
}

/**
 * The text a field is first written with, into the document whose root
 * mapping is `root` and whose text declares `declared`; null for a
 * place that holds neither a part nor a schema, one written as a
 * reference, a keyword it does not say, and one it says already.
 */
export function openApiFieldSnippet(
  root: YAMLMap,
  { path, keyword }: SpecPartField,
  declared: SpecVersion | null,
): SpecSnippet | null {
  const written = yamlMappingAt(root, path);
  if (written === null || findPair(written, '$ref') !== null || findPair(written, keyword) !== null) return null;
  const said: Written = {
    type: wordWritten(written, 'type'),
    says: (known) => findPair(written, known) !== null,
    declared,
    place: wordWritten(written, 'in'),
    flow: wordWritten(written, OPENAPI_OWN_FLOW),
    at: path,
    document: () => root.toJSON(),
  };
  const field = fieldsAt(path, said).find((known) => known.keyword === keyword);
  return field === undefined ? null : firstText(field, said);
}
