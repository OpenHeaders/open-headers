/**
 * AsyncAPI's fields — what each kind of part an AsyncAPI document holds
 * can say of itself, by the keyword a text of its version writes it
 * under (`asyncapi-rule`), and the text a field is first written with.
 * Which part of a text takes a field is `asyncapi-insert`'s; where the
 * text lands is `yaml-insert`'s.
 *
 * A text whose channels write their operations themselves says its
 * parts by other keywords: a server one URL, a channel the operations
 * it writes — each under the word for its direction, and one of the
 * channel's own fields while it has room for it — an operation the id
 * it goes by and its own message, a parameter its schema. A keyword a
 * later version of that form brought is listed from that version on.
 *
 * A field's first text is the least it must say for the reader and the
 * built-in rules to find nothing wrong in it, worded as the scaffolded
 * parts word theirs (`asyncapi-snippets`) and taking after the document
 * as they do.
 *
 * A field the format takes one of a set under says the set: an
 * operation's direction, a security scheme's type, and where a key a
 * scheme asks for is carried. A set the format leaves open — a server's
 * protocol, a content type — is none here: any text is one of it, and
 * its known members are `asyncapi-open-sets`'. A set a version of the
 * format grew is the set of the text's own version: a security scheme's
 * types (`@openheaders/core/asyncapi`).
 *
 * A field that names one other part of the text — the channel an
 * operation or a reply is on — is first written naming the document's
 * last channel, as a new operation's is; which other it can name is
 * `asyncapi-relations`'. A field that lists other parts — the servers a
 * channel is on, the messages and traits an operation lists, a reply's
 * messages, the security schemes a part of a text that names them by
 * name asks for — is not listed: which parts it names is a pick, and a
 * text written for it would pick for the person. An example is of its
 * message's payload; a binding's fields are its protocol's.
 *
 * A tag the document lists as its own is an item of a list, wherever a
 * text of its version keeps the list: it says what a reusable tag says,
 * and its name is a word of its own, since it is written under none.
 *
 * A server's variable and a channel's parameter, each an entry its
 * holder writes under a name (`asyncapi-entries`), say what a reusable
 * part of their kind says. So does a message a channel writes in place
 * — one it lists under a name, or the one an operation it writes is of
 * — which goes by its key where it has one; one an operation writes has
 * none, and the name it says of itself is first written as a new
 * message's.
 *
 * A schema says what its type takes (`schema-keywords`), and
 * is asked wherever one in the format's own dialect is written
 * (`asyncapi-schemas`): a reusable schema, the one a parameter says
 * under a key of its own, and any schema written inside one or inside a
 * message — a property, an array's items. One written under a schema
 * format of another language says its own keywords, and what stands
 * beside a schema format is no schema's. A parameter that says a schema
 * is listed with what that schema can say too, after its own: its line
 * reads the two as one, with the one description the parameter says.
 *
 * A field is listed only where the text takes one: under a mapping in
 * block style (`yaml-mapping`). What is written in flow style, and a
 * text in JSON, would have to be written anew.
 *
 * A field that is one plain value on its keyword's line, of no set,
 * says so (`asyncApiFieldSaysValue`): a page may have its value typed
 * before the field is written.
 */

import {
  ASYNCAPI_NEWEST_RULE,
  ASYNCAPI_OPERATION_ID,
  ASYNCAPI_OPERATION_MESSAGE,
  type AsyncApiChannelOperationKey,
  type AsyncApiOperationAction,
  type AsyncApiRule,
  asyncApiChannelOperation,
  asyncApiInMessage,
  asyncApiOwnTagsAt,
  asyncApiRule,
  asyncApiSecuritySchemeTypes,
} from '@openheaders/core/asyncapi';
import { numberedSpecVersion, type SpecVersion, specVersionAtLeast } from '@openheaders/core/spec-version';
import type { YAMLMap } from 'yaml';
import { isMap, isScalar } from 'yaml';
import { asyncApiEntryKindAt } from './asyncapi-entries';
import { ASYNCAPI_COMPONENT_KINDS, type AsyncApiComponentKind } from './asyncapi-part-keys';
import type { AsyncApiReading } from './asyncapi-reading';
import { type AsyncApiWritten, asyncApiSchemaAt, asyncApiWrittenRead } from './asyncapi-schemas';
import {
  asyncApiChannelOperationSnippet,
  lastChannelRef,
  newBindingKey,
  newChannelAddress,
  newOperationId,
  newServerProtocol,
  scalarString,
} from './asyncapi-snippets';
import { type SchemaKeyword, type SchemaSaid, schemaKeywords } from './schema-keywords';
import { isRecord, own, refOf, text, valueAt } from './spec-doc-values';
import type { SpecPartField, SpecSnippet } from './spec-insertion';
import { findPair, mapAt, yamlScalar } from './yaml-insert';
import { yamlMappingAt } from './yaml-mapping';

