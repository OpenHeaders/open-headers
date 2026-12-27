/**
 * readAsyncApiDocument — the reader of an AsyncAPI document, on a 3.x
 * text (a 2.x text's parts are `asyncapi-older-form`'s): a part is
 * one only where the outline has its row, a reference inside the text
 * is followed and one to another file is not, what refers to a part is
 * said by the part that holds the reference, and a value's lines are
 * the file's own.
 */

import { ASYNCAPI_NEWEST_RULE } from '@openheaders/core/asyncapi';
import { buildAsyncApiOutline } from '@openheaders/ui/workbench/components/specs/asyncapi-outline';
import { ASYNCAPI_COMPONENT_KINDS } from '@openheaders/ui/workbench/components/specs/asyncapi-part-keys';
import {
  type AsyncApiPart,
  type AsyncApiReading,
  readAsyncApiDocument,
} from '@openheaders/ui/workbench/components/specs/asyncapi-reading';
import { parseSpecDocument } from '@openheaders/ui/workbench/components/specs/spec-doc-path';
import { own } from '@openheaders/ui/workbench/components/specs/spec-doc-values';
import { findSpecOutlineSpan } from '@openheaders/ui/workbench/components/specs/spec-outline';
import { planSpecRemoval } from '@openheaders/ui/workbench/components/specs/spec-part-edits';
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

  it('lists the tags the document lists as its own, each by the name it says and where its item is written', () => {
    expect(reading().tags).toEqual([
      // One written as a reference goes by the name its reusable tag says.
      { kind: 'tags', name: 'notes', path: ['info', 'tags', '0'], outlineKey: 'tag:notes' },
      { kind: 'tags', name: 'presence', path: ['info', 'tags', '1'], outlineKey: 'tag:presence' },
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

  it('reads a text of any version by its rule, and has no reader for a text that is not AsyncAPI', () => {
    expect(reading().rule).toBe(ASYNCAPI_NEWEST_RULE);
    expect(read('asyncapi: 2.6.0\ninfo:\n  title: Older\nchannels: {}\n')?.rule.inChannels).toBe(true);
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
      refAt: ['servers', 'development', '$ref'],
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
      refAt: ['channels', 'noteCommands', 'messages', 'ping', 'payload', '$ref'],
    });
  });

  it('reads nothing behind a reference that leads nowhere, or that never ends', () => {
    const held = reading();
    expect(held.follow({ $ref: '#/components/schemas/Gone' }, ['x'])).toEqual({
      value: undefined,
      path: ['components', 'schemas', 'Gone'],
      ref: '#/components/schemas/Gone',
      refAt: ['x', '$ref'],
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

  it('names a place that is no part by the section it is in, and a tag the document lists as the part it is', () => {
    const docs = read(
      'asyncapi: 3.0.0\ninfo:\n  title: T\n  version: 1.0.0\n  externalDocs:\n    $ref: "#/components/externalDocs/guide"\ncomponents:\n  externalDocs:\n    guide:\n      url: https://openheaders.io/docs\n',
    );
    if (docs === null) throw new Error('the fixture has no reader');
    expect(names(docs, 'component:externalDocs:guide')).toEqual([['info', undefined]]);
    const held = reading();
    expect(names(held, 'component:tags:notes')).toEqual([['notes', 'tag:notes']]);
  });

  it('says nothing for a part nothing refers to, and counts a reference by where it leads, not by its last name', () => {
    const held = reading();
    expect(names(held, 'component:securitySchemes:clientCertificate')).toEqual([]);
    // `#/channels/noteEvents` names the channel; the message NoteEvent is named by the channel alone.
    expect(names(held, 'message:NoteEvent')).toEqual([['noteEvents', 'channel:noteEvents']]);
    expect(names(held, 'channel:noteEvents')).toEqual([['onNoteEvent', 'asyncOperation:onNoteEvent']]);
  });
});

describe('what refers to a part or to anything under it', () => {
  const names = (held: AsyncApiReading, outlineKey: string) =>
    held.usesUnder(partOf(held, outlineKey)).map((use) => [use.name, use.part?.outlineKey]);
  const INTO = [
    'asyncapi: 3.0.0',
    'info:',
    '  title: T',
    '  version: 1.0.0',
    'channels:',
    '  note:',
    '    address: note',
    '  notes:',
    '    address: notes',
    '    messages:',
    '      created:',
    '        payload:',
    '          type: object',
    '          properties:',
    '            again:',
    "              $ref: '#/channels/notes/messages/created/payload'",
    'operations:',
    '  onCreated:',
    '    action: receive',
    '    channel:',
    "      $ref: '#/channels/elsewhere'",
    '    messages:',
    "      - $ref: '#/channels/notes/messages/created'",
    '',
  ].join('\n');

  it('says a part that names only what the part holds, which the part’s own uses do not', () => {
    const held = read(INTO);
    if (held === null) throw new Error('the text has no reader');
    expect(held.usesOf(partOf(held, 'channel:notes'))).toEqual([]);
    expect(names(held, 'channel:notes')).toEqual([['onCreated', 'asyncOperation:onCreated']]);
  });

  it('says each part once, whatever it names of the part, and never the part itself', () => {
    const held = reading();
    // The operation names the channel and one of its messages.
    expect(names(held, 'channel:noteCommands')).toEqual([['sendCreateNote', 'asyncOperation:sendCreateNote']]);
    expect(names(held, 'channel:noteReplies')).toEqual([['sendCreateNote', 'asyncOperation:sendCreateNote']]);
    expect(names(held, 'schema:Note')).toEqual([
      ['noteReplies', 'channel:noteReplies'],
      ['NoteEvent', 'message:NoteEvent'],
    ]);
    expect(names(held, 'component:tags:notes')).toEqual([['notes', 'tag:notes']]);
  });

  it('says nothing for a part nothing refers to, nor for one whose name another part’s name starts with', () => {
    const held = reading();
    expect(names(held, 'component:securitySchemes:clientCertificate')).toEqual([]);
    const into = read(INTO);
    if (into === null) throw new Error('the text has no reader');
    expect(names(into, 'channel:note')).toEqual([]);
  });

  it('says some part exactly where the part’s lines gone would leave a reference to it or into it', () => {
    const held = reading();
    const groups = buildAsyncApiOutline(NOTE_TOPICS) ?? [];
    const parts = [
      ...held.servers,
      ...held.channels,
      ...held.operations,
      ...ASYNCAPI_COMPONENT_KINDS.flatMap((kind) => held.componentsOf(kind)),
    ];
    expect(parts).toHaveLength(16);
    const referred: string[] = [];
    for (const part of parts) {
      const plan = planSpecRemoval(NOTE_TOPICS, 'asyncapi', 'yaml', groups, part.outlineKey);
      if (plan === null) throw new Error(`no plan for ${part.outlineKey}`);
      const left = NOTE_TOPICS.slice(0, plan.offset) + NOTE_TOPICS.slice(plan.end);
      const place = `#/${part.path.join('/')}`;
      const leftBehind = left.includes(`$ref: '${place}'`) || left.includes(`$ref: '${place}/`);
      expect([part.outlineKey, held.usesUnder(part).length > 0]).toEqual([part.outlineKey, leftBehind]);
      if (leftBehind) referred.push(part.outlineKey);
    }
    expect(referred).toHaveLength(12);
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
