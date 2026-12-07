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
import { specPartFields } from '@openheaders/ui/workbench/components/specs/spec-part-fields';
import {
  ASYNCAPI_30_MQTT_SCAFFOLD,
  ASYNCAPI_30_WEBSOCKET_SCAFFOLD,
} from '@openheaders/ui/workbench/components/specs/spec-scaffold';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { describe, expect, it } from 'vitest';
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

describe('a field that gets no plan', () => {
  const plan = (text: string, path: string[], keyword: string, syntax: 'yaml' | 'json' = 'yaml') =>
    planSpecField(text, 'asyncapi', syntax, { path, keyword });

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
    expect(plan(NOTE_TOPICS, ['channels', 'noteCommands', 'messages', 'ping'], 'title')).toBeNull();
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
    // A channel's own message is a part the page has no row for, and lists none.
    if (ping !== undefined) expect(asyncApiLackedFields(reading, ping)).toEqual([]);
  });
});