/** Where a field is written: the document, how it writes its parts, and the name its part goes by. */
interface Place {
  root: YAMLMap;
  rule: AsyncApiRule;
  name: string;
}

interface Field {
  keyword: string;
  text: (place: Place) => SpecSnippet;
  /** The values the format takes under the keyword, where it takes no other: a set, or the set of a text's version. */
  oneOf?: readonly string[] | ((declared: SpecVersion | null) => readonly string[]);
  /** The version that brought the keyword, where a text's form is older than it: its two numbers. */
  since?: readonly [number, number];
  /** The field is one plain value on its keyword's line, of no set: any text typed is one it takes. */
  value?: true;
}

type Said = string | ((place: Place) => string);

const say = (said: Said, place: Place): string => (typeof said === 'string' ? said : said(place));

/** A field that says one value on its keyword's line; the value is what ends up selected. */
function plain(keyword: string, value: Said, oneOf?: Field['oneOf']): Field {
  return {
    keyword,
    text: (place) => {
      const token = say(value, place);
      return { lines: [`${keyword}: ${token}`], token };
    },
    ...(oneOf !== undefined ? { oneOf } : { value: true }),
  };
}

/** A field whose value is written under its keyword, with the word of it that ends up selected. */
function under(keyword: string, token: Said, body: (token: string) => string[]): Field {
  return {
    keyword,
    text: (place) => {
      const word = say(token, place);
      return { lines: [`${keyword}:`, ...body(word).map((line) => `  ${line}`)], token: word };
    },
  };
}

/** A field a version of the text's form brought: listed in a text of that version and of a later one. */
const since = (major: number, minor: number, field: Field): Field => ({ ...field, since: [major, minor] });

const DOCS_URL = 'https://openheaders.com/docs';

const OPERATION_ACTIONS: readonly AsyncApiOperationAction[] = ['send', 'receive'];
const SCHEME_TYPES = asyncApiSecuritySchemeTypes;

const title = (part: string) => plain('title', `${part} title`);
const summary = (part: string) => plain('summary', `${part} summary`);
const description = (part: string) => plain('description', `${part} description`);
/** The name a part says of itself: the one it goes by. */
const NAME = plain('name', ({ name }) => yamlScalar(name));
const TAGS = under('tags', 'newTag', (tag) => [`- name: ${tag}`]);
const EXTERNAL_DOCS = under('externalDocs', DOCS_URL, (url) => [`url: ${url}`]);
const SECURITY = under('security', 'userPassword', (type) => [`- type: ${type}`]);
const TAG_DESCRIPTION = description('Tag');
/** What a tag the document lists as its own can say: an item of a list, which no key names. */
const OWN_TAG_FIELDS: readonly Field[] = [plain('name', 'newTag'), TAG_DESCRIPTION, EXTERNAL_DOCS];
const BINDINGS = under(
  'bindings',
  ({ root }) => newBindingKey(root),
  (key) => [`${key}: {}`],
);
const HEADERS = under('headers', 'object', (type) => [`type: ${type}`]);
const PAYLOAD = under('payload', 'object', (type) => [`type: ${type}`]);
const CORRELATION_ID = under('correlationId', '$message.header#/correlationId', (at) => [`location: ${at}`]);
const CONTENT_TYPE = plain('contentType', 'application/json');
const ENUM = under('enum', 'value', (value) => [`- ${value}`]);
const DEFAULT = plain('default', 'value');
const EXAMPLES = under('examples', 'value', (value) => [`- ${value}`]);
const SCOPES = under('scopes', 'read', (scope) => [`- ${scope}`]);
/** The channel a part is on: a reference to the document's last. */
const CHANNEL = under(
  'channel',
  ({ root }) => lastChannelRef(root),
  (ref) => [`$ref: ${ref}`],
);

