/**
 * What a plain value of a spec's text can be written as, asked by where
 * the value is written.
 *
 * Pins the contract: the text says what it writes at a place — true or
 * false is one of those two, a number takes a number — and where it
 * writes a string the format says whether the place takes one of a set:
 * an operation's direction, a security scheme's type, and where a key
 * is carried by the type of the scheme that asks for it, and the type
 * of a schema in the format's own dialect, wherever a schema is
 * written (`asyncapi-schemas`) — or names one
 * of the text's own parts: the channel an operation is on. Any other
 * place takes a text: a set the format leaves open, which comes with
 * its known members (`asyncapi-open-sets`), a keyword of no set, a
 * place that is no field of a part, and every place of a text no
 * reader reads. What the syntax says of a place holds in an OpenAPI
 * text too, where a string is one of a set for a field its format says
 * so of, one of the text's reusable parts where it is a reference to
 * one, a text with the formats known for its type where it is a
 * schema's format (`openapi-open-sets`), and a text otherwise. A number
 * refuses a text the syntax reads as anything else; no other kind
 * refuses a text here.
 */

import { readSpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import {
  type SpecValueKind,
  specValueKind,
  specValueRefuses,
} from '@openheaders/ui/workbench/components/specs/spec-value-kinds';
import { describe, expect, it } from 'vitest';
import { NOTE_SCHEMAS } from '../../__fixtures__/asyncapi-note-schemas';
import { NOTE_TOPICS } from '../../__fixtures__/asyncapi-note-topics';
import { NOTES_HTTP } from '../../__fixtures__/openapi-notes';

const TEXT: SpecValueKind = { kind: 'text' };
const NUMBER: SpecValueKind = { kind: 'number' };

function kindAt(text: string, ...at: string[]): SpecValueKind {
  const groups = buildSpecOutlineGroups(text, 'asyncapi');
  if (groups === null) throw new Error('the text has no outline');
  return specValueKind(readSpecCardSource(text, 'asyncapi', groups), at);
}

function swapped(was: string, next: string): string {
  const text = NOTE_TOPICS.replace(was, next);
  if (text === NOTE_TOPICS) throw new Error(`the fixture does not say ${was}`);
  return text;
}

const SCHEME = ['components', 'securitySchemes', 'clientCertificate'];

describe('what a plain value can be written as', () => {
  it('is one of a set where the format takes no other: an operation’s direction, a security scheme’s type', () => {
    expect(kindAt(NOTE_TOPICS, 'operations', 'onNoteEvent', 'action')).toEqual({
      kind: 'oneOf',
      values: ['send', 'receive'],
    });
    expect(kindAt(NOTE_TOPICS, ...SCHEME, 'type')).toEqual({
      kind: 'oneOf',
      values: [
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
      ],
    });
  });

  it('is a set by the type of the scheme for where its key is carried, and a text where the type asks for none', () => {
    const carried = (type: string) => swapped('      type: X509\n', `      type: ${type}\n      in: user\n`);
    expect(kindAt(carried('apiKey'), ...SCHEME, 'in')).toEqual({ kind: 'oneOf', values: ['user', 'password'] });
    expect(kindAt(carried('httpApiKey'), ...SCHEME, 'in')).toEqual({
      kind: 'oneOf',
      values: ['query', 'header', 'cookie'],
    });
    expect(kindAt(carried('X509'), ...SCHEME, 'in')).toEqual(TEXT);
    expect(kindAt(carried('made-up'), ...SCHEME, 'in')).toEqual(TEXT);
  });

  it('is one of the text’s own parts where the place is the reference that names one: the channel an operation is on', () => {
    expect(kindAt(NOTE_TOPICS, 'operations', 'sendCreateNote', 'channel', '$ref')).toEqual({
      kind: 'part',
      parts: [
        { written: '#/channels/noteEvents', name: 'noteEvents', said: false, detail: 'notes/{noteId}/events' },
        { written: '#/channels/noteCommands', name: 'noteCommands', said: true, detail: 'notes/commands' },
        { written: '#/channels/noteReplies', name: 'noteReplies', said: false, detail: 'notes/replies' },
      ],
    });
    // A text that holds no channel has none to name: still no text to type for a reference.
    const lone =
      "asyncapi: 3.0.0\ninfo:\n  title: Lone\n  version: 1.0.0\noperations:\n  send:\n    action: send\n    channel:\n      $ref: '#/channels/notes'\n";
    expect(kindAt(lone, 'operations', 'send', 'channel', '$ref')).toEqual({ kind: 'part', parts: [] });
    // A reference that names no part by its place is a text like any other.
    expect(kindAt(NOTE_TOPICS, 'servers', 'development', '$ref')).toEqual(TEXT);
    // One written in flow style is no value a page writes alone, so the door is asked of nothing there.
    const flow = swapped(
      "    channel:\n      $ref: '#/channels/noteCommands'\n",
      "    channel: { $ref: '#/channels/noteCommands' }\n",
    );
    expect(kindAt(flow, 'operations', 'sendCreateNote', 'channel', '$ref')).toEqual(TEXT);
  });

  it('is a text with its known members for a set the format leaves open: a protocol, a content type', () => {
    const protocol = kindAt(NOTE_TOPICS, 'servers', 'production', 'protocol');
    if (protocol.kind !== 'text') throw new Error('a protocol is a text');
    expect(protocol.known).toHaveLength(26);
    expect(protocol.known).toEqual(expect.arrayContaining(['mqtt', 'mqtts', 'ws', 'wss', 'kafka']));
    const types = ['application/cloudevents+json', 'application/json'];
    expect(kindAt(NOTE_TOPICS, 'components', 'messages', 'NoteEvent', 'contentType')).toEqual({
      kind: 'text',
      known: types,
    });
    expect(kindAt(NOTE_TOPICS, 'defaultContentType')).toEqual({ kind: 'text', known: types });
    // Any text is one of an open set: none is refused.
    expect(specValueRefuses(protocol, 'x-house 2 # mine')).toBe(false);
  });

  it('takes the text’s word over an open set’s too: a protocol written as a number is a number', () => {
    expect(kindAt(swapped('    protocol: mqtts\n', '    protocol: 5\n'), 'servers', 'production', 'protocol')).toEqual(
      NUMBER,
    );
  });

  it('is a text with no members for a keyword of no set', () => {
    expect(kindAt(NOTE_TOPICS, 'servers', 'production', 'protocolVersion')).toEqual(TEXT);
    expect(kindAt(NOTE_TOPICS, 'operations', 'onNoteEvent', 'summary')).toEqual(TEXT);
    expect(kindAt(NOTE_TOPICS, 'info', 'title')).toEqual(TEXT);
  });

  it('is a text that is an address where a part is reached: a server’s host and pathname, a channel’s address', () => {
    const ADDRESS = { kind: 'text', address: true };
    expect(kindAt(NOTE_TOPICS, 'servers', 'production', 'host')).toEqual(ADDRESS);
    expect(kindAt(NOTE_TOPICS, 'servers', 'production', 'pathname')).toEqual(ADDRESS);
    expect(kindAt(NOTE_TOPICS, 'components', 'servers', 'local', 'host')).toEqual(ADDRESS);
    expect(kindAt(NOTE_TOPICS, 'channels', 'noteEvents', 'address')).toEqual(ADDRESS);
    // A server's own title is no address, nor is a channel's.
    expect(kindAt(NOTE_TOPICS, 'servers', 'production', 'title')).toEqual(TEXT);
    expect(kindAt(NOTE_TOPICS, 'channels', 'noteEvents', 'title')).toEqual(TEXT);
  });

  it('is a set under its keyword in a part of its kind alone', () => {
    // `type` is a security scheme's set; a server's own `action` and a tag's `type` are of none.
    const text = swapped('    protocol: mqtts\n', '    protocol: mqtts\n    action: send\n    type: apiKey\n');
    expect(kindAt(text, 'servers', 'production', 'action')).toEqual(TEXT);
    expect(kindAt(text, 'servers', 'production', 'type')).toEqual(TEXT);
    // Deeper than a part's own fields, a keyword is no field of the part.
    expect(kindAt(NOTE_TOPICS, 'servers', 'production', 'bindings', 'mqtt', 'clientId')).toEqual(TEXT);
  });

  it('follows what the text writes: true or false is one of those two, a number takes a number', () => {
    const text = swapped(
      '    protocol: mqtts\n',
      '    protocol: mqtts\n    x-on: False\n    x-count: 3\n    x-quoted: "3"\n',
    );
    expect(kindAt(text, 'servers', 'production', 'x-on')).toEqual({ kind: 'oneOf', values: ['true', 'false'] });
    expect(kindAt(text, 'servers', 'production', 'x-count')).toEqual(NUMBER);
    expect(kindAt(text, 'servers', 'production', 'x-quoted')).toEqual(TEXT);
    expect(kindAt(text, 'servers', 'production', 'bindings', 'mqtt', 'keepAlive')).toEqual(NUMBER);
    expect(kindAt(swapped('version: 2.0.0', 'version: 2.0'), 'info', 'version')).toEqual(NUMBER);
  });

  it('takes the text’s word over the format’s where a set’s place is written as another kind', () => {
    // A press must write something: one of a set of strings could not be written over a number.
    expect(kindAt(swapped('      type: X509', '      type: 509'), ...SCHEME, 'type')).toEqual(NUMBER);
    expect(kindAt(swapped('      type: X509', '      type: true'), ...SCHEME, 'type')).toEqual({
      kind: 'oneOf',
      values: ['true', 'false'],
    });
  });

  it('is a text where the text writes no plain value, and in a text no reader reads', () => {
    expect(kindAt(NOTE_TOPICS, 'operations', 'onNoteEvent', 'channel')).toEqual(TEXT);
    expect(kindAt(NOTE_TOPICS, 'operations', 'nowhere', 'action')).toEqual(TEXT);
    const groups = buildSpecOutlineGroups(NOTE_TOPICS, 'asyncapi') ?? [];
    const outlineOnly = { format: 'asyncapi' as const, label: 'AsyncAPI 3.0', groups, document: null };
    expect(specValueKind(outlineOnly, ['operations', 'onNoteEvent', 'action'])).toEqual(TEXT);
    const old = 'asyncapi: 2.6.0\ninfo:\n  title: Old\n  version: 1.0.0\nchannels: {}\n';
    expect(kindAt(old, 'info', 'title')).toEqual(TEXT);
  });

  it('is what the text’s syntax says of the place in an OpenAPI text too, and a text wherever it writes a string', () => {
    const kindIn = (text: string, ...at: string[]) => {
      const groups = buildSpecOutlineGroups(text, 'openapi-3.1');
      if (groups === null) throw new Error('the text has no outline');
      return specValueKind(readSpecCardSource(text, 'openapi-3.1', groups), at);
    };
    const kindOf = (...at: string[]) => kindIn(NOTES_HTTP, ...at);
    expect(kindOf('paths', '/notes/{noteId}', 'get', 'deprecated')).toEqual({
      kind: 'oneOf',
      values: ['true', 'false'],
    });
    expect(kindOf('components', 'schemas', 'Note', 'properties', 'title', 'maxLength')).toEqual(NUMBER);
    // A set the format takes one of: the place a parameter is carried in.
    expect(kindOf('components', 'parameters', 'limit', 'in')).toEqual({
      kind: 'oneOf',
      values: ['path', 'query', 'header', 'cookie'],
    });
    expect(kindOf('paths', '/notes', 'get', 'summary')).toEqual(TEXT);
    // A reference names one of the text's reusable parts of its kind: the response an operation stands for.
    expect(kindOf('paths', '/notes', 'get', 'responses', '401', '$ref')).toEqual({
      kind: 'part',
      parts: [
        { written: '#/components/responses/Unauthorized', name: 'Unauthorized', said: true },
        { written: '#/components/responses/NotFound', name: 'NotFound', said: false },
      ],
    });
    // A schema's format is of a set the format leaves open: a text, with the formats known for its type.
    const status = '        status:\n          type: integer\n';
    const formatted = NOTES_HTTP.replace(status, `${status}          format: x-count\n`);
    if (formatted === NOTES_HTTP) throw new Error('the fixture has no status');
    const format = kindIn(formatted, 'components', 'schemas', 'Problem', 'properties', 'status', 'format');
    expect(format).toEqual({ kind: 'text', known: ['int32', 'int64', 'x-count'] });
    expect(specValueRefuses(format, 'x-house')).toBe(false);
    // The text's word comes first there too: a format written as a number is a number.
    const numbered = formatted.replace('format: x-count', 'format: 64');
    expect(kindIn(numbered, 'components', 'schemas', 'Problem', 'properties', 'status', 'format')).toEqual(NUMBER);
  });

  it('is a text that is an address for a server’s URL in an OpenAPI text, and for no other URL', () => {
    const kindOf = (...at: string[]) => {
      const groups = buildSpecOutlineGroups(NOTES_HTTP, 'openapi-3.1');
      if (groups === null) throw new Error('the text has no outline');
      return specValueKind(readSpecCardSource(NOTES_HTTP, 'openapi-3.1', groups), at);
    };
    expect(kindOf('servers', '0', 'url')).toEqual({ kind: 'text', address: true });
    expect(kindOf('servers', '1', 'url')).toEqual({ kind: 'text', address: true });
    expect(kindOf('servers', '0', 'description')).toEqual(TEXT);
    expect(kindOf('info', 'contact', 'url')).toEqual(TEXT);
    expect(kindOf('externalDocs', 'url')).toEqual(TEXT);
  });
});

describe('what a schema’s type can be written as', () => {
  const TYPES: SpecValueKind = {
    kind: 'oneOf',
    values: ['array', 'boolean', 'integer', 'null', 'number', 'object', 'string'],
  };
  const SCHEMAS = ['components', 'schemas'];
  /** Schemas under every keyword that holds one, a keyword that holds none, and the places a message writes one. */
  const PLACES = [
    'asyncapi: 3.0.0',
    'info:',
    '  title: Places',
    '  version: 1.0.0',
    'schemas:',
    '  Loose:',
    '    type: free',
    'components:',
    '  schemas:',
    '    Odd:',
    '      type: 5',
    '      x-meta:',
    '        type: free',
    '      properties:',
    '        type:',
    '          type: string',
    '          description: The kind',
    '        nested:',
    '          type: object',
    '          additionalProperties:',
    '            type: string',
    '          patternProperties:',
    "            '^x-':",
    '              type: integer',
    '        pair:',
    '          type: array',
    '          items:',
    '            - type: string',
    '            - type: number',
    '          additionalItems:',
    '            type: boolean',
    '        rows:',
    '          type: array',
    '          items:',
    '            type: object',
    '            properties:',
    '              cell:',
    '                type: string',
    '        gate:',
    '          contains:',
    '            type: string',
    '          if:',
    '            type: string',
    '          then:',
    '            type: string',
    '          else:',
    '            type: string',
    '          not:',
    '            type: string',
    '          propertyNames:',
    '            type: string',
    '          anyOf:',
    '            - type: string',
    '          definitions:',
    '            inner:',
    '              type: string',
    '          dependencies:',
    '            other:',
    '              type: string',
    '    Bad:',
    '      properties:',
    '        type: string',
    '    type: odd',
    '  channels:',
    '    shared:',
    '      address: shared',
    '      x-meta:',
    '        type: free',
    '        deep:',
    '          payload:',
    '            type: free',
    '      messages:',
    '        ping:',
    '          payload:',
    '            type: string',
    '          headers:',
    '            type: object',
    '          x-meta:',
    '            type: free',
    '  messages:',
    '    Plain:',
    '      headers:',
    '        type: object',
    '      x-meta:',
    '        type: free',
    '    Stray:',
    '      payload:',
    '        schemaFormat: application/vnd.aai.asyncapi+json;version=3.0.0',
    '        type: odd',
    '        schema:',
    '          type: object',
    '    Unwrapped:',
    '      payload:',
    '        schemaFormat: application/vnd.apache.avro;version=1.9.0',
    '        type: object',
    '  messageTraits:',
    '    traced:',
    '      headers:',
    '        type: object',
    '      payload:',
    '        type: object',
    '',
  ].join('\n');

  it('is one of the seven for a reusable schema, a field of it, an array’s items and a part of a composition', () => {
    const note = [...SCHEMAS, 'Note'];
    expect(kindAt(NOTE_SCHEMAS, ...note, 'type')).toEqual(TYPES);
    expect(kindAt(NOTE_SCHEMAS, ...note, 'properties', 'id', 'type')).toEqual(TYPES);
    expect(kindAt(NOTE_SCHEMAS, ...note, 'properties', 'tags', 'items', 'type')).toEqual(TYPES);
    expect(kindAt(NOTE_SCHEMAS, ...note, 'properties', 'either', 'oneOf', '1', 'type')).toEqual(TYPES);
    expect(kindAt(NOTE_SCHEMAS, ...SCHEMAS, 'Both', 'allOf', '1', 'properties', 'extra', 'type')).toEqual(TYPES);
  });

  it('is one of them under every keyword a schema is written by: by itself, by a name, by its place in a list', () => {
    const odd = [...SCHEMAS, 'Odd', 'properties'];
    expect(kindAt(PLACES, ...odd, 'nested', 'additionalProperties', 'type')).toEqual(TYPES);
    expect(kindAt(PLACES, ...odd, 'nested', 'patternProperties', '^x-', 'type')).toEqual(TYPES);
    expect(kindAt(PLACES, ...odd, 'pair', 'items', '0', 'type')).toEqual(TYPES);
    expect(kindAt(PLACES, ...odd, 'pair', 'items', '1', 'type')).toEqual(TYPES);
    expect(kindAt(PLACES, ...odd, 'pair', 'additionalItems', 'type')).toEqual(TYPES);
    // An array's items are one schema, and what that one holds is reached through it.
    expect(kindAt(PLACES, ...odd, 'rows', 'items', 'type')).toEqual(TYPES);
    expect(kindAt(PLACES, ...odd, 'rows', 'items', 'properties', 'cell', 'type')).toEqual(TYPES);
    for (const keyword of ['contains', 'if', 'then', 'else', 'not', 'propertyNames']) {
      expect(kindAt(PLACES, ...odd, 'gate', keyword, 'type'), keyword).toEqual(TYPES);
    }
    expect(kindAt(PLACES, ...odd, 'gate', 'anyOf', '0', 'type')).toEqual(TYPES);
    expect(kindAt(PLACES, ...odd, 'gate', 'definitions', 'inner', 'type')).toEqual(TYPES);
    expect(kindAt(PLACES, ...odd, 'gate', 'dependencies', 'other', 'type')).toEqual(TYPES);
  });

  it('is one of them for the payload and the headers a message writes, and a message trait’s headers', () => {
    const created = ['channels', 'notes', 'messages', 'created', 'payload'];
    expect(kindAt(NOTE_SCHEMAS, ...created, 'type')).toEqual(TYPES);
    expect(kindAt(NOTE_SCHEMAS, ...created, 'properties', 'title', 'type')).toEqual(TYPES);
    const ping = ['components', 'channels', 'shared', 'messages', 'ping'];
    expect(kindAt(PLACES, ...ping, 'payload', 'type')).toEqual(TYPES);
    expect(kindAt(PLACES, ...ping, 'headers', 'type')).toEqual(TYPES);
    expect(kindAt(PLACES, 'components', 'messages', 'Plain', 'headers', 'type')).toEqual(TYPES);
    expect(kindAt(PLACES, 'components', 'messageTraits', 'traced', 'headers', 'type')).toEqual(TYPES);
    // A trait carries no payload: what is written there is no schema of the format's.
    expect(kindAt(PLACES, 'components', 'messageTraits', 'traced', 'payload', 'type')).toEqual(TEXT);
    // Nor is what a message or a channel says under a keyword of its own.
    expect(kindAt(PLACES, 'components', 'messages', 'Plain', 'x-meta', 'type')).toEqual(TEXT);
    expect(kindAt(PLACES, 'components', 'channels', 'shared', 'x-meta', 'type')).toEqual(TEXT);
    expect(kindAt(PLACES, 'components', 'channels', 'shared', 'x-meta', 'deep', 'payload', 'type')).toEqual(TEXT);
    expect(kindAt(PLACES, 'components', 'channels', 'shared', 'messages', 'ping', 'x-meta', 'type')).toEqual(TEXT);
  });

  it('is one of them under a schema format of the format’s own, and any text in another language', () => {
    const wrapped = ['components', 'messages', 'Wrapped', 'payload'];
    expect(kindAt(NOTE_SCHEMAS, ...wrapped, 'schema', 'type')).toEqual(TYPES);
    expect(kindAt(NOTE_SCHEMAS, ...wrapped, 'schema', 'properties', 'id', 'type')).toEqual(TYPES);
    // The schema format itself is no type.
    expect(kindAt(NOTE_SCHEMAS, ...wrapped, 'schemaFormat')).toEqual(TEXT);
    const foreign = ['components', 'messages', 'Foreign', 'payload'];
    expect(kindAt(NOTE_SCHEMAS, ...foreign, 'schema', 'type')).toEqual(TEXT);
    // JSON Schema's own name is of the format's dialect too.
    const draft = NOTE_SCHEMAS.replace(
      'application/vnd.apache.avro;version=1.9.0',
      'application/schema+yaml;version=draft-07',
    );
    expect(kindAt(draft, ...foreign, 'schema', 'type')).toEqual(TYPES);
    // What stands beside a wrapped schema is none of it; a schema format with no schema wraps none.
    expect(kindAt(PLACES, 'components', 'messages', 'Stray', 'payload', 'type')).toEqual(TEXT);
    expect(kindAt(PLACES, 'components', 'messages', 'Stray', 'payload', 'schema', 'type')).toEqual(TYPES);
    expect(kindAt(PLACES, 'components', 'messages', 'Unwrapped', 'payload', 'type')).toEqual(TYPES);
  });

  it('is asked of the type alone: a property named `type` is a field, and no other keyword is of the set', () => {
    const odd = [...SCHEMAS, 'Odd', 'properties'];
    expect(kindAt(PLACES, ...odd, 'type', 'type')).toEqual(TYPES);
    expect(kindAt(PLACES, ...odd, 'type', 'description')).toEqual(TEXT);
    const id = [...SCHEMAS, 'Note', 'properties', 'id'];
    expect(kindAt(NOTE_SCHEMAS, ...id, 'format')).toEqual(TEXT);
    expect(kindAt(NOTE_SCHEMAS, ...id, 'minimum')).toEqual(NUMBER);
    expect(kindAt(NOTE_SCHEMAS, ...SCHEMAS, 'Note', 'properties', 'pinned', 'default')).toEqual({
      kind: 'oneOf',
      values: ['true', 'false'],
    });
  });

  it('is any text under a keyword that holds no schema, and what the text writes where it writes no string', () => {
    expect(kindAt(PLACES, ...SCHEMAS, 'Odd', 'x-meta', 'type')).toEqual(TEXT);
    expect(kindAt(PLACES, ...SCHEMAS, 'Odd', 'type')).toEqual(NUMBER);
    // A word where a property's schema would stand, and a word where a schema would, are no schema's type.
    expect(kindAt(PLACES, ...SCHEMAS, 'Bad', 'properties', 'type')).toEqual(TEXT);
    expect(kindAt(PLACES, ...SCHEMAS, 'type')).toEqual(TEXT);
    // A section of the document's own that goes by the reusable schemas' name holds none.
    expect(kindAt(PLACES, 'schemas', 'Loose', 'type')).toEqual(TEXT);
  });
});

describe('a text typed for a value of a kind', () => {
  it('is refused for a number where the syntax reads it as anything else', () => {
    for (const typed of ['4', '-4', '0.5', '1e3']) expect(specValueRefuses(NUMBER, typed), typed).toBe(false);
    for (const typed of ['four', '4 5', '1.0.0', '4 # four', 'true', "'4'"]) {
      expect(specValueRefuses(NUMBER, typed), typed).toBe(true);
    }
  });

  it('is refused for no other kind: a text takes any, and a set is picked from', () => {
    expect(specValueRefuses(TEXT, '4 # four')).toBe(false);
    expect(specValueRefuses({ kind: 'oneOf', values: ['send', 'receive'] }, 'publish')).toBe(false);
  });
});
