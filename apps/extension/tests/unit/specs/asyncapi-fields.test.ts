/**
 * AsyncAPI's fields — what a part of an AsyncAPI 3 text can say and
 * does not yet, and what writing one does to the text.
 *
 * Pins the contract: a part lists the fields of its kind it lacks, in
 * the order its object lists them, by the document's own keyword; a
 * part written as a reference, and a binding, list none; a security
 * scheme lists what its type says; a field that lists other parts is
 * not listed, and one that names a single part — the channel a reply
 * is on, as an operation's — is written naming the document's last
 * channel. A field is written as its part's last lines with its
 * first value selected, takes after the document as a scaffolded part
 * does, and leaves no problem; the part then lacks it no more and its
 * card reads it. A field the part says already, one its kind does not
 * say, a part written as a reference and a text the page does not
 * write get no plan. A text whose parts say every field draws from the
 * built-in rules what it drew before, run through the real engine.
 *
 * A schema lists its description, what its type takes and whether it is
 * deprecated, in the order its card reads them — a reusable schema, and
 * any schema of the format's own dialect written inside one or inside a
 * message, asked by where it is written: a property, an array's items.
 * A keyword is first written as a value of the schema's type, as its
 * schema's last lines. None is listed through a reference, beside a
 * schema format, for a schema in another language, nor where the text
 * takes no line more — in flow style, in JSON.
 *
 * A field that is one plain value on its keyword's line, of no set,
 * says so: a title, a version, a host. One written over lines of its
 * own, one of a set and a schema's keyword do not. Such a field is
 * written saying the text a page had typed for it, quoted where the
 * text needs it, in the place of its first text.
 */