/** What an operation and a trait of one both say. */
const operationFields = (part: string): Field[] => [
  title(part),
  summary(part),
  description(part),
  SECURITY,
  TAGS,
  EXTERNAL_DOCS,
  BINDINGS,
];

/** What a message and a trait of one both say; a payload is the message's alone. */
const messageFields = (part: string, payload: Field[]): Field[] => [
  HEADERS,
  ...payload,
  CORRELATION_ID,
  CONTENT_TYPE,
  NAME,
  title(part),
  summary(part),
  description(part),
  TAGS,
  EXTERNAL_DOCS,
  BINDINGS,
];

/** What a part of each kind can say, in the order its object lists them. */
const FIELDS: Readonly<Record<AsyncApiComponentKind, readonly Field[]>> = {
  servers: [
    plain('host', 'api.openheaders.com'),
    plain('protocol', ({ root }) => newServerProtocol(root)),
    plain('protocolVersion', "'1.0'"),
    plain('pathname', '/v1'),
    description('Server'),
    title('Server'),
    summary('Server'),
    under('variables', 'newVariable', (name) => [`${name}:`, '  default: value']),
    SECURITY,
    TAGS,
    EXTERNAL_DOCS,
    BINDINGS,
  ],
  channels: [
    plain('address', ({ root, rule }) => newChannelAddress(root, rule)),
    under('messages', 'newMessage', (name) => [`${name}:`, '  payload:', '    type: object']),
    title('Channel'),
    summary('Channel'),
    description('Channel'),
    under('parameters', 'newParameter', (name) => [`${name}:`, '  description: Parameter description']),
    TAGS,
    EXTERNAL_DOCS,
    BINDINGS,
  ],
  operations: [
    plain('action', 'send', OPERATION_ACTIONS),
    CHANNEL,
    ...operationFields('Operation'),
    under('reply', '$message.header#/replyTo', (at) => ['address:', `  location: ${at}`]),
  ],
  messages: messageFields('Message', [PAYLOAD]),
  // A schema's are its type's, wherever it is written: `fieldsAt` asks them of the dialect.
  schemas: [],
  securitySchemes: [plain('type', 'userPassword', SCHEME_TYPES), description('Security scheme')],
  serverVariables: [ENUM, DEFAULT, description('Server variable'), EXAMPLES],
  replies: [under('address', '$message.header#/replyTo', (at) => [`location: ${at}`]), CHANNEL],
  replyAddresses: [description('Reply address'), plain('location', '$message.header#/replyTo')],
  parameters: [ENUM, DEFAULT, description('Parameter'), EXAMPLES, plain('location', '$message.payload#/id')],
  correlationIds: [description('Correlation ID'), plain('location', '$message.header#/correlationId')],
  operationTraits: operationFields('Operation trait'),
  messageTraits: messageFields('Message trait', []),
  tags: [NAME, TAG_DESCRIPTION, EXTERNAL_DOCS],
  externalDocs: [description('External docs'), plain('url', DOCS_URL)],
  serverBindings: [],
  channelBindings: [],
  operationBindings: [],
  messageBindings: [],
};

/** An operation a channel writes itself: the channel's own field, under the word for its direction. */
const channelOperation = (key: AsyncApiChannelOperationKey): Field => ({
  keyword: key,
  text: ({ root, rule }) => asyncApiChannelOperationSnippet(root, rule, key),
});

/** What an operation a channel writes and a trait of one both say. */
const writtenOperationFields = (part: string): Field[] => [
  plain(ASYNCAPI_OPERATION_ID, ({ root, rule }) => newOperationId(root, rule)),
  summary(part),
  description(part),
  TAGS,
  EXTERNAL_DOCS,
  BINDINGS,
];

/** What a message of such a text and a trait of one both say; a payload is the message's alone. */
const writtenMessageFields = (part: string, payload: Field[]): Field[] => [
  since(
    2,
    4,
    plain('messageId', ({ name }) => yamlScalar(name)),
  ),
  ...messageFields(part, payload),
];

const NONE: readonly Field[] = [];

/**
 * What a part of each kind can say in a text whose channels write their
 * operations themselves, in the order its object lists them; none for a
 * kind such a text keeps no part of.
 */
