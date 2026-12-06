/**
 * readAsyncApiDocument — the reader of an AsyncAPI 3 document: a part is
 * one only where the outline has its row, a reference inside the text
 * is followed and one to another file is not, what refers to a part is
 * said by the part that holds the reference, and a value's lines are
 * the file's own.
 */

import { buildAsyncApiOutline } from '@openheaders/ui/workbench/components/specs/asyncapi-outline';
import {
  type AsyncApiPart,
  type AsyncApiReading,
  readAsyncApiDocument,
} from '@openheaders/ui/workbench/components/specs/asyncapi-reading';
import { parseSpecDocument } from '@openheaders/ui/workbench/components/specs/spec-doc-path';
import { own } from '@openheaders/ui/workbench/components/specs/spec-doc-values';
import { findSpecOutlineSpan } from '@openheaders/ui/workbench/components/specs/spec-outline';
import { describe, expect, it } from 'vitest';
import { NOTE_TOPICS } from '../../__fixtures__/asyncapi-note-topics';

function read(text: string): AsyncApiReading | null {
  const doc = parseSpecDocument(text);
  const groups = buildAsyncApiOutline(text);
  if (doc === null || groups === null) throw new Error('the fixture does not parse');
  return readAsyncApiDocument(doc, text, groups);
}

function reading(): AsyncApiReading {
  const held = read(NOTE_TOPICS);
  if (held === null) throw new Error('the fixture has no reader');
  return held;
}

function partOf(held: AsyncApiReading, outlineKey: string): AsyncApiPart {
  const part = held.partOf(outlineKey);
  if (part === undefined) throw new Error(`no part goes by ${outlineKey}`);
  return part;
}

describe('the parts of an AsyncAPI document', () => {
  it('lists the entries of the three top sections, each by its row’s key and where it is written', () => {
    const held = reading();
    expect(held.servers).toEqual([
      { kind: 'servers', name: 'production', path: ['servers', 'production'], outlineKey: 'server:production' },
      { kind: 'servers', name: 'development', path: ['servers', 'development'], outlineKey: 'server:development' },
    ]);
    expect(held.channels.map((part) => part.outlineKey)).toEqual([
      'channel:noteEvents',
      'channel:noteCommands',
      'channel:noteReplies',
    ]);
    expect(held.operations.map((part) => [part.name, part.outlineKey])).toEqual([
      ['onNoteEvent', 'asyncOperation:onNoteEvent'],
      ['sendCreateNote', 'asyncOperation:sendCreateNote'],
    ]);
  });

  it('knows a channel’s message and a reusable part of any kind by key and by place', () => {
    const held = reading();
    expect(partOf(held, 'channel:noteCommands:message:createNote')).toEqual({
      kind: 'messages',
      name: 'createNote',
      path: ['channels', 'noteCommands', 'messages', 'createNote'],
      outlineKey: 'channel:noteCommands:message:createNote',
    });
    expect(held.partAt(['components', 'schemas', 'Note'])?.outlineKey).toBe('schema:Note');
    expect(held.partAt(['components', 'messages', 'NoteEvent'])?.outlineKey).toBe('message:NoteEvent');
    expect(held.partAt(['components', 'serverVariables', 'region'])).toEqual({
      kind: 'serverVariables',
      name: 'region',
      path: ['components', 'serverVariables', 'region'],
      outlineKey: 'component:serverVariables:region',
    });
    expect(held.partAt(['components', 'schemas', 'Gone'])).toBeUndefined();
    expect(held.partOf('components:schemas')).toBeUndefined();
  });

  it('gives a key only for a part the outline has a row for', () => {
    const text = NOTE_TOPICS.replace("$ref: '#/components/servers/local'", "$ref: '#/components/servers/gone'");
    const held = read(text);
    const groups = buildAsyncApiOutline(text);
    // The outline leaves out a server whose reference leads nowhere; so does the reader.
    expect(findSpecOutlineSpan(groups, 'server:development')).toBeNull();
    expect(held?.partOf('server:development')).toBeUndefined();
    expect(held?.servers.map((part) => part.name)).toEqual(['production']);
  });

  it('lists the reusable parts of a kind in the document’s order, and none for a kind it lacks', () => {
    const held = reading();
    expect(held.componentsOf('securitySchemes').map((part) => part.outlineKey)).toEqual([
      'component:securitySchemes:userPassword',
      'component:securitySchemes:clientCertificate',
    ]);
    expect(held.componentsOf('schemas').map((part) => part.name)).toEqual(['Note']);
    expect(held.componentsOf('replies')).toEqual([]);
    // The same part the key and the place lead to.
    expect(held.componentsOf('messages')[0]).toBe(held.partOf('message:NoteEvent'));
  });

  it('has no reader for a 2.x document, and none for a text that is not AsyncAPI', () => {
    expect(read('asyncapi: 2.6.0\ninfo:\n  title: Older\nchannels: {}\n')).toBeNull();
    const openapi = 'openapi: 3.1.0\ninfo:\n  title: Notes\n';
    const doc = parseSpecDocument(openapi);
    if (doc === null) throw new Error('the fixture does not parse');
    expect(readAsyncApiDocument(doc, openapi, [])).toBeNull();
  });
});

