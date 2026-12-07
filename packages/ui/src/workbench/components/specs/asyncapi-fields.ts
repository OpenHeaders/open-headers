/**
 * AsyncAPI's fields — what each kind of part an AsyncAPI 3 document
 * holds can say of itself, by the keyword the document writes it under,
 * and the text a field is first written with. Which part of a text
 * takes a field is `asyncapi-insert`'s; where the text lands is
 * `yaml-insert`'s.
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
 * its known members are `asyncapi-open-sets`'.
 *
 * A field that names one other part of the text — the channel an
 * operation or a reply is on — is first written naming the document's
 * last channel, as a new operation's is; which other it can name is
 * `asyncapi-relations`'. A field that lists other parts — the servers a
 * channel is on, the messages and traits an operation lists, a reply's
 * messages — is not listed: which parts it names is a pick, and a text
 * written for it would pick for the person. A
 * schema lists what any schema says, its own keywords being its type's;
 * an example is of its message's payload; a binding's fields are its
 * protocol's.
 */

import type { AsyncApiOperationAction } from '@openheaders/core/asyncapi';
import type { YAMLMap } from 'yaml';
import { isMap } from 'yaml';
import { ASYNCAPI_COMPONENT_KINDS, type AsyncApiComponentKind } from './asyncapi-part-keys';
import type { AsyncApiPart, AsyncApiReading } from './asyncapi-reading';
import { lastChannelRef, newBindingKey, newChannelAddress, newServerProtocol, scalarString } from './asyncapi-snippets';
import { isRecord, own, refOf, text, valueAt } from './spec-doc-values';
import type { SpecPartField, SpecSnippet } from './spec-insertion';
import { findPair, mapAt, yamlScalar } from './yaml-insert';

/** Where a field is written: the document, and the name its part goes by. */
interface Place {
  root: YAMLMap;
  name: string;
}

interface Field {
  keyword: string;
  text: (place: Place) => SpecSnippet;
  /** The values the format takes under the keyword, where it takes no other. */
  oneOf?: readonly string[];
}

type Said = string | ((place: Place) => string);

const say = (said: Said, place: Place): string => (typeof said === 'string' ? said : said(place));

/** A field that says one value on its keyword's line; the value is what ends up selected. */
function plain(keyword: string, value: Said, oneOf?: readonly string[]): Field {
  return {
    keyword,
    text: (place) => {
      const token = say(value, place);
      return { lines: [`${keyword}: ${token}`], token };
    },
    ...(oneOf !== undefined ? { oneOf } : {}),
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

const DOCS_URL = 'https://openheaders.com/docs';

const OPERATION_ACTIONS: readonly AsyncApiOperationAction[] = ['send', 'receive'];
const SCHEME_TYPES = [
  'userPassword',
  'apiKey',
  'X509',
  'symmetricEncryption',
  'asymmetricEncryption',
  'httpApiKey',
  'http',
  'oauth2',
  'openIdConnect',
  'plain',
  'scramSha256',
  'scramSha512',
  'gssapi',
] as const;

const title = (part: string) => plain('title', `${part} title`);
const summary = (part: string) => plain('summary', `${part} summary`);
const description = (part: string) => plain('description', `${part} description`);
/** The name a part says of itself: the one it goes by. */
const NAME = plain('name', ({ name }) => yamlScalar(name));
const TAGS = under('tags', 'newTag', (tag) => [`- name: ${tag}`]);
const EXTERNAL_DOCS = under('externalDocs', DOCS_URL, (url) => [`url: ${url}`]);
const SECURITY = under('security', 'userPassword', (type) => [`- type: ${type}`]);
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
    plain('address', ({ root }) => newChannelAddress(root)),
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
  schemas: [description('Schema'), plain('deprecated', 'true')],
  securitySchemes: [plain('type', 'userPassword', SCHEME_TYPES), description('Security scheme')],
  serverVariables: [ENUM, DEFAULT, description('Server variable'), EXAMPLES],
  replies: [under('address', '$message.header#/replyTo', (at) => [`location: ${at}`]), CHANNEL],
  replyAddresses: [description('Reply address'), plain('location', '$message.header#/replyTo')],
  parameters: [ENUM, DEFAULT, description('Parameter'), EXAMPLES, plain('location', '$message.payload#/id')],
  correlationIds: [description('Correlation ID'), plain('location', '$message.header#/correlationId')],
  operationTraits: operationFields('Operation trait'),
  messageTraits: messageFields('Message trait', []),
  tags: [NAME, description('Tag'), EXTERNAL_DOCS],
  externalDocs: [description('External docs'), plain('url', DOCS_URL)],
  serverBindings: [],
  channelBindings: [],
  operationBindings: [],
  messageBindings: [],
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

/** The kind of the part written at a place: an entry of a top section, or of a section of `components`. */
function kindAt(path: readonly string[]): AsyncApiComponentKind | null {
  const section = path[0] === 'components' && path.length === 3 ? path[1] : path.length === 2 ? path[0] : undefined;
  return ASYNCAPI_COMPONENT_KINDS.find((kind) => kind === section) ?? null;
}

function fieldsOf(kind: AsyncApiComponentKind, type: string | undefined): readonly Field[] {
  if (kind !== 'securitySchemes' || type === undefined || !Object.hasOwn(SCHEME_FIELDS, type)) return FIELDS[kind];
  return [...FIELDS[kind], ...SCHEME_FIELDS[type]];
}

/**
 * What a part can say and does not, as the reader reads it. A part
 * written as a reference says what another part says and takes no field
 * of its own.
 */
export function asyncApiLackedFields(reading: AsyncApiReading, part: AsyncApiPart): SpecPartField[] {
  const kind = kindAt(part.path);
  const written = valueAt(reading.root, part.path);
  if (kind === null || !isRecord(written) || refOf(written) !== undefined) return [];
  return fieldsOf(kind, text(own(written, 'type')))
    .filter((field) => !Object.hasOwn(written, field.keyword))
    .map((field) => ({ path: part.path, keyword: field.keyword }));
}

/**
 * The values the format takes at a place, where the place is a field of
 * a part that takes one of a set and no other; null for any other
 * place.
 */
export function asyncApiFieldValues(reading: AsyncApiReading, at: readonly string[]): readonly string[] | null {
  const path = at.slice(0, -1);
  const kind = kindAt(path);
  const written = valueAt(reading.root, path);
  if (kind === null || !isRecord(written)) return null;
  const field = fieldsOf(kind, text(own(written, 'type'))).find((known) => known.keyword === at[at.length - 1]);
  return field?.oneOf ?? null;
}

/**
 * The text a field is first written with, into the document whose root
 * mapping is `root`; null for a place that holds no part, a part
 * written as a reference, a keyword its kind does not say, and one the
 * part says already.
 */
export function asyncApiFieldSnippet(root: YAMLMap, { path, keyword }: SpecPartField): SpecSnippet | null {
  const kind = kindAt(path);
  const name = path[path.length - 1];
  const section = kind === null ? null : mapAt(root, path.slice(0, -1));
  const pair = section === null ? null : findPair(section, name);
  if (kind === null || pair === null) return null;
  const part = isMap(pair.value) ? pair.value : null;
  if (part !== null && (findPair(part, '$ref') !== null || findPair(part, keyword) !== null)) return null;
  const type = part === null ? undefined : (scalarString(part, 'type') ?? undefined);
  const field = fieldsOf(kind, type).find((known) => known.keyword === keyword);
  return field === undefined ? null : field.text({ root, name });
}