const WRITTEN_IN_CHANNELS: Readonly<Record<AsyncApiComponentKind, readonly Field[]>> = {
  servers: [
    plain('url', 'api.openheaders.com'),
    plain('protocol', ({ root }) => newServerProtocol(root)),
    plain('protocolVersion', "'1.0'"),
    description('Server'),
    under('variables', 'newVariable', (name) => [`${name}:`, '  default: value']),
    since(2, 5, TAGS),
    BINDINGS,
  ],
  channels: [
    description('Channel'),
    channelOperation('subscribe'),
    channelOperation('publish'),
    under('parameters', 'newParameter', (name) => [`${name}:`, '  description: Parameter description']),
    BINDINGS,
  ],
  operations: [
    ...writtenOperationFields('Operation'),
    under(ASYNCAPI_OPERATION_MESSAGE, 'object', (type) => ['payload:', `  type: ${type}`]),
  ],
  messages: writtenMessageFields('Message', [PAYLOAD]),
  schemas: NONE,
  securitySchemes: [plain('type', 'userPassword', SCHEME_TYPES), description('Security scheme')],
  serverVariables: [ENUM, DEFAULT, description('Server variable'), EXAMPLES],
  replies: NONE,
  replyAddresses: NONE,
  parameters: [
    description('Parameter'),
    under('schema', 'string', (type) => [`type: ${type}`]),
    plain('location', '$message.payload#/id'),
  ],
  correlationIds: [description('Correlation ID'), plain('location', '$message.header#/correlationId')],
  operationTraits: writtenOperationFields('Operation trait'),
  messageTraits: writtenMessageFields('Message trait', []),
  tags: NONE,
  externalDocs: NONE,
  serverBindings: NONE,
  channelBindings: NONE,
  operationBindings: NONE,
  messageBindings: NONE,
};

/** What a security scheme can say beside its type and description, by the type it says it is. */
const SCHEME_FIELDS: Readonly<Record<string, readonly Field[]>> = {
  apiKey: [plain('in', 'user', ['user', 'password'])],
  httpApiKey: [plain('name', 'X-API-Key'), plain('in', 'header', ['query', 'header', 'cookie'])],
  http: [plain('scheme', 'bearer'), plain('bearerFormat', 'JWT')],
  oauth2: [
    under('flows', 'clientCredentials', (flow) => [
      `${flow}:`,
      '  tokenUrl: https://openheaders.com/oauth/token',
      '  availableScopes:',
      '    read: Read access',
    ]),
    SCOPES,
  ],
  openIdConnect: [plain('openIdConnectUrl', 'https://openheaders.com/.well-known/openid-configuration'), SCOPES],
};

/** The same of a scheme of a text that names its schemes by name: a flow says its scopes, a scheme lists none. */
const SCHEME_FIELDS_BY_NAME: Readonly<Record<string, readonly Field[]>> = {
  apiKey: SCHEME_FIELDS.apiKey,
  httpApiKey: SCHEME_FIELDS.httpApiKey,
  http: SCHEME_FIELDS.http,
  oauth2: [
    under('flows', 'clientCredentials', (flow) => [
      `${flow}:`,
      '  tokenUrl: https://openheaders.com/oauth/token',
      '  scopes:',
      '    read: Read access',
    ]),
  ],
  openIdConnect: [plain('openIdConnectUrl', 'https://openheaders.com/.well-known/openid-configuration')],
};

/** How a text says its parts: the version it declares, and the rule that version writes them by. */
interface Form {
  declared: SpecVersion | null;
  rule: AsyncApiRule;
}

function formOf(declaration: string | null): Form {
  const declared = declaration === null ? null : numberedSpecVersion(declaration);
  return { declared, rule: asyncApiRule(declared) };
}

/**
 * The kind of the part written at a place: an entry of a top section,
 * or of a section of `components` — and an operation a channel writes
 * itself, under the word for its direction. A message a channel writes
 * in place, wherever a text of the rule writes one, is a message; an
 * entry a server or a channel writes under a name is of the kind a
 * reusable part that says the same is (`asyncapi-entries`).
 */
function kindAt(path: readonly string[], rule: AsyncApiRule): AsyncApiComponentKind | null {
  if (path.length === 3 && path[0] === 'channels' && asyncApiChannelOperation(rule, path[2]) !== null) {
    return 'operations';
  }
  const section = path[0] === 'components' && path.length === 3 ? path[1] : path.length === 2 ? path[0] : undefined;
  const kept = ASYNCAPI_COMPONENT_KINDS.find((kind) => kind === section);
  if (kept !== undefined) return kept;
  return asyncApiInMessage(rule, path)?.length === 0 ? 'messages' : asyncApiEntryKindAt(path);
}