describe('what a part says', () => {
  it('follows a reference inside the text and says the first one it followed, as written', () => {
    const held = reading();
    const development = held.read(partOf(held, 'server:development'));
    expect(development).toEqual({
      value: { host: 'localhost:1883', protocol: 'mqtt' },
      path: ['components', 'servers', 'local'],
      ref: '#/components/servers/local',
    });
    const production = held.read(partOf(held, 'server:production'));
    expect(production.path).toEqual(['servers', 'production']);
    expect(production.ref).toBeUndefined();
  });

  it('keeps a reference to another file as written and reads nothing behind it', () => {
    const held = reading();
    const ping = held.read(partOf(held, 'channel:noteCommands:message:ping'));
    expect(held.follow(own(ping.value, 'payload'), [...ping.path, 'payload'])).toEqual({
      value: undefined,
      path: ['channels', 'noteCommands', 'messages', 'ping', 'payload'],
      ref: 'shared.yaml#/Ping',
    });
  });

  it('reads nothing behind a reference that leads nowhere, or that never ends', () => {
    const held = reading();
    expect(held.follow({ $ref: '#/components/schemas/Gone' }, ['x'])).toEqual({
      value: undefined,
      path: ['components', 'schemas', 'Gone'],
      ref: '#/components/schemas/Gone',
    });
    const loop = read(
      'asyncapi: 3.0.0\ninfo:\n  title: Loop\ncomponents:\n  schemas:\n    A:\n      $ref: "#/components/schemas/B"\n    B:\n      $ref: "#/components/schemas/A"\n',
    );
    if (loop === null) throw new Error('the fixture has no reader');
    expect(loop.read(partOf(loop, 'schema:A')).value).toBeUndefined();
  });

  it('lists a channel’s messages where the channel is written, through a reference too', () => {
    const text = `${NOTE_TOPICS.replace(
      "  noteReplies:\n    address: notes/replies\n    messages:\n      noteCreated:\n        payload:\n          $ref: '#/components/schemas/Note'\n",
      "  noteReplies:\n    $ref: '#/components/channels/replies'\n",
    )}  channels:\n    replies:\n      address: notes/replies\n      messages:\n        noteCreated:\n          payload:\n            type: object\n`;
    const held = read(text);
    if (held === null) throw new Error('the fixture has no reader');
    const channel = held.read(partOf(held, 'channel:noteReplies'));
    expect(held.messagesOf(channel)).toEqual([
      { name: 'noteCreated', path: ['components', 'channels', 'replies', 'messages', 'noteCreated'] },
    ]);
    // The message's row is under the channel that names the reusable one.
    expect(partOf(held, 'channel:noteReplies:message:noteCreated').path).toEqual([
      'components',
      'channels',
      'replies',
      'messages',
      'noteCreated',
    ]);
  });
});

describe('what refers to a part', () => {
  const names = (held: AsyncApiReading, outlineKey: string) =>
    held.usesOf(partOf(held, outlineKey)).map((use) => [use.name, use.part?.outlineKey]);

  it('says each part that holds a reference to it, once, and never the part itself', () => {
    const held = reading();
    expect(names(held, 'schema:Note')).toEqual([
      ['noteReplies', 'channel:noteReplies'],
      ['NoteEvent', 'message:NoteEvent'],
    ]);
    expect(names(held, 'component:servers:local')).toEqual([['development', 'server:development']]);
    expect(names(held, 'channel:noteCommands:message:createNote')).toEqual([
      ['sendCreateNote', 'asyncOperation:sendCreateNote'],
    ]);
    const twice = read(
      NOTE_TOPICS.replace(
        '        id:\n          type: integer\n',
        "        id:\n          type: integer\n        parent:\n          $ref: '#/components/schemas/Note'\n        copy:\n          $ref: '#/components/schemas/Note'\n",
      ),
    );
    if (twice === null) throw new Error('the fixture has no reader');
    expect(names(twice, 'schema:Note')).toEqual([
      ['noteReplies', 'channel:noteReplies'],
      ['NoteEvent', 'message:NoteEvent'],
    ]);
  });

  it('names a place that is no part by the section it is in', () => {
    const held = reading();
    expect(names(held, 'component:tags:notes')).toEqual([['info', undefined]]);
  });

  it('says nothing for a part nothing refers to, and counts a reference by where it leads, not by its last name', () => {
    const held = reading();
    expect(names(held, 'component:securitySchemes:clientCertificate')).toEqual([]);
    // `#/channels/noteEvents` names the channel; the message NoteEvent is named by the channel alone.
    expect(names(held, 'message:NoteEvent')).toEqual([['noteEvents', 'channel:noteEvents']]);
    expect(names(held, 'channel:noteEvents')).toEqual([['onNoteEvent', 'asyncOperation:onNoteEvent']]);
  });
});

describe('a value’s own lines of the file', () => {
  it('are the file’s text set against the value’s own margin, a comment kept', () => {
    const held = reading();
    expect(held.linesAt(['servers', 'production', 'bindings'])).toBe(
      'mqtt:\n  clientId: notes-client # as issued\n  keepAlive: 60',
    );
    expect(held.linesAt(['components', 'serverVariables', 'region', 'enum'])).toBe('[eu, us]');
  });

  it('are the file’s text in JSON too', () => {
    const json =
      '{\n  "asyncapi": "3.0.0",\n  "info": { "title": "T" },\n  "servers": {\n    "main": {\n      "host": "ws.openheaders.io",\n      "bindings": {\n        "ws": { "method": "GET" }\n      }\n    }\n  }\n}\n';
    const held = read(json);
    if (held === null) throw new Error('the fixture has no reader');
    expect(held.linesAt(['servers', 'main', 'bindings'])).toBe('{\n  "ws": { "method": "GET" }\n}');
  });

  it('are none for a place the text does not hold', () => {
    expect(reading().linesAt(['servers', 'production', 'gone'])).toBeUndefined();
  });
});
