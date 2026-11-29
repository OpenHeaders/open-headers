/**
 * Request → search document: what a saved request HOLDS, as the flat
 * text the request Overview's search reads off the UI thread
 * (`use-content-search`).
 *
 * A request's content is its description, its query and path
 * parameters, its headers, its authorization's fields, its body, its
 * scripts and its kind's own fields (a gRPC message and metadata, a
 * WebSocket's messages and events, an MQTT request's topics, payloads
 * and last will, a GraphQL query and variables). Its name and address
 * are not here — the list answers those at once, on the keystroke. A
 * saved response example and a file's bytes are not content.
 *
 * A section is named after the editor tab its text lives under, so a
 * hit can say where it matched in the editor's own words. A row of a
 * table is one line (`key: value`, its note after it), so a hit's line
 * is the row.
 *
 * The request arrays are re-made whole on every change, so no entity
 * reference survives one: a document is versioned by what it says —
 * its section names and texts, which the client compares one by one
 * (`SearchDocInput.version`). A body and a script ride as sections of
 * their own, never joined to another text: no copy is made of them.
 */

import type { GraphqlRequest, GrpcRequest, MqttRequest, Request, WebSocketRequest } from '@openheaders/core/types';
import type { SearchDocCore, SearchDocInput, SearchDocSection } from '@openheaders/ui/shared/search';
import type { OverviewRequest } from './request-overview-model';

export const REQUEST_SEARCH_SOURCE = 'request';

export interface RequestSearchDoc extends SearchDocCore {
  source: typeof REQUEST_SEARCH_SOURCE;
}

/** The editor tab a section's text lives under. */
export type RequestSearchTab =
  | 'docs'
  | 'params'
  | 'authorization'
  | 'headers'
  | 'body'
  | 'scripts'
  | 'query'
  | 'message'
  | 'metadata'
  | 'events'
  | 'topics'
  | 'properties'
  | 'lastWill';

const AUTHORIZATION: RequestSearchTab = 'authorization';
const AUTH_SEPARATOR = ':';

/** Where a hit's section is: its tab, and for the Authorization tab the type of authorization it holds. */
export function requestSearchSection(name: string): { tab: string; authType: string | null } {
  const at = name.indexOf(AUTH_SEPARATOR);
  if (at === -1) return { tab: name, authType: null };
  return { tab: name.slice(0, at), authType: name.slice(at + 1) };
}

export interface RequestEntities {
  requests: readonly Request[];
  grpcRequests: readonly GrpcRequest[];
  websocketRequests: readonly WebSocketRequest[];
  mqttRequests: readonly MqttRequest[];
  graphqlRequests: readonly GraphqlRequest[];
}

interface Row {
  key: string;
  value: string;
  description?: string;
}

class Sections {
  readonly list: SearchDocSection[] = [];

  add(tab: RequestSearchTab, text: string | undefined): void {
    if (text) this.list.push({ name: tab, text });
  }

  /** A table's rows, one a line: the key, the value, the row's note. */
  rows(tab: RequestSearchTab, rows: readonly Row[] | undefined, separator: string): void {
    if (rows === undefined || rows.length === 0) return;
    let text = '';
    for (const row of rows) {
      if (text !== '') text += '\n';
      text += `${row.key}${separator}${row.value}`;
      if (row.description) text += `  ${row.description}`;
    }
    this.add(tab, text);
  }

  /** Each line that has something to say, one section. */
  lines(tab: RequestSearchTab, lines: ReadonlyArray<string | undefined>): void {
    let text = '';
    for (const line of lines) {
      if (!line) continue;
      if (text !== '') text += '\n';
      text += line;
    }
    this.add(tab, text);
  }

  /** The script slots a session-shaped request carries, each a section. */
  scripts(slots: Readonly<Record<string, string | undefined>> | undefined): void {
    if (slots === undefined) return;
    for (const source of Object.values(slots)) this.add('scripts', source);
  }

  /** An authorization's own text: every field it holds but its choices of mode, a value a line. */
  authorization(auth: { type: string } | undefined): void {
    if (auth === undefined) return;
    const fields: [string, unknown][] = Object.entries(auth);
    const lines: string[] = [];
    for (const [field, value] of fields) {
      if (AUTH_CHOICE_FIELDS.has(field)) continue;
      if (typeof value === 'string') lines.push(value);
      else if (Array.isArray(value)) for (const item of value) pushAuthItem(lines, item);
    }
    if (lines.length === 0) return;
    this.list.push({ name: `${AUTHORIZATION}${AUTH_SEPARATOR}${auth.type}`, text: lines.join('\n') });
  }
}

/**
 * Fields of an authorization that name a choice among a few modes, or
 * another entity — not text a person wrote: a search for "header" must
 * not answer with every request that sends its key in a header.
 */
const AUTH_CHOICE_FIELDS: ReadonlySet<string> = new Set([
  'type',
  'authUid',
  'in',
  'addTo',
  'sendAs',
  'paramsLocation',
  'flow',
  'grantType',
  'clientAuthentication',
  'tokenBinding',
]);

/** One item of a list an authorization holds: a scope, or an extra parameter's key and value. */
function pushAuthItem(lines: string[], item: unknown): void {
  if (typeof item === 'string') {
    lines.push(item);
    return;
  }
  if (typeof item !== 'object' || item === null) return;
  if ('key' in item && typeof item.key === 'string') lines.push(item.key);
  if ('value' in item && typeof item.value === 'string') lines.push(item.value);
}