/**
 * The name a part of a kind goes by where it is written: the key it is
 * written under — but for a message an operation writes, which is
 * written under none and is first named as a new one.
 */
function nameAt(path: readonly string[], kind: AsyncApiComponentKind, rule: AsyncApiRule): string {
  const reusable = path[0] === 'components' && path.length === 3;
  return kind === 'messages' && rule.inChannels && !reusable ? 'newMessage' : (path[path.length - 1] ?? '');
}

/** Whether a place is a tag's the document lists as its own: an item of the list a text of the rule keeps them in. */
function isOwnTag(path: readonly string[], rule: AsyncApiRule): boolean {
  const listed = asyncApiOwnTagsAt(rule);
  return path.length === listed.length + 1 && listed.every((name, index) => path[index] === name);
}

function fieldsOf(kind: AsyncApiComponentKind, type: string | undefined, { declared, rule }: Form): readonly Field[] {
  const newest = rule === ASYNCAPI_NEWEST_RULE;
  const listed = (newest ? FIELDS : WRITTEN_IN_CHANNELS)[kind];
  const ofType = newest ? SCHEME_FIELDS : SCHEME_FIELDS_BY_NAME;
  const fields =
    kind === 'securitySchemes' && type !== undefined && Object.hasOwn(ofType, type)
      ? [...listed, ...ofType[type]]
      : listed;
  return fields.filter(
    (field) => field.since === undefined || (declared !== null && specVersionAtLeast(declared, ...field.since)),
  );
}

/** What the value written at a place says that its fields go by, and what its text writes under a key of a place. */
interface Written extends SchemaSaid {
  written: AsyncApiWritten;
}

const schemaField = ({ keyword, snippet }: SchemaKeyword): Field => ({ keyword, text: () => snippet });

/**
 * What the value written at a place can say: a schema in the format's
 * own dialect what its type takes, wherever it is written; a part of
 * any other kind what its kind does.
 */
function fieldsAt(path: readonly string[], said: Written, form: Form): readonly Field[] {
  if (asyncApiSchemaAt(form.rule, said.written, path)) return schemaKeywords(said).map(schemaField);
  if (isOwnTag(path, form.rule)) return OWN_TAG_FIELDS;
  const kind = kindAt(path, form.rule);
  return kind === null ? [] : fieldsOf(kind, said.type, form);
}

/** How the document a reader read says its parts. */
function formRead(reading: AsyncApiReading): Form {
  return formOf(text(own(reading.root, 'asyncapi')) ?? null);
}

/**
 * What the schema a parameter says under a key of its own can say and
 * does not, each written under that schema: all but a description,
 * which a parameter says of itself.
 */
function schemaLacked(reading: AsyncApiReading, at: readonly string[]): SpecPartField[] {
  const key = reading.rule.parameterSchema;
  if (key === null || kindAt(at, reading.rule) !== 'parameters') return [];
  return asyncApiLackedFields(reading, [...at, key]).filter((field) => field.keyword !== 'description');
}

/**
 * What the part or the schema written at a place can say and does not,
 * as the reader reads it — and, after a parameter's own, what its
 * schema can. One written as a reference says what another says and
 * takes no field of its own; nor does one the text takes no field
 * under.
 */
export function asyncApiLackedFields(reading: AsyncApiReading, at: readonly string[]): SpecPartField[] {
  const written = valueAt(reading.root, at);
  if (!isRecord(written) || refOf(written) !== undefined || !reading.takesFieldsAt(at)) return [];
  const says = (keyword: string) => Object.hasOwn(written, keyword);
  const said: Written = { type: text(own(written, 'type')), says, written: asyncApiWrittenRead(reading) };
  const lacked = fieldsAt(at, said, formRead(reading))
    .filter((field) => !says(field.keyword))
    .map((field) => ({ path: at, keyword: field.keyword }));
  return [...lacked, ...schemaLacked(reading, at)];
}

/**
 * Whether a field a part written at a place can say is one plain value
 * on its keyword's line, of no set — a title, a protocol's version:
 * false for a field written over lines of its own, one of a set, and a
 * schema's keyword.
 */