import { ASYNCAPI_NAMED_COMPONENT_KINDS, type AsyncApiNamedComponentKind } from '@openheaders/core/asyncapi';
import { readSpecProblems } from '@openheaders/core/spec-problems';
import { lintSpecText } from '@openheaders/spec-rules/engine/lint';
import { asyncApiLackedFields } from '@openheaders/ui/workbench/components/specs/asyncapi-fields';
import { ASYNCAPI_COMPONENT_KINDS } from '@openheaders/ui/workbench/components/specs/asyncapi-part-keys';
import type { AsyncApiReading } from '@openheaders/ui/workbench/components/specs/asyncapi-reading';
import { buildSpecCardOf, readSpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import { planSpecInsertion } from '@openheaders/ui/workbench/components/specs/spec-outline-insert';
import { planSpecField } from '@openheaders/ui/workbench/components/specs/spec-part-edits';
import {
  specFieldSaysValue,
  specFieldsAt,
  specPartFields,
} from '@openheaders/ui/workbench/components/specs/spec-part-fields';
import {
  ASYNCAPI_30_MQTT_SCAFFOLD,
  ASYNCAPI_30_WEBSOCKET_SCAFFOLD,
} from '@openheaders/ui/workbench/components/specs/spec-scaffold';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { describe, expect, it } from 'vitest';
import { NOTE_SCHEMAS } from '../../__fixtures__/asyncapi-note-schemas';
import { NOTE_TOPICS } from '../../__fixtures__/asyncapi-note-topics';

const BARE = 'asyncapi: 3.0.0\ninfo:\n  title: Bare\n  version: 1.0.0\n';

function sourceOf(text: string) {
  const groups = buildSpecOutlineGroups(text, 'asyncapi');
  if (groups === null) throw new Error('the text has no outline');
  return readSpecCardSource(text, 'asyncapi', groups);
}

function readingOf(text: string): AsyncApiReading {
  const { document } = sourceOf(text);
  if (document?.format !== 'asyncapi') throw new Error('the text has no reader');
  return document.reading;
}

/** The keywords the part with this outline key lacks, as the page asks for them. */
const lacked = (text: string, outlineKey: string): string[] =>
  specPartFields(sourceOf(text), outlineKey).map((field) => field.keyword);

/** The outline keys of every part the page has a row for. */
function partKeys(text: string): string[] {
  const reading = readingOf(text);
  return [
    ...reading.servers,
    ...reading.channels,
    ...reading.operations,
    ...ASYNCAPI_COMPONENT_KINDS.flatMap((kind) => reading.componentsOf(kind)),
  ].map((part) => part.outlineKey);
}

function planOf(text: string, outlineKey: string, keyword: string) {
  const field = specPartFields(sourceOf(text), outlineKey).find((known) => known.keyword === keyword);
  if (field === undefined) throw new Error(`${outlineKey} does not lack ${keyword}`);
  return planSpecField(text, 'asyncapi', 'yaml', field);
}

function write(text: string, outlineKey: string, keyword: string): string {
  const plan = planOf(text, outlineKey, keyword);
  expect(plan, `${outlineKey} ${keyword}`).not.toBeNull();
  if (plan === null) return text;
  return text.slice(0, plan.offset) + plan.text + text.slice(plan.offset);
}

/** The lines a field's press writes, and what of them ends up selected. */
function written(text: string, outlineKey: string, keyword: string): { lines: string; selected: string } | null {
  const plan = planOf(text, outlineKey, keyword);
  if (plan === null) return null;
  const next = text.slice(0, plan.offset) + plan.text + text.slice(plan.offset);
  return { lines: plan.text, selected: next.slice(plan.selectionStart, plan.selectionEnd) };
}

/** A text with one more reusable part of a kind, as its Add writes it. */
function withPart(start: string, section: AsyncApiNamedComponentKind): string {
  const plan = planSpecInsertion(start, { kind: 'asyncComponent', section });
  if (plan === null) throw new Error(`no ${section}`);
  return start.slice(0, plan.offset) + plan.text + start.slice(plan.offset);
}

/** A text with every field each of its parts lacks written into it, one after another, each read anew. */
function filled(text: string): string {
  let doc = text;
  for (const key of partKeys(text)) {
    for (let keyword = lacked(doc, key)[0]; keyword !== undefined; keyword = lacked(doc, key)[0]) {
      doc = write(doc, key, keyword);
    }
    expect(lacked(doc, key)).toEqual([]);
  }
  return doc;
}

/** A text whose parts each lack a field that names other parts: a channel, an operation on it, a message, a reply. */
const LONE = `${BARE}channels:\n  notes:\n    address: notes\noperations:\n  send:\n    action: send\n    channel:\n      $ref: '#/channels/notes'\ncomponents:\n  messages:\n    Plain:\n      payload:\n        type: object\n  replies:\n    back:\n      address:\n        location: $message.header#/replyTo\n`;

/** The types a security scheme says more for than its description. */
const SCHEME_TYPES = ['apiKey', 'httpApiKey', 'http', 'oauth2', 'openIdConnect'];

/** A text with one security scheme that says its type alone. */
const scheme = (type: string) => `${BARE}components:\n  securitySchemes:\n    only:\n      type: ${type}\n`;

describe('what a part of an AsyncAPI 3 text can say and does not yet', () => {
  it('is listed by the document’s own keywords, in the order the part’s object lists them', () => {
    expect(lacked(ASYNCAPI_30_WEBSOCKET_SCAFFOLD, 'server:production')).toEqual([
      'protocolVersion',
      'pathname',
      'title',
      'summary',
      'variables',
      'security',
      'tags',
      'externalDocs',
      'bindings',
    ]);
    expect(lacked(NOTE_TOPICS, 'channel:noteCommands')).toEqual([
      'title',
      'summary',
      'description',
      'parameters',
      'tags',
      'externalDocs',
      'bindings',
    ]);
    expect(lacked(NOTE_TOPICS, 'asyncOperation:onNoteEvent')).toEqual([
      'title',
      'description',
      'security',
      'tags',
      'externalDocs',
      'bindings',
      'reply',
    ]);
    expect(lacked(NOTE_TOPICS, 'message:NoteEvent')).toEqual([
      'name',
      'summary',
      'description',
      'tags',
      'externalDocs',
      'bindings',
    ]);
    expect(lacked(NOTE_TOPICS, 'schema:Note')).toEqual(['description', 'deprecated']);
    expect(lacked(NOTE_TOPICS, 'component:serverVariables:region')).toEqual(['description', 'examples']);
    expect(lacked(NOTE_TOPICS, 'component:parameters:noteId')).toEqual(['enum', 'default', 'examples']);
    expect(lacked(NOTE_TOPICS, 'component:tags:notes')).toEqual(['externalDocs']);
    // A server that says its host alone lists every other field a server has.
    const little = `${BARE}servers:\n  only:\n    host: a.openheaders.io\n`;
    expect(lacked(little, 'server:only')).toEqual([
      'protocol',
      'protocolVersion',
      'pathname',
      'description',
      'title',
      'summary',
      'variables',
      'security',
      'tags',
      'externalDocs',
      'bindings',
    ]);
  });

  it('lists nothing for a part written as a reference, a part that says it all, and a binding', () => {
    expect(lacked(NOTE_TOPICS, 'server:development')).toEqual([]);
    expect(lacked(withPart(BARE, 'externalDocs'), 'component:externalDocs:newExternalDocs')).toEqual([]);
    expect(lacked(withPart(BARE, 'serverBindings'), 'component:serverBindings:newServerBinding')).toEqual([]);
    // A group is no part, and neither is a key the text does not hold.
    expect(lacked(NOTE_TOPICS, 'servers')).toEqual([]);
    expect(lacked(NOTE_TOPICS, 'server:nowhere')).toEqual([]);
  });

  it('lists for a security scheme what its type says, beside its description', () => {
    const says = (type: string) => lacked(scheme(type), 'component:securitySchemes:only');
    expect(says('userPassword')).toEqual(['description']);
    expect(says('X509')).toEqual(['description']);
    expect(says('apiKey')).toEqual(['description', 'in']);
    expect(says('httpApiKey')).toEqual(['description', 'name', 'in']);
    expect(says('http')).toEqual(['description', 'scheme', 'bearerFormat']);
    expect(says('oauth2')).toEqual(['description', 'flows', 'scopes']);
    expect(says('openIdConnect')).toEqual(['description', 'openIdConnectUrl', 'scopes']);
    // A type that is an object's own word says no more than any scheme.
    expect(says('constructor')).toEqual(['description']);
  });

  it('never lists a field that lists other parts, nor a message’s examples', () => {
    // Each of these parts lacks the fields named after it, and lists none of them.
    const never: [string, string[]][] = [
      ['channel:notes', ['servers']],
      ['asyncOperation:send', ['messages', 'traits']],
      ['message:Plain', ['examples', 'traits']],
      ['component:replies:back', ['messages']],
    ];
    for (const [key, picks] of never) {
      const listed = lacked(LONE, key);
      expect(listed.filter((keyword) => picks.includes(keyword))).toEqual([]);
    }
    expect(lacked(LONE, 'channel:notes')).toContain('title');
  });

  it('lists the channel a reusable reply is on, the one part it names, where it says none', () => {
    expect(lacked(LONE, 'component:replies:back')).toEqual(['channel']);
    expect(lacked(withPart(BARE, 'replies'), 'component:replies:newReply')).toEqual(['channel']);
    const said = write(LONE, 'component:replies:back', 'channel');
    expect(lacked(said, 'component:replies:back')).toEqual([]);
  });
});

describe('what a tag the document lists as its own can say and does not yet', () => {
  it('is what a reusable tag says, in a text of either form, and nothing where it is written as a reference', () => {
    expect(lacked(ASYNCAPI_30_WEBSOCKET_SCAFFOLD, 'tag:notes')).toEqual(['externalDocs']);
    const bare = `${BARE}  tags:\n    - name: notes\n`;
    expect(lacked(bare, 'tag:notes')).toEqual(['description', 'externalDocs']);
    expect(written(bare, 'tag:notes', 'description')).toEqual({
      lines: '      description: Tag description\n',
      selected: 'Tag description',
    });
    const older = 'asyncapi: 2.6.0\ninfo:\n  title: T\n  version: 1.0.0\nchannels: {}\ntags:\n  - name: notes\n';
    expect(lacked(older, 'tag:notes')).toEqual(['description', 'externalDocs']);
    expect(write(older, 'tag:notes', 'externalDocs')).toBe(
      `${older}    externalDocs:\n      url: https://openheaders.com/docs\n`,
    );
    // One that says no name takes one, a word of its own: no key names it.
    const nameless = `${BARE}  tags:\n    - description: Says no name\n`;
    expect(written(nameless, 'tag:0', 'name')).toEqual({ lines: '      name: newTag\n', selected: 'newTag' });
    expect(lacked(NOTE_TOPICS, 'tag:notes')).toEqual([]);
  });
});

describe('a field written into its part', () => {
  it('lands as the part’s last lines, before the blank line that follows the part, its value selected', () => {
    const text = ASYNCAPI_30_WEBSOCKET_SCAFFOLD;
    const next = write(text, 'server:production', 'title');
    const at = next.indexOf('    title: Server title\n');
    expect(at).toBeGreaterThan(-1);
    // The part's own lines stand before it, the next server's after.
    expect(next.indexOf('  production:\n')).toBeLessThan(at);
    expect(next.indexOf('  development:\n')).toBeGreaterThan(at);
    expect(next.replace('    title: Server title\n', '')).toBe(text);
    expect(written(text, 'server:production', 'title')).toEqual({
      lines: '    title: Server title\n',
      selected: 'Server title',
    });
    // The last part of a section is followed by the blank line before the next section.
    const last = write(text, 'server:development', 'summary');
    expect(last).toContain('    summary: Server summary\n\nchannels:\n');
  });

  it('is indented as its part’s own lines are, a reusable part’s two deeper', () => {
    expect(written(NOTE_TOPICS, 'schema:Note', 'description')?.lines).toBe('      description: Schema description\n');
    expect(written(NOTE_TOPICS, 'message:NoteEvent', 'tags')).toEqual({
      lines: '      tags:\n        - name: newTag\n',
      selected: 'newTag',
    });
    expect(written(NOTE_TOPICS, 'asyncOperation:onNoteEvent', 'reply')).toEqual({
      lines: '    reply:\n      address:\n        location: $message.header#/replyTo\n',
      selected: '$message.header#/replyTo',
    });
  });

  it('is the last line of a text that ends with its part, with or without a final line break', () => {
    const text = `${BARE}servers:\n  only:\n    host: a.openheaders.io\n    protocol: ws`;
    expect(write(text, 'server:only', 'pathname')).toBe(`${text}\n    pathname: /v1\n`);
    expect(write(`${text}\n`, 'server:only', 'pathname')).toBe(`${text}\n    pathname: /v1\n`);
  });

  it('takes after the document as a scaffolded part does: its protocol’s bindings, its channels’ form of address', () => {
    expect(written(ASYNCAPI_30_MQTT_SCAFFOLD, 'channel:presence', 'bindings')).toEqual({
      lines: '    bindings:\n      mqtt: {}\n',
      selected: 'mqtt',
    });
    expect(written(ASYNCAPI_30_WEBSOCKET_SCAFFOLD, 'channel:presence', 'bindings')?.lines).toContain('      ws: {}\n');
    // A last server written as a reference says no protocol of its own.
    expect(written(NOTE_TOPICS, 'channel:noteCommands', 'bindings')?.lines).toContain('      ws: {}\n');
    const unsaid = `${BARE}servers:\n  first:\n    host: a.openheaders.io\n    protocol: kafka\n  second:\n    host: b.openheaders.io\n`;
    // The last server is the one that lacks it, so the document says none to take after.
    expect(written(unsaid, 'server:second', 'protocol')?.lines).toBe('    protocol: ws\n');
    const paths = `${BARE}channels:\n  one:\n    address: /one\n  two:\n    messages:\n      m:\n        payload:\n          type: object\n`;
    expect(written(paths, 'channel:two', 'address')?.lines).toBe('    address: new/channel\n');
    const pathLast = `${BARE}channels:\n  two:\n    messages:\n      m:\n        payload:\n          type: object\n  one:\n    address: /one\n`;
    expect(written(pathLast, 'channel:two', 'address')?.lines).toBe('    address: /new-channel\n');
    const noChannel = `${BARE}channels:\n  notes:\n    address: notes\noperations:\n  send:\n    action: send\n`;
    expect(written(noChannel, 'asyncOperation:send', 'channel')).toEqual({
      lines: "    channel:\n      $ref: '#/channels/notes'\n",
      selected: "'#/channels/notes'",
    });
    // A reusable reply's channel is written as an operation's is: a reference to the document's last.
    expect(written(LONE, 'component:replies:back', 'channel')).toEqual({
      lines: "      channel:\n        $ref: '#/channels/notes'\n",
      selected: "'#/channels/notes'",
    });
  });

  it('names a message and a tag as the part is named, quoted where the text needs it', () => {
    expect(written(NOTE_TOPICS, 'message:NoteEvent', 'name')).toEqual({
      lines: '      name: NoteEvent\n',
      selected: 'NoteEvent',
    });
    const odd = `${BARE}components:\n  tags:\n    'on: off':\n      description: A tag\n`;
    expect(written(odd, 'component:tags:on: off', 'name')?.lines).toBe("      name: 'on: off'\n");
  });

  it('written alone into every part of the starters and of a fuller text, leaves no problem and is read by the card', () => {
    let count = 0;
    for (const text of [ASYNCAPI_30_WEBSOCKET_SCAFFOLD, ASYNCAPI_30_MQTT_SCAFFOLD, NOTE_TOPICS]) {
      const before = sourceOf(text);
      const problems = readSpecProblems(text, 'asyncapi');
      for (const key of partKeys(text)) {
        for (const keyword of lacked(text, key)) {
          const next = write(text, key, keyword);
          const said = `${key} ${keyword}`;
          expect(readSpecProblems(next, 'asyncapi'), said).toEqual(problems);
          expect(lacked(next, key), said).not.toContain(keyword);
          expect(partKeys(next), said).toEqual(partKeys(text));
          expect(buildSpecCardOf(sourceOf(next), key), said).not.toEqual(buildSpecCardOf(before, key));
          count += 1;
        }
      }
    }
    expect(count).toBe(216);
  });

  it('written one after another until a part lacks nothing, leaves no problem', () => {
    const schemes = SCHEME_TYPES.map(scheme);
    for (const text of [ASYNCAPI_30_MQTT_SCAFFOLD, NOTE_TOPICS, withPart(BARE, 'messageTraits'), ...schemes]) {
      const doc = filled(text);
      expect(readSpecProblems(doc, 'asyncapi')).toEqual(readSpecProblems(text, 'asyncapi'));
      expect(partKeys(doc)).toEqual(partKeys(text));
    }
  });
});

describe('a text whose parts say every field, and the built-in rules', () => {
  const findings = async (text: string): Promise<string[]> =>
    (await lintSpecText(text, 'asyncapi', null)).findings.map(
      (finding) => `${finding.grade} ${finding.rule}: ${finding.message}`,
    );

  it.each([
    ['WebSocket', ASYNCAPI_30_WEBSOCKET_SCAFFOLD],
    ['MQTT', ASYNCAPI_30_MQTT_SCAFFOLD],
  ])('the %s starter draws what it drew before and nothing else', async (_kind, starter) => {
    const doc = filled(starter);
    expect(doc).not.toBe(starter);
    expect(await findings(doc)).toEqual(await findings(starter));
  });

  it('a reusable part of every kind, as its Add writes it, draws nothing more once it says every field', async () => {
    const text = ASYNCAPI_NAMED_COMPONENT_KINDS.reduce(withPart, ASYNCAPI_30_MQTT_SCAFFOLD);
    expect(await findings(filled(text))).toEqual(await findings(text));
  });

  it.each(SCHEME_TYPES)('a security scheme of type %s that says every field draws no error', async (type) => {
    const said = await findings(filled(scheme(type)));
    expect(said.filter((finding) => finding.startsWith('error'))).toEqual([]);
  });
});

/** A text whose one reusable schema is written as given, two spaces in from its name. */
const only = (...lines: string[]) =>
  `${BARE}components:\n  schemas:\n    Only:\n${lines.map((line) => `      ${line}\n`).join('')}`;
const ONLY = ['components', 'schemas', 'Only'];
/** Where the properties of the schemas fixture's `Note` are written. */
const NOTE = ['components', 'schemas', 'Note', 'properties'];
/** Where the fixture's messages write a payload in place. */
const CREATED = ['channels', 'notes', 'messages', 'created', 'payload'];
const WRAPPED = ['components', 'messages', 'Wrapped', 'payload'];
const FOREIGN = ['components', 'messages', 'Foreign', 'payload'];

/** What a schema of each type takes, in the order its card reads it. */
const OF_STRING = ['format', 'const', 'default', 'enum', 'minLength', 'maxLength', 'pattern', 'examples'];
const OF_NUMBER = ['format', 'const', 'default', 'enum', 'minimum', 'maximum', 'examples'];
const OF_TRUTH = ['const', 'default', 'enum', 'examples'];
/** What a schema lists: its description, what its type takes, whether it is deprecated. */
const around = (typed: string[]) => ['description', ...typed, 'deprecated'];

/** The keywords what is written at a place lacks, as the page asks for them. */
/** What a message that says its payload alone can also say, in the order its object lists them. */
const MESSAGE_LACKS = [
  'headers',
  'correlationId',
  'contentType',
  'name',
  'title',
  'summary',
  'description',
  'tags',
  'externalDocs',
  'bindings',
];

const lackedAt = (text: string, ...at: string[]): string[] =>
  specFieldsAt(sourceOf(text), at).map((field) => field.keyword);

const planAt = (text: string, at: readonly string[], keyword: string) =>
  planSpecField(text, 'asyncapi', 'yaml', { path: at, keyword });

function writeAt(text: string, at: readonly string[], keyword: string): string {
  const plan = planAt(text, at, keyword);
  expect(plan, `${at.join('/')} ${keyword}`).not.toBeNull();
  if (plan === null) return text;
  return text.slice(0, plan.offset) + plan.text + text.slice(plan.offset);
}

/** The lines a keyword's press writes at a place, and what of them ends up selected. */
function writtenAt(text: string, at: readonly string[], keyword: string): { lines: string; selected: string } | null {
  const plan = planAt(text, at, keyword);
  if (plan === null) return null;
  const next = text.slice(0, plan.offset) + plan.text + text.slice(plan.offset);
  return { lines: plan.text, selected: next.slice(plan.selectionStart, plan.selectionEnd) };
}

/** A text with every keyword what is written at a place lacks written into it, one after another, each read anew. */
function filledAt(text: string, ...at: string[]): string {
  let doc = text;
  for (let keyword = lackedAt(doc, ...at)[0]; keyword !== undefined; keyword = lackedAt(doc, ...at)[0]) {
    doc = writeAt(doc, at, keyword);
  }
  return doc;
}

/** Every place a card of the text says a field of its is written at, with the row the card is of. */
function fieldPlaces(text: string): { key: string; at: readonly string[] }[] {
  const source = sourceOf(text);
  return partKeys(text).flatMap((key) =>
    (buildSpecCardOf(source, key)?.sections ?? []).flatMap((section) =>
      // A message a part writes in place says its payload's fields in a section of its own.
      (section.kind === 'parts' ? section.sections : [section]).flatMap((said) =>
        said.kind === 'fields'
          ? said.fields.flatMap((field) => (field.at !== undefined ? [{ key, at: field.at }] : []))
          : [],
      ),
    ),
  );
}

describe('what a schema can say and does not yet, by the type it says', () => {
  const says = (...lines: string[]) => lacked(only(...lines), 'schema:Only');

  it('is its description, what its type takes, and whether it is deprecated', () => {
    expect(says('type: string')).toEqual(around(OF_STRING));
    expect(says('type: integer')).toEqual(around(OF_NUMBER));
    expect(says('type: number')).toEqual(around(OF_NUMBER));
    expect(says('type: boolean')).toEqual(around(OF_TRUTH));
    // An array that says nothing of its items takes what they are; an object's properties are no field's press.
    expect(says('type: array')).toEqual(around(['items']));
    expect(says('type: object')).toEqual(around([]));
    expect(says("type: 'null'")).toEqual(around([]));
  });

  it('takes no keyword of a type for a type that is none of the dialect’s, nor for a list of types', () => {
    expect(says('type: text')).toEqual(around([]));
    // A type that is an object's own word is no type.
    expect(says('type: constructor')).toEqual(around([]));
    expect(says("type: [string, 'null']")).toEqual(around([]));
  });

  it('lists a type first for a schema that says none, and none for one made of other schemas', () => {
    expect(says('enum: [a]')).toEqual(['type', 'description', 'deprecated']);
    expect(lacked(NOTE_SCHEMAS, 'schema:Implied')).toEqual(['type', 'description', 'deprecated']);
    for (const composer of ['allOf', 'anyOf', 'oneOf']) {
      expect(says(`${composer}:`, '  - type: string'), composer).toEqual(around([]));
    }
    expect(says('not:', '  type: string')).toEqual(around([]));
    expect(says('if:', '  type: string')).toEqual(around([]));
    // One that says a type beside what it is made of takes what that type does.
    expect(says('type: boolean', 'allOf:', '  - default: true')).toEqual(around(OF_TRUTH));
  });

  it('lists only what the schema does not say', () => {
    expect(lacked(NOTE_SCHEMAS, 'schema:Count')).toEqual([
      'description',
      'format',
      'const',
      'default',
      'enum',
      'examples',
      'deprecated',
    ]);
    expect(lacked(NOTE_SCHEMAS, 'schema:Names')).toEqual(around([]));
    expect(lacked(NOTE_SCHEMAS, 'schema:Note')).toEqual(around([]));
    expect(says('type: boolean', 'description: A flag', 'deprecated: false')).toEqual(OF_TRUTH);
  });

  it('lists none for a schema written as a reference, and none beside a schema format', () => {
    expect(lacked(NOTE_SCHEMAS, 'schema:Alias')).toEqual([]);
    const wrapped = only('schemaFormat: application/vnd.aai.asyncapi+json;version=3.0.0', 'schema:', '  type: string');
    // What stands beside a schema format is no schema; the one it wraps is, where the format is the dialect's.
    expect(lacked(wrapped, 'schema:Only')).toEqual([]);
    expect(lackedAt(wrapped, ...ONLY, 'schema')).toEqual(around(OF_STRING));
    // A schema format that wraps nothing is a word beside the schema's own: the schema is the place itself.
    const alone = only('schemaFormat: application/vnd.aai.asyncapi+json;version=3.0.0', 'type: string');
    expect(lacked(alone, 'schema:Only')).toEqual(around(OF_STRING));
    expect(planAt(alone, ONLY, 'format')).not.toBeNull();
    expect(lackedAt(NOTE_SCHEMAS, ...WRAPPED)).toEqual([]);
    expect(lackedAt(NOTE_SCHEMAS, ...WRAPPED, 'schema')).toEqual(around([]));
    // A schema in another language says its own keywords.
    expect(lackedAt(NOTE_SCHEMAS, ...FOREIGN)).toEqual([]);
    expect(lackedAt(NOTE_SCHEMAS, ...FOREIGN, 'schema')).toEqual([]);
    const avro = only('schemaFormat: application/vnd.apache.avro;version=1.9.0', 'schema:', '  type: string');
    expect(lackedAt(avro, ...ONLY, 'schema')).toEqual([]);
  });

  it.each([
    ['string', OF_STRING],
    ['integer', OF_NUMBER],
    ['number', OF_NUMBER],
    ['boolean', OF_TRUTH],
  ])('lists what a %s takes in the order its card then reads it', (type, typed) => {
    const doc = filledAt(only(`type: ${type}`), ...ONLY);
    expect(lacked(doc, 'schema:Only')).toEqual([]);
    const read = buildSpecCardOf(sourceOf(doc), 'schema:Only');
    expect(read?.lineFields?.map((field) => field.name)).toEqual(['type', ...typed]);
    expect(read).toMatchObject({ description: 'Schema description', deprecated: true });
  });
});

describe('what a field of a schema can say and does not yet', () => {
  it('is asked by where the field is written, and is what a schema of its type takes', () => {
    expect(lackedAt(NOTE_SCHEMAS, ...NOTE, 'id')).toEqual([
      'description',
      'const',
      'default',
      'enum',
      'maximum',
      'examples',
      'deprecated',
    ]);
    expect(lackedAt(NOTE_SCHEMAS, ...NOTE, 'state')).toEqual([
      'description',
      'format',
      'const',
      'minLength',
      'maxLength',
      'pattern',
      'examples',
      'deprecated',
    ]);
    expect(lackedAt(NOTE_SCHEMAS, ...NOTE, 'pinned')).toEqual([
      'description',
      'const',
      'enum',
      'examples',
      'deprecated',
    ]);
    // An array that says its items takes none of them; the items are a schema of their own.
    expect(lackedAt(NOTE_SCHEMAS, ...NOTE, 'tags')).toEqual(around([]));
    expect(lackedAt(NOTE_SCHEMAS, ...NOTE, 'tags', 'items')).toEqual(around(OF_STRING));
    expect(lackedAt(NOTE_SCHEMAS, ...NOTE, 'either')).toEqual(around([]));
    expect(lackedAt(NOTE_SCHEMAS, ...NOTE, 'many')).toEqual(around([]));
  });

  it('is asked the same of a schema a message writes in place, and of a part of a composition', () => {
    expect(lackedAt(NOTE_SCHEMAS, ...CREATED, 'properties', 'title')).toEqual([
      'description',
      'format',
      'const',
      'default',
      'enum',
      'minLength',
      'pattern',
      'examples',
      'deprecated',
    ]);
    expect(lackedAt(NOTE_SCHEMAS, ...WRAPPED, 'schema', 'properties', 'id')).toEqual(around(OF_NUMBER));
    const extra = ['components', 'schemas', 'Both', 'allOf', '1', 'properties', 'extra'];
    expect(lackedAt(NOTE_SCHEMAS, ...extra)).toEqual(around(OF_TRUTH));
  });

  it('is none for a field written as a reference, and at a place that holds no schema', () => {
    expect(lackedAt(NOTE_SCHEMAS, ...NOTE, 'owner')).toEqual([]);
    // The map of a schema's properties is no schema, nor is the list of the names it requires.
    expect(lackedAt(NOTE_SCHEMAS, ...NOTE)).toEqual([]);
    expect(lackedAt(NOTE_SCHEMAS, 'components', 'schemas', 'Note', 'required')).toEqual([]);
    expect(lackedAt(NOTE_SCHEMAS, 'info')).toEqual([]);
    expect(lackedAt(NOTE_SCHEMAS, ...NOTE, 'nowhere')).toEqual([]);
    // A message a channel writes in place is no schema: it is listed with what a message says, its payload
    // with what a schema does.
    expect(lackedAt(NOTE_SCHEMAS, 'channels', 'notes', 'messages', 'created')).toEqual(MESSAGE_LACKS);
    expect(lackedAt(NOTE_SCHEMAS, ...CREATED)).toEqual(around([]));
  });

  it('is none where the text takes no line more: a field, a schema or a part in flow style, a text in JSON', () => {
    expect(lackedAt(NOTE_SCHEMAS, ...NOTE, 'loose')).toEqual([]);
    expect(lacked(`${BARE}components:\n  schemas:\n    Only: { type: string }\n`, 'schema:Only')).toEqual([]);
    expect(lacked(`${BARE}servers:\n  only: { host: a.openheaders.io, protocol: ws }\n`, 'server:only')).toEqual([]);
    const json = JSON.stringify(
      {
        asyncapi: '3.0.0',
        info: { title: 'Bare', version: '1.0.0' },
        servers: { only: { host: 'a.openheaders.io', protocol: 'ws' } },
        components: { schemas: { Only: { type: 'string' } } },
      },
      null,
      2,
    );
    expect(partKeys(json)).toEqual(['server:only', 'schema:Only']);
    expect(lacked(json, 'server:only')).toEqual([]);
    expect(lacked(json, 'schema:Only')).toEqual([]);
  });
});

describe('a keyword written into a schema', () => {
  /** A keyword's first lines under the schema that says a type alone, set against the schema's margin. */
  const first = (type: string, keyword: string) => {
    const said = writtenAt(only(`type: ${type}`), ONLY, keyword);
    return said === null ? null : { ...said, lines: said.lines.replace(/^ {6}/gm, '') };
  };
  const line = (lines: string, selected: string) => ({ lines, selected });

  it('is first written as a value of the schema’s type', () => {
    expect(first('string', 'const')).toEqual(line('const: value\n', 'value'));
    expect(first('string', 'default')).toEqual(line('default: value\n', 'value'));
    expect(first('string', 'enum')).toEqual(line('enum:\n  - value\n', 'value'));
    expect(first('string', 'examples')).toEqual(line('examples:\n  - value\n', 'value'));
    for (const type of ['integer', 'number']) {
      expect(first(type, 'const'), type).toEqual(line('const: 0\n', '0'));
      expect(first(type, 'default'), type).toEqual(line('default: 0\n', '0'));
      expect(first(type, 'enum'), type).toEqual(line('enum:\n  - 0\n', '0'));
      expect(first(type, 'examples'), type).toEqual(line('examples:\n  - 0\n', '0'));
    }
    expect(first('boolean', 'const')).toEqual(line('const: true\n', 'true'));
    expect(first('boolean', 'default')).toEqual(line('default: true\n', 'true'));
    expect(first('boolean', 'enum')).toEqual(line('enum:\n  - true\n', 'true'));
    expect(first('boolean', 'examples')).toEqual(line('examples:\n  - true\n', 'true'));
  });

  it('says a format the format’s own text lists for the type, and the bounds a type takes', () => {
    expect(first('string', 'format')).toEqual(line('format: date-time\n', 'date-time'));
    expect(first('integer', 'format')).toEqual(line('format: int32\n', 'int32'));
    expect(first('number', 'format')).toEqual(line('format: float\n', 'float'));
    expect(first('string', 'minLength')).toEqual(line('minLength: 1\n', '1'));
    expect(first('string', 'maxLength')).toEqual(line('maxLength: 255\n', '255'));
    expect(first('string', 'pattern')).toEqual(line('pattern: ^.*$\n', '^.*$'));
    expect(first('integer', 'minimum')).toEqual(line('minimum: 0\n', '0'));
    expect(first('number', 'maximum')).toEqual(line('maximum: 100\n', '100'));
    expect(first('array', 'items')).toEqual(line('items:\n  type: string\n', 'string'));
    expect(first('object', 'description')).toEqual(line('description: Schema description\n', 'Schema description'));
    expect(first('object', 'deprecated')).toEqual(line('deprecated: true\n', 'true'));
  });

  it('is read back as the kind of value its type is, so a page then writes it anew as one', () => {
    const kindOf = (type: string, keyword: string) => {
      const doc = writeAt(only(`type: ${type}`), ONLY, keyword);
      return readingOf(doc).plainKindAt([...ONLY, keyword]);
    };
    expect(kindOf('string', 'default')).toBe('string');
    expect(kindOf('string', 'pattern')).toBe('string');
    expect(kindOf('integer', 'default')).toBe('number');
    expect(kindOf('number', 'const')).toBe('number');
    expect(kindOf('integer', 'maximum')).toBe('number');
    expect(kindOf('boolean', 'default')).toBe('boolean');
    expect(kindOf('string', 'minLength')).toBe('number');
    // A pattern is the text it says, with no mark of the syntax around it.
    const patterned = writeAt(only('type: string'), ONLY, 'pattern');
    expect(readingOf(patterned).root).toMatchObject({ components: { schemas: { Only: { pattern: '^.*$' } } } });
  });

  it('writes the type a schema that says none implies: an object by its properties, an array by its items, a string otherwise', () => {
    const typeOf = (...lines: string[]) => writtenAt(only(...lines), ONLY, 'type')?.lines;
    expect(typeOf('properties:', '  a:', '    type: string')).toBe('      type: object\n');
    expect(typeOf('items:', '  type: string')).toBe('      type: array\n');
    expect(typeOf('enum: [a]')).toBe('      type: string\n');
    expect(typeOf('description: Anything')).toBe('      type: string\n');
  });

  it('lands as its field’s last lines, before the field that follows, its value selected', () => {
    const next = writeAt(NOTE_SCHEMAS, [...NOTE, 'id'], 'maximum');
    expect(next).toContain('          minimum: 1\n          maximum: 100\n        state:\n');
    expect(next.replace('          maximum: 100\n', '')).toBe(NOTE_SCHEMAS);
    expect(writtenAt(NOTE_SCHEMAS, [...NOTE, 'id'], 'enum')).toEqual({
      lines: '          enum:\n            - 0\n',
      selected: '0',
    });
    // The last field of a schema is followed by the next schema.
    expect(writeAt(NOTE_SCHEMAS, [...NOTE, 'many'], 'description')).toContain(
      "          type: [string, 'null']\n          description: Schema description\n    Count:\n",
    );
    // What an array's items are is a schema under the field's own.
    expect(writeAt(NOTE_SCHEMAS, [...NOTE, 'tags', 'items'], 'format')).toContain(
      '          items:\n            type: string\n            format: date-time\n        owner:\n',
    );
  });

  it('lands the same in a message’s payload, under a schema format of the dialect, and in a part of a composition', () => {
    expect(writeAt(NOTE_SCHEMAS, [...CREATED, 'properties', 'title'], 'format')).toContain(
      '              maxLength: 120\n              format: date-time\n      wrapped:\n',
    );
    expect(writeAt(NOTE_SCHEMAS, [...WRAPPED, 'schema', 'properties', 'id'], 'minimum')).toContain(
      '            id:\n              type: integer\n              minimum: 0\n    Foreign:\n',
    );
    const extra = ['components', 'schemas', 'Both', 'allOf', '1', 'properties', 'extra'];
    expect(writeAt(NOTE_SCHEMAS, extra, 'default')).toContain(
      '            extra:\n              type: boolean\n              default: true\n    Alias:\n',
    );
  });

  it('written alone into every schema and every field of a fuller text, leaves no problem and is read by the card', () => {
    const problems = readSpecProblems(NOTE_SCHEMAS, 'asyncapi');
    const before = sourceOf(NOTE_SCHEMAS);
    const schemas = readingOf(NOTE_SCHEMAS)
      .componentsOf('schemas')
      .map((part) => ({ key: part.outlineKey, at: part.path }));
    const places = [...schemas, ...fieldPlaces(NOTE_SCHEMAS)];
    let count = 0;
    for (const { key, at } of places) {
      for (const keyword of lackedAt(NOTE_SCHEMAS, ...at)) {
        const next = writeAt(NOTE_SCHEMAS, at, keyword);
        const said = `${at.join('/')} ${keyword}`;
        expect(readSpecProblems(next, 'asyncapi'), said).toEqual(problems);
        expect(lackedAt(next, ...at), said).not.toContain(keyword);
        expect(partKeys(next), said).toEqual(partKeys(NOTE_SCHEMAS));
        expect(buildSpecCardOf(sourceOf(next), key), said).not.toEqual(buildSpecCardOf(before, key));
        count += 1;
      }
    }
    // The fixture's six reusable schemas and the eleven fields its cards say a place for.
    expect(places.map(({ at }) => at.join('/'))).toHaveLength(17);
    // Every keyword text written over them: 16 into the schemas, 70 into the fields.
    expect(count).toBe(86);
  });
});

describe('schemas that say every keyword, and the built-in rules', () => {
  const findings = async (text: string): Promise<string[]> =>
    (await lintSpecText(text, 'asyncapi', null)).findings.map(
      (finding) => `${finding.grade} ${finding.rule}: ${finding.message}`,
    );

  it.each(['string', 'integer', 'number', 'boolean', 'array', 'object'])(
    'a reusable schema of type %s draws nothing more once it says all it can',
    async (type) => {
      const text = only(`type: ${type}`);
      const doc = filledAt(text, ...ONLY);
      expect(doc).not.toBe(text);
      expect(await findings(doc)).toEqual(await findings(text));
    },
  );

  it('a fuller text draws what it drew before once every schema and every field of it says all it can', async () => {
    const schemas = readingOf(NOTE_SCHEMAS)
      .componentsOf('schemas')
      .map((part) => part.path);
    const places = [...schemas, ...fieldPlaces(NOTE_SCHEMAS).map(({ at }) => at)];
    const doc = places.reduce((text, at) => filledAt(text, ...at), NOTE_SCHEMAS);
    for (const at of places) expect(lackedAt(doc, ...at), at.join('/')).toEqual([]);
    expect(readSpecProblems(doc, 'asyncapi')).toEqual(readSpecProblems(NOTE_SCHEMAS, 'asyncapi'));
    expect(await findings(doc)).toEqual(await findings(NOTE_SCHEMAS));
  });
});

describe('a field that gets no plan', () => {
  const plan = (text: string, path: string[], keyword: string, syntax: 'yaml' | 'json' = 'yaml') =>
    planSpecField(text, 'asyncapi', syntax, { path, keyword });

  it('is, of a schema, a keyword it says, one its type does not take, and one of a type it does not say', () => {
    expect(plan(NOTE_SCHEMAS, [...NOTE, 'id'], 'maximum')).not.toBeNull();
    expect(plan(NOTE_SCHEMAS, [...NOTE, 'id'], 'minimum')).toBeNull();
    expect(plan(NOTE_SCHEMAS, [...NOTE, 'id'], 'minLength')).toBeNull();
    expect(plan(NOTE_SCHEMAS, [...NOTE, 'id'], 'type')).toBeNull();
    expect(plan(NOTE_SCHEMAS, [...NOTE, 'id'], 'properties')).toBeNull();
    expect(plan(NOTE_SCHEMAS, [...NOTE, 'many'], 'format')).toBeNull();
    expect(plan(NOTE_SCHEMAS, [...NOTE, 'either'], 'type')).toBeNull();
    // A part's own keyword is none of a schema's, and a schema's none of a part's.
    expect(plan(NOTE_SCHEMAS, [...NOTE, 'id'], 'title')).toBeNull();
    expect(plan(NOTE_TOPICS, ['servers', 'production'], 'deprecated')).toBeNull();
  });

  it('is, of a schema, one written as a reference or in flow style, one in another language, and what stands beside a schema format', () => {
    expect(plan(NOTE_SCHEMAS, [...NOTE, 'owner'], 'description')).toBeNull();
    expect(plan(NOTE_SCHEMAS, ['components', 'schemas', 'Alias'], 'description')).toBeNull();
    expect(plan(NOTE_SCHEMAS, [...NOTE, 'loose'], 'description')).toBeNull();
    expect(plan(NOTE_SCHEMAS, [...FOREIGN, 'schema'], 'description')).toBeNull();
    expect(plan(NOTE_SCHEMAS, FOREIGN, 'description')).toBeNull();
    expect(plan(NOTE_SCHEMAS, WRAPPED, 'description')).toBeNull();
    expect(plan(NOTE_SCHEMAS, [...WRAPPED, 'schema'], 'description')).not.toBeNull();
    // A place that holds no schema: the map of a schema's properties, a field the schema does not have.
    expect(plan(NOTE_SCHEMAS, NOTE, 'description')).toBeNull();
    expect(plan(NOTE_SCHEMAS, [...NOTE, 'nowhere'], 'description')).toBeNull();
    // A schema with nothing after its name says nothing a line could follow.
    expect(plan(`${BARE}components:\n  schemas:\n    Only:\n`, ONLY, 'description')).toBeNull();
  });

  it('is one the part says already, one its kind does not say, and one that lists other parts', () => {
    expect(plan(NOTE_TOPICS, ['servers', 'production'], 'title')).not.toBeNull();
    expect(plan(NOTE_TOPICS, ['servers', 'production'], 'host')).toBeNull();
    expect(plan(NOTE_TOPICS, ['servers', 'production'], 'address')).toBeNull();
    expect(plan(NOTE_TOPICS, ['channels', 'noteCommands'], 'servers')).toBeNull();
    expect(plan(NOTE_TOPICS, ['components', 'securitySchemes', 'clientCertificate'], 'flows')).toBeNull();
  });

  it('is of a part written as a reference, of a place that holds no part, and of a binding', () => {
    expect(plan(NOTE_TOPICS, ['servers', 'development'], 'title')).toBeNull();
    expect(plan(NOTE_TOPICS, ['servers', 'nowhere'], 'title')).toBeNull();
    expect(plan(NOTE_TOPICS, ['info', 'contact'], 'title')).toBeNull();
    expect(plan(NOTE_TOPICS, ['components', 'schemas'], 'description')).toBeNull();
    expect(plan(NOTE_TOPICS, ['channels', 'noteCommands', 'messages'], 'title')).toBeNull();
    expect(plan(BARE, ['servers', 'production'], 'title')).toBeNull();
    const bound = withPart(BARE, 'serverBindings');
    expect(plan(bound, ['components', 'serverBindings', 'newServerBinding'], 'description')).toBeNull();
  });

  it('is of a text the page does not write: JSON, another format, a 2.x text, one that does not parse, a part in flow style', () => {
    expect(plan(NOTE_TOPICS, ['servers', 'production'], 'title', 'json')).toBeNull();
    expect(
      planSpecField(NOTE_TOPICS, 'openapi-3.1', 'yaml', { path: ['servers', 'production'], keyword: 'title' }),
    ).toBeNull();
    const older = `asyncapi: '2.6.0'\ninfo:\n  title: Older\n  version: 1.0.0\nservers:\n  only:\n    url: a.openheaders.io\n    protocol: ws\nchannels: {}\n`;
    expect(plan(older, ['servers', 'only'], 'title')).toBeNull();
    expect(plan(`${NOTE_TOPICS}servers: [`, ['servers', 'production'], 'title')).toBeNull();
    const flow = `${BARE}servers:\n  only: { host: a.openheaders.io, protocol: ws }\n`;
    expect(plan(flow, ['servers', 'only'], 'title')).toBeNull();
  });

  it('is asked of the reader for nothing: a text that is not AsyncAPI 3 has no part to list for', () => {
    const older = `asyncapi: '2.6.0'\ninfo:\n  title: Older\n  version: 1.0.0\nchannels: {}\n`;
    const groups = buildSpecOutlineGroups(older, 'asyncapi') ?? [];
    expect(specPartFields(readSpecCardSource(older, 'asyncapi', groups), 'servers')).toEqual([]);
    const reading = readingOf(NOTE_TOPICS);
    const ping = reading.partOf('channel:noteCommands:message:ping');
    expect(ping).toBeDefined();
    // A channel's own message is a part the page has no row for: its channel's row lists what it can say.
    expect(asyncApiLackedFields(reading, ping?.path ?? []).map((field) => field.keyword)).toEqual(MESSAGE_LACKS);
  });
});

describe('a field that is one plain value', () => {
  const says = (text: string, path: string[], keyword: string) => specFieldSaysValue(sourceOf(text), { path, keyword });

  it('is one a part says on its keyword’s line, of no set: a title, a version, a host, a description', () => {
    const server = ['servers', 'production'];
    for (const keyword of ['host', 'protocol', 'protocolVersion', 'pathname', 'description', 'title', 'summary']) {
      expect([keyword, says(NOTE_TOPICS, server, keyword)]).toEqual([keyword, true]);
    }
    expect(says(NOTE_TOPICS, ['channels', 'noteCommands'], 'address')).toBe(true);
    expect(says(NOTE_TOPICS, ['operations', 'onNoteEvent'], 'title')).toBe(true);
  });

  it('is none written over lines of its own, none of a set, no keyword of a schema, and none its part cannot say', () => {
    const server = ['servers', 'production'];
    for (const keyword of ['variables', 'security', 'tags', 'externalDocs', 'bindings']) {
      expect([keyword, says(NOTE_TOPICS, server, keyword)]).toEqual([keyword, false]);
    }
    // A direction is one of two, and the channel an operation is on is a reference.
    expect(says(NOTE_TOPICS, ['operations', 'onNoteEvent'], 'action')).toBe(false);
    expect(says(NOTE_TOPICS, ['operations', 'onNoteEvent'], 'channel')).toBe(false);
    expect(says(NOTE_SCHEMAS, ['components', 'schemas', 'Note'], 'description')).toBe(false);
    expect(says(NOTE_TOPICS, server, 'address')).toBe(false);
    expect(says(NOTE_TOPICS, ['servers', 'nowhere'], 'title')).toBe(false);
  });

  it('is written saying the text typed for it, in the place of its first text, quoted where the text needs it', () => {
    const channel = ['channels', 'noteCommands'];
    const write = (keyword: string, text: string) => {
      const plan = planSpecField(NOTE_TOPICS, 'asyncapi', 'yaml', { path: channel, keyword, text });
      if (plan === null) throw new Error(`no plan for ${keyword}`);
      const written = `${NOTE_TOPICS.slice(0, plan.offset)}${plan.text}${NOTE_TOPICS.slice(plan.offset)}`;
      return { plan, written, selected: written.slice(plan.selectionStart, plan.selectionEnd) };
    };
    const titled = write('title', 'Note commands');
    expect(titled.plan.text).toContain('    title: Note commands\n');
    expect(titled.selected).toBe('Note commands');
    expect(
      specPartFields(sourceOf(titled.written), 'channel:noteCommands').map((field) => field.keyword),
    ).not.toContain('title');
    // A text that would read as another kind of value, or as syntax, is written as a string.
    expect(write('title', '42').plan.text).toContain("    title: '42'\n");
    expect(write('summary', 'yes: no').plan.text).toContain("    summary: 'yes: no'\n");
    expect(write('description', 'It’s $ref: a').selected).toBe("'It’s $ref: a'");
    // With no text typed it is first written as it always was.
    expect(planSpecField(NOTE_TOPICS, 'asyncapi', 'yaml', { path: channel, keyword: 'title' })?.text).toContain(
      '    title: Channel title\n',
    );
  });
});