function httpSections(request: Request): SearchDocSection[] {
  const sections = new Sections();
  sections.add('docs', request.description);
  sections.rows('params', request.params, '=');
  sections.rows('params', request.pathParams, '=');
  sections.authorization(request.auth);
  sections.rows('headers', request.headers, ': ');
  const { body } = request;
  if (body.type === 'json' || body.type === 'xml' || body.type === 'text') sections.add('body', body.content);
  else if (body.type === 'graphql') {
    sections.add('body', body.content);
    sections.add('body', body.graphqlVariables);
    sections.add('body', body.operationName);
  } else if (body.type === 'form') sections.rows('body', body.formParts, '=');
  else if (body.type === 'multipart') {
    sections.lines(
      'body',
      body.multipartParts.map((part) =>
        part.kind === 'text'
          ? `${part.name}=${part.value}${part.description ? `  ${part.description}` : ''}`
          : `${part.name}=${part.fileRefs.map((file) => file.filename).join(', ')}`,
      ),
    );
  }
  sections.add('scripts', request.preRequestScript);
  sections.add('scripts', request.postResponseScript);
  return sections.list;
}

function graphqlSections(request: GraphqlRequest): SearchDocSection[] {
  const sections = new Sections();
  sections.add('docs', request.description);
  sections.add('query', request.query);
  sections.add('query', request.variables);
  sections.add('query', request.operationName);
  sections.authorization(request.auth);
  sections.rows('headers', request.headers, ': ');
  sections.add('scripts', request.preRequestScript);
  sections.add('scripts', request.postResponseScript);
  return sections.list;
}

function grpcSections(request: GrpcRequest): SearchDocSection[] {
  const sections = new Sections();
  sections.add('docs', request.description);
  sections.add('message', request.message);
  sections.rows('metadata', request.metadata, ': ');
  sections.authorization(request.auth);
  sections.scripts(request.scripts);
  return sections.list;
}

function websocketSections(request: WebSocketRequest): SearchDocSection[] {
  const sections = new Sections();
  sections.add('docs', request.description);
  sections.add('message', request.message);
  sections.add('message', request.eventName);
  for (const saved of request.savedMessages ?? []) {
    sections.lines('message', [saved.name, saved.eventName]);
    sections.add('message', saved.message);
  }
  sections.lines(
    'events',
    (request.events ?? []).map((event) => `${event.name}${event.description ? `  ${event.description}` : ''}`),
  );
  sections.authorization(request.auth);
  sections.rows('headers', request.headers, ': ');
  sections.rows('params', request.params, '=');
  sections.scripts(request.scripts);
  return sections.list;
}

function mqttSections(request: MqttRequest): SearchDocSection[] {
  const sections = new Sections();
  sections.add('docs', request.description);
  sections.add('message', request.topic);
  sections.add('message', request.payload);
  const published = request.publishProperties;
  if (published !== undefined) {
    sections.lines('message', [published.responseTopic, published.correlationData, published.contentType]);
    sections.rows('message', published.userProperties, ': ');
  }
  for (const saved of request.savedMessages) {
    sections.lines('message', [saved.name, saved.topic]);
    sections.add('message', saved.payload);
  }
  sections.lines(
    'topics',
    request.topics.map((topic) => `${topic.topicFilter}${topic.description ? `  ${topic.description}` : ''}`),
  );
  sections.authorization(request.auth);
  sections.rows('properties', request.userProperties, ': ');
  if (request.lastWill !== undefined) {
    sections.add('lastWill', request.lastWill.topic);
    sections.add('lastWill', request.lastWill.payload);
  }
  sections.scripts(request.scripts);
  return sections.list;
}

function byUid<E extends { uid: string }>(entities: readonly E[]): Map<string, E> {
  const out = new Map<string, E>();
  for (const each of entities) out.set(each.uid, each);
  return out;
}

/**
 * The documents of `listed`, in its order — the order the worker scans
 * them in, so hits come back in the list's own. One pass over the
 * arrays; a request with nothing to say is a document of no sections.
 */
export function requestDocInputs(
  listed: readonly OverviewRequest[],
  entities: RequestEntities,
): SearchDocInput<RequestSearchDoc>[] {
  const http = byUid(entities.requests);
  const graphql = byUid(entities.graphqlRequests);
  const grpc = byUid(entities.grpcRequests);
  const websocket = byUid(entities.websocketRequests);
  const mqtt = byUid(entities.mqttRequests);

  const sectionsOf = (request: OverviewRequest): SearchDocSection[] => {
    switch (request.type) {
      case 'request': {
        const entity = http.get(request.uid);
        return entity === undefined ? [] : httpSections(entity);
      }
      case 'graphql-request': {
        const entity = graphql.get(request.uid);
        return entity === undefined ? [] : graphqlSections(entity);
      }
      case 'grpc-request': {
        const entity = grpc.get(request.uid);
        return entity === undefined ? [] : grpcSections(entity);
      }
      case 'websocket-request': {
        const entity = websocket.get(request.uid);
        return entity === undefined ? [] : websocketSections(entity);
      }
      case 'mqtt-request': {
        const entity = mqtt.get(request.uid);
        return entity === undefined ? [] : mqttSections(entity);
      }
    }
  };

  return listed.map((request) => {
    const sections = sectionsOf(request);
    const doc: RequestSearchDoc = { docId: request.uid, source: REQUEST_SEARCH_SOURCE, sections };
    const version: string[] = [];
    for (const section of sections) version.push(section.name, section.text);
    return { docId: request.uid, source: REQUEST_SEARCH_SOURCE, version, build: () => doc };
  });
}