export function asyncApiFieldSaysValue(reading: AsyncApiReading, { path, keyword }: SpecPartField): boolean {
  const written = valueAt(reading.root, path);
  if (!isRecord(written)) return false;
  const says = (known: string) => Object.hasOwn(written, known);
  const said: Written = { type: text(own(written, 'type')), says, written: asyncApiWrittenRead(reading) };
  return fieldsAt(path, said, formRead(reading)).find((field) => field.keyword === keyword)?.value === true;
}

/**
 * The values the format takes at a place, where the place is a field of
 * a part that takes one of a set and no other; null for any other
 * place.
 */
export function asyncApiFieldValues(reading: AsyncApiReading, at: readonly string[]): readonly string[] | null {
  const path = at.slice(0, -1);
  const kind = kindAt(path, reading.rule);
  const written = valueAt(reading.root, path);
  if (kind === null || !isRecord(written)) return null;
  const form = formRead(reading);
  const set = fieldsOf(kind, text(own(written, 'type')), form).find(
    (known) => known.keyword === at[at.length - 1],
  )?.oneOf;
  if (set === undefined) return null;
  return typeof set === 'function' ? set(form.declared) : set;
}

/** What a text writes under a key of a place, as the text's syntax reads it. */
function writtenIn(root: YAMLMap): AsyncApiWritten {
  const under = (holder: readonly string[], key: string) => {
    const map = mapAt(root, [...holder]);
    return map === null ? null : findPair(map, key);
  };
  return {
    word: (holder, key) => {
      const said = under(holder, key)?.value;
      return isScalar(said) && typeof said.value === 'string' ? said.value : undefined;
    },
    has: (holder, key) => under(holder, key) !== null,
  };
}

/** The text a schema written at a place first says a keyword with; null where it takes none. */
function schemaSnippet(root: YAMLMap, path: readonly string[], keyword: string): SpecSnippet | null {
  const schema = yamlMappingAt(root, path);
  if (schema === null || findPair(schema, '$ref') !== null || findPair(schema, keyword) !== null) return null;
  const said: SchemaSaid = {
    type: scalarString(schema, 'type') ?? undefined,
    says: (known) => findPair(schema, known) !== null,
  };
  return schemaKeywords(said).find((known) => known.keyword === keyword)?.snippet ?? null;
}

/** The text a tag the document lists as its own first says a keyword with; null where it takes none. */
function ownTagSnippet(
  root: YAMLMap,
  rule: AsyncApiRule,
  path: readonly string[],
  keyword: string,
): SpecSnippet | null {
  const tag = yamlMappingAt(root, path);
  if (tag === null || findPair(tag, '$ref') !== null || findPair(tag, keyword) !== null) return null;
  const field = OWN_TAG_FIELDS.find((known) => known.keyword === keyword);
  return field === undefined ? null : field.text({ root, rule, name: path[path.length - 1] ?? '' });
}

/**
 * The text a field is first written with, into the document whose root
 * mapping is `root`; null for a place that holds neither a part nor a
 * schema, one written as a reference, a keyword it does not say, and
 * one it says already.
 */
export function asyncApiFieldSnippet(root: YAMLMap, { path, keyword }: SpecPartField): SpecSnippet | null {
  const form = formOf(scalarString(root, 'asyncapi'));
  if (asyncApiSchemaAt(form.rule, writtenIn(root), path)) return schemaSnippet(root, path, keyword);
  if (isOwnTag(path, form.rule)) return ownTagSnippet(root, form.rule, path, keyword);
  const kind = kindAt(path, form.rule);
  if (kind === null) return null;
  const section = mapAt(root, path.slice(0, -1));
  const pair = section === null ? null : findPair(section, path[path.length - 1]);
  // A part that is an item of a list — one of the messages an operation is of — is written under no key.
  const item = pair === null ? yamlMappingAt(root, path) : null;
  if (pair === null && item === null) return null;
  const part = item ?? (pair !== null && isMap(pair.value) ? pair.value : null);
  if (part !== null && (findPair(part, '$ref') !== null || findPair(part, keyword) !== null)) return null;
  const type = part === null ? undefined : (scalarString(part, 'type') ?? undefined);
  const field = fieldsOf(kind, type, form).find((known) => known.keyword === keyword);
  return field === undefined ? null : field.text({ root, rule: form.rule, name: nameAt(path, kind, form.rule) });
}
