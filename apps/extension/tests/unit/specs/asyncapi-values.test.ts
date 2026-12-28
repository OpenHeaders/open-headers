/**
 * The plain values of an AsyncAPI text's cards — which of what an open
 * row's card draws says where the text writes it, and what writing one
 * anew does to the text.
 *
 * Pins the contract: a field a card draws under its own keyword says
 * where it is written when the part writes it itself on one line — a
 * string, a number, true or false — and so do the values a row's line
 * draws as its direction, its mark and its box, which the row's card
 * lists first, and the values the page's head draws — the document's
 * title, its version, its plain facts; so do the plain values of a
 * schema the part writes itself — its own type, a field's type, a fact
 * that is one value; a value read through a
 * reference, a block text and anything of a part in flow style say no
 * place. Every value that says one has a plan for a text of its kind
 * (`spec-value-kinds`): the stretch alone is written, the card then
 * draws the text typed at the same place, and the reader finds what it
 * found before; a number and true or false stay what they are, and
 * take no text of another kind. A title or a summary typed with what
 * YAML would read as something else draws from the built-in rules what
 * the text drew before, run through the real engine, and so does a
 * host, a pathname, a protocol, an address, a content type or the
 * document's id typed as another of its kind; every member of a set
 * the format's fields say is one the rules allow, and every known
 * member of an open set (`asyncapi-open-sets`) draws nothing new; the
 * rules' own list of a schema's types is the set's, member for member.
 * A value is asked of the rules by the keyword the text writes it
 * under: a schema's field goes by its own name.
 *
 * The name of the channel an operation or a reply is on says where the
 * reference to it is written: another of the document's channels is
 * written there as a pointer, and the card then reads that channel's
 * name. The rules find nothing new in it — nor in the messages an
 * operation still lists of the channel it was on, which they do not
 * check.
 */

import { readSpecProblems } from '@openheaders/core/spec-problems';
import { lintSpecText } from '@openheaders/spec-rules/engine/lint';
import { ASYNCAPI_COMPONENT_KINDS } from '@openheaders/ui/workbench/components/specs/asyncapi-part-keys';
import { readSpecCardSource, type SpecCard } from '@openheaders/ui/workbench/components/specs/spec-card';
import { valueAt } from '@openheaders/ui/workbench/components/specs/spec-doc-values';
import { buildSpecPage, buildSpecRowCard } from '@openheaders/ui/workbench/components/specs/spec-page';
import { planSpecField, planSpecValue } from '@openheaders/ui/workbench/components/specs/spec-part-edits';
import { specPartFields } from '@openheaders/ui/workbench/components/specs/spec-part-fields';
import {
  ASYNCAPI_30_MQTT_SCAFFOLD,
  ASYNCAPI_30_WEBSOCKET_SCAFFOLD,
} from '@openheaders/ui/workbench/components/specs/spec-scaffold';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { type SpecValueKind, specValueKind } from '@openheaders/ui/workbench/components/specs/spec-value-kinds';
import { describe, expect, it } from 'vitest';
import { NOTE_SCHEMAS } from '../../__fixtures__/asyncapi-note-schemas';
import { NOTE_TOPICS } from '../../__fixtures__/asyncapi-note-topics';

const TEXTS: ReadonlyArray<[string, string]> = [
  ['the MQTT starter', ASYNCAPI_30_MQTT_SCAFFOLD],
  ['the WebSocket starter', ASYNCAPI_30_WEBSOCKET_SCAFFOLD],
  ['the fixture', NOTE_TOPICS],
];

function sourceOf(text: string) {
  const groups = buildSpecOutlineGroups(text, 'asyncapi');
  if (groups === null) throw new Error('the text has no outline');
  return readSpecCardSource(text, 'asyncapi', groups);
}

/** The outline keys of every part the page has a row for. */
function rowKeys(text: string): string[] {
  const { document } = sourceOf(text);
  if (document?.format !== 'asyncapi') throw new Error('the text has no reader');
  const { reading } = document;
  return [
    ...reading.servers,
    ...reading.channels,
    ...reading.operations,
    ...ASYNCAPI_COMPONENT_KINDS.flatMap((kind) => reading.componentsOf(kind)),
  ].map((part) => part.outlineKey);
}

interface Drawn {
  key: string;
  keyword: string;
  text: string;
  at?: readonly string[];
}

/** The key the page's head goes by here: it is no row. */
const HEAD = 'head';

function drawnAs(key: string, keyword: string, text: string, at: readonly string[] | undefined): Drawn {
  return { key, keyword, text, ...(at !== undefined ? { at } : {}) };
}

/**
 * Every run of every field a card draws, with the place it says, if any:
 * its type's, under the field's name, then what it says beside it, each
 * under the field's name and the fact's own keyword.
 */
function fieldRuns(card: Pick<SpecCard, 'sections'>, key: string): Drawn[] {
  return card.sections.flatMap((section) => {
    // An entry a part writes in place says its fields by sections of its own: a channel's message.
    if (section.kind === 'parts') return fieldRuns(section, key);
    if (section.kind !== 'fields') return [];
    return section.fields.flatMap((field) => [
      ...field.type.map((run) => drawnAs(key, field.name, run.text, run.at)),
      ...field.facts.map((fact) =>
        drawnAs(key, `${field.name} ${fact.keyword ?? fact.at?.[fact.at.length - 1] ?? ''}`, fact.text, fact.at),
      ),
    ]);
  });
}

/** What the page's head draws as a value: the document's title and its version on its own line, then its fields. */
function headDrawn(text: string): Drawn[] {
  const head = buildSpecPage(sourceOf(text))?.head;
  if (head === undefined) throw new Error('the text has no page');
  return [
    ...(head.title !== '' ? [drawnAs(HEAD, 'title', head.title, head.titleAt)] : []),
    ...(head.subtitle !== undefined ? [drawnAs(HEAD, 'version', head.subtitle, head.subtitleAt)] : []),
    ...fieldRuns(head, HEAD),
  ];
}

/** What the page draws as a value of the head, or of the open row that goes by `key`. */
function drawn(text: string, key: string): Drawn[] {
  if (key === HEAD) return headDrawn(text);
  const card = buildSpecRowCard(sourceOf(text), key);
  if (card === null) throw new Error(`the text has no row ${key}`);
  return fieldRuns(card, key);
}

type Value = Drawn & { at: readonly string[] };

/** The values the head and the rows of a text draw as a press. */
const values = (text: string): Value[] =>
  [HEAD, ...rowKeys(text)].flatMap((key) => drawn(text, key)).filter((run): run is Value => run.at !== undefined);

const kindOf = (text: string, value: Value): SpecValueKind => specValueKind(sourceOf(text), value.at);

/** The keyword the text writes a value under: a schema's field goes by its own name, and writes its type. */
const writtenUnder = (value: Value): string => value.at[value.at.length - 1];

/**
 * Another text of a value's kind: a text with a word more, another
 * number, another member of its set, the pointer to another part.
 */
function another(text: string, value: Value): string {
  const kind = kindOf(text, value);
  if (kind.kind === 'text') return `${value.text} 2`;
  if (kind.kind === 'number') return String(Number(value.text) + 1);
  const other =
    kind.kind === 'part'
      ? kind.parts.find((part) => !part.said)?.written
      : kind.values.find((member) => member !== value.text);
  if (other === undefined) throw new Error(`the set of ${value.key} ${value.keyword} holds one member`);
  return other;
}

/** What a value reads as once `typed` is written for it: the text itself, or the name of the part it points to. */
function readAs(text: string, value: Value, typed: string): string {
  const kind = kindOf(text, value);
  if (kind.kind !== 'part') return typed;
  const part = kind.parts.find((known) => known.written === typed);
  if (part === undefined) throw new Error(`${value.key} ${value.keyword} can name no ${typed}`);
  return part.name;
}

/** Whether a run is the one written at a value's place. */
const isAt = (run: Drawn, value: Value): boolean => run.at?.join('/') === value.at.join('/');

const planned = (text: string, value: Value, typed: string) =>
  planSpecValue(text, 'asyncapi', 'yaml', { path: value.at, text: typed });

function write(text: string, value: Value, typed: string): string {
  const plan = planned(text, value, typed);
  if (plan === null) throw new Error(`no plan for ${value.key} ${value.keyword}`);
  const next = text.slice(0, plan.offset) + plan.text + text.slice(plan.end);
  // The stretch alone: what stands before it and after it is the text's own.
  expect(next.slice(0, plan.offset)).toBe(text.slice(0, plan.offset));
  expect(next.slice(plan.offset + plan.text.length)).toBe(text.slice(plan.end));
  return next;
}

const BARE = 'asyncapi: 3.0.0\ninfo:\n  title: Bare\n  version: 1.0.0\n';

/** Texts YAML would read as a number, true, a mapping, a comment, a list's item or a flow mapping were they written plain. */
const TYPED = ['5.1', 'true', 'Yes: no # really', "it's - so", '{region}.mqtt.openheaders.io:8883'];

/** A server that says a number and a true or false under keywords of its own, beside a string that reads as each. */
const COUNTED = [
  BARE,
  'servers:',
  '  only:',
  '    host: a.openheaders.io',
  '    protocol: ws',
  '    x-count: 3',
  '    x-ratio: 0.5 # of all',
  '    x-on: true',
  "    x-quoted: '3'",
  '',
].join('\n');

describe('where a card says a plain value is written', () => {
  const CREATE_NOTE = 'channels/noteCommands/messages/createNote/payload/properties';

  it('says it for a field under its own keyword that the part writes as a string on one line', () => {
    expect(values(NOTE_TOPICS).map(({ key, keyword, text, at }) => [key, keyword, text, at.join('/')])).toEqual([
      // The head: the title and the version the page draws on its own line, then its plain facts.
      [HEAD, 'title', 'Note Topics', 'info/title'],
      [HEAD, 'version', '2.0.0', 'info/version'],
      [HEAD, 'id', 'urn:openheaders:notes', 'id'],
      [HEAD, 'defaultContentType', 'application/json', 'defaultContentType'],
      ['server:production', 'host', '{region}.mqtt.openheaders.io:8883', 'servers/production/host'],
      ['server:production', 'pathname', '/v2', 'servers/production/pathname'],
      ['server:production', 'protocol', 'mqtts', 'servers/production/protocol'],
      ['server:production', 'protocolVersion', '5.0', 'servers/production/protocolVersion'],
      ['channel:noteEvents', 'address', 'notes/{noteId}/events', 'channels/noteEvents/address'],
      ['channel:noteCommands', 'address', 'notes/commands', 'channels/noteCommands/address'],
      // Its own message, written in place: the one line it says, then its payload — a field's type, and a fact
      // that is one value.
      [
        'channel:noteCommands',
        'summary',
        'The fields a new note carries',
        'channels/noteCommands/messages/createNote/summary',
      ],
      ['channel:noteCommands', 'title', 'string', `${CREATE_NOTE}/title/type`],
      ['channel:noteCommands', 'title maxLength', '120', `${CREATE_NOTE}/title/maxLength`],
      ['channel:noteCommands', 'body', 'string', `${CREATE_NOTE}/body/type`],
      ['channel:noteReplies', 'address', 'notes/replies', 'channels/noteReplies/address'],
      // An operation's direction, which its line draws as its lead, leads its fields.
      ['asyncOperation:onNoteEvent', 'action', 'receive', 'operations/onNoteEvent/action'],
      // The channel it is on, by its name: the place is the reference's own.
      ['asyncOperation:onNoteEvent', 'channel', 'noteEvents', 'operations/onNoteEvent/channel/$ref'],
      ['asyncOperation:onNoteEvent', 'summary', 'A note changed', 'operations/onNoteEvent/summary'],
      ['asyncOperation:sendCreateNote', 'action', 'send', 'operations/sendCreateNote/action'],
      ['asyncOperation:sendCreateNote', 'channel', 'noteCommands', 'operations/sendCreateNote/channel/$ref'],
      // Its reply's channel, under the reply.
      ['asyncOperation:sendCreateNote', 'channel', 'noteReplies', 'operations/sendCreateNote/reply/channel/$ref'],
      // A schema's own type, which its line draws as its mark, then its fields'.
      ['schema:Note', 'type', 'object', 'components/schemas/Note/type'],
      ['schema:Note', 'id', 'integer', 'components/schemas/Note/properties/id/type'],
      ['schema:Note', 'state const', 'open', 'components/schemas/Note/properties/state/const'],
      ['message:NoteEvent', 'contentType', 'application/cloudevents+json', 'components/messages/NoteEvent/contentType'],
      ['message:NoteEvent', 'title', 'Note event', 'components/messages/NoteEvent/title'],
      // The headers it writes in place; its payload names a schema, which is that schema's to change.
      ['message:NoteEvent', 'replyTo', 'string', 'components/messages/NoteEvent/headers/properties/replyTo/type'],
      [
        'component:securitySchemes:userPassword',
        'type',
        'userPassword',
        'components/securitySchemes/userPassword/type',
      ],
      [
        'component:securitySchemes:clientCertificate',
        'type',
        'X509',
        'components/securitySchemes/clientCertificate/type',
      ],
      ['component:servers:local', 'host', 'localhost:1883', 'components/servers/local/host'],
      ['component:servers:local', 'protocol', 'mqtt', 'components/servers/local/protocol'],
      ['component:serverVariables:region', 'default', 'eu', 'components/serverVariables/region/default'],
      ['component:parameters:noteId', 'location', '$message.payload#/id', 'components/parameters/noteId/location'],
      ['component:tags:notes', 'name', 'notes', 'components/tags/notes/name'],
    ]);
  });

  it('says none for a value read through a reference: it is another part’s to change', () => {
    const text = [
      BARE,
      'servers:',
      '  near:',
      "    $ref: '#/components/servers/local'",
      'components:',
      '  servers:',
      '    local:',
      '      host: localhost:1883',
      '      protocol: mqtt',
      '      title: Local broker',
      '',
    ].join('\n');
    expect(drawn(text, 'server:near')).toEqual([
      { key: 'server:near', keyword: 'host', text: 'localhost:1883' },
      { key: 'server:near', keyword: 'protocol', text: 'mqtt' },
      { key: 'server:near', keyword: 'title', text: 'Local broker' },
    ]);
    const local = ['components', 'servers', 'local'];
    expect(drawn(text, 'component:servers:local')).toEqual([
      { key: 'component:servers:local', keyword: 'host', text: 'localhost:1883', at: [...local, 'host'] },
      { key: 'component:servers:local', keyword: 'protocol', text: 'mqtt', at: [...local, 'protocol'] },
      { key: 'component:servers:local', keyword: 'title', text: 'Local broker', at: [...local, 'title'] },
    ]);
  });

  it('says it for a number and for true or false on one line, and none for a block text and a value over lines', () => {
    const text = [
      BARE,
      'servers:',
      '  only:',
      '    host: a.openheaders.io',
      '    protocol: ws',
      '    title: One line',
      '    summary: >-',
      '      Folded',
      '      text',
      '    x-long: over',
      '      lines',
      '    x-count: 3',
      '    x-on: true',
      "    x-quoted: '3'",
      '',
    ].join('\n');
    expect(drawn(text, 'server:only').map(({ keyword, text: said, at }) => [keyword, said, at !== undefined])).toEqual([
      ['host', 'a.openheaders.io', true],
      ['protocol', 'ws', true],
      ['title', 'One line', true],
      ['summary', 'Folded text', false],
      ['x-long', 'over lines', false],
      ['x-count', '3', true],
      ['x-on', 'true', true],
      ['x-quoted', '3', true],
    ]);
  });

  it('says it for a head value the text writes as a number, none for one over lines, and draws no title the text does not say', () => {
    const text = [
      'asyncapi: 3.0.0',
      'id: urn:openheaders:bare',
      'defaultContentType: >-',
      '  application/json',
      'info:',
      '  version: 2.0',
      '  termsOfService: https://openheaders.io/terms',
      '',
    ].join('\n');
    expect(headDrawn(text)).toEqual([
      { key: HEAD, keyword: 'version', text: '2', at: ['info', 'version'] },
      { key: HEAD, keyword: 'termsOfService', text: 'https://openheaders.io/terms', at: ['info', 'termsOfService'] },
      { key: HEAD, keyword: 'id', text: 'urn:openheaders:bare', at: ['id'] },
      { key: HEAD, keyword: 'defaultContentType', text: 'application/json' },
    ]);
  });

  it('says none in a part written in flow style, nor in a text written in JSON', () => {
    const flow = `${BARE}servers:\n  only: {host: a.openheaders.io, protocol: ws, title: Flow}\n`;
    const only = (title: string) => [
      { key: 'server:only', keyword: 'host', text: 'a.openheaders.io' },
      { key: 'server:only', keyword: 'protocol', text: 'ws' },
      { key: 'server:only', keyword: 'title', text: title },
    ];
    expect(drawn(flow, 'server:only')).toEqual(only('Flow'));
    const json = JSON.stringify({
      asyncapi: '3.0.0',
      info: { title: 'Bare', version: '1.0.0' },
      servers: { only: { host: 'a.openheaders.io', protocol: 'ws', title: 'Json' } },
    });
    expect(drawn(json, 'server:only')).toEqual(only('Json'));
  });
});

describe('a plain value of a card written anew', () => {
  it.each([...TEXTS, ['a text with a number and a true or false', COUNTED], ['a text of schemas', NOTE_SCHEMAS]])(
    'writes every value %s draws as a press, and the card then draws the text typed',
    (_name, text) => {
      const all = values(text);
      expect(all.length).toBeGreaterThan(2);
      const problems = readSpecProblems(text, 'asyncapi');
      for (const value of all) {
        const typed = another(text, value);
        const next = write(text, value, typed);
        const said = `${value.key} ${value.keyword}`;
        // Another part named is read by more than its name — an operation's messages are its channel's — so
        // there the values that say a place are the ones compared.
        const names = kindOf(text, value).kind === 'part';
        const compared = (runs: Drawn[]) => (names ? runs.filter((run) => run.at !== undefined) : runs);
        // The same card, the same fields, the one value saying the text typed at the place it said.
        expect(compared(drawn(next, value.key)), said).toEqual(
          compared(drawn(text, value.key)).map((run) =>
            isAt(run, value) ? { ...run, text: readAs(text, value, typed) } : run,
          ),
        );
        expect(values(next).length, said).toBe(all.length);
        expect(readSpecProblems(next, 'asyncapi'), said).toEqual(problems);
      }
    },
  );

  it('keeps a text that reads as something else a string, in every value that takes a text', () => {
    for (const [, text] of TEXTS) {
      const texts = values(text).filter((value) => kindOf(text, value).kind === 'text');
      expect(texts.length).toBeGreaterThan(2);
      for (const value of texts) {
        for (const typed of TYPED) {
          // The text a value says already is no edit.
          if (typed === value.text) continue;
          const next = write(text, value, typed);
          expect(
            drawn(next, value.key).find((run) => run.keyword === value.keyword),
            `${value.key} ${value.keyword} ${typed}`,
          ).toEqual({ ...value, text: typed });
        }
      }
    }
  });
});

describe('a number or a true or false of a card written anew', () => {
  const value = (keyword: string): Value => {
    const found = values(COUNTED).find((run) => run.keyword === keyword);
    if (found === undefined) throw new Error(`the server draws no ${keyword} as a press`);
    return found;
  };
  const said = (text: string, keyword: string): unknown => {
    const { document } = sourceOf(text);
    if (document?.format !== 'asyncapi') throw new Error('the text has no reader');
    return valueAt(document.reading.root, ['servers', 'only', keyword]);
  };

  it('stays a number: a number typed is written plain, and a text that is none has no plan', () => {
    expect(write(COUNTED, value('x-count'), '4')).toBe(COUNTED.replace('x-count: 3', 'x-count: 4'));
    expect(said(write(COUNTED, value('x-count'), '4'), 'x-count')).toBe(4);
    // The comment that ends the line stays where it is.
    expect(write(COUNTED, value('x-ratio'), '0.75')).toBe(COUNTED.replace('x-ratio: 0.5 #', 'x-ratio: 0.75 #'));
    for (const typed of ['four', 'true', '4 # four', '1.0.0']) {
      expect(planned(COUNTED, value('x-count'), typed), typed).toBeNull();
    }
  });

  it('stays true or false: the other one is written plain, and any other text has no plan', () => {
    const next = write(COUNTED, value('x-on'), 'false');
    expect(next).toBe(COUNTED.replace('x-on: true', 'x-on: false'));
    expect(said(next, 'x-on')).toBe(false);
    for (const typed of ['yes', 'off', '0']) expect(planned(COUNTED, value('x-on'), typed), typed).toBeNull();
  });

  it('leaves a string that reads as a number a string, whatever is typed', () => {
    const next = write(COUNTED, value('x-quoted'), '4');
    expect(next).toBe(COUNTED.replace("x-quoted: '3'", "x-quoted: '4'"));
    expect(said(next, 'x-quoted')).toBe('4');
  });
});

describe('a title, a version or a summary written anew, and the built-in rules', () => {
  const findings = async (text: string): Promise<string[]> =>
    (await lintSpecText(text, 'asyncapi', null)).findings.map(
      (finding) => `${finding.grade} ${finding.rule}: ${finding.message}`,
    );
  /** `title` is a part's and the document's own; `version` the document's. */
  const FREE: ReadonlySet<string> = new Set(['title', 'version', 'summary', 'protocolVersion']);

  it.each(TEXTS)(
    'draws from them what %s drew before, whatever the text typed reads as',
    async (_name, text) => {
      const before = await findings(text);
      const free = values(text).filter((value) => FREE.has(writtenUnder(value)));
      expect(free.length).toBeGreaterThan(0);
      for (const value of free) {
        for (const typed of TYPED) {
          if (typed === value.text) continue;
          expect(await findings(write(text, value, typed)), `${value.key} ${value.keyword} ${typed}`).toEqual(before);
        }
      }
    },
    30_000,
  );
});

describe('a value of a row’s line or of the head’s facts written anew, and the built-in rules', () => {
  const findings = async (text: string): Promise<string[]> =>
    (await lintSpecText(text, 'asyncapi', null)).findings.map(
      (finding) => `${finding.grade} ${finding.rule}: ${finding.message}`,
    );
  /** For each, a text of its kind, then one YAML would read as something else were it written plain. */
  const OF_ITS_KIND: Readonly<Record<string, readonly string[]>> = {
    host: ['broker.openheaders.io:8884', '{region}.broker.openheaders.io:8884'],
    pathname: ['/v3', '/{tenant}/v3'],
    protocol: ['kafka', 'true'],
    contentType: ['application/xml', 'text/plain; charset=utf-8'],
    // The head's own: the document's default content type, and its id.
    defaultContentType: ['application/xml', 'text/plain; charset=utf-8'],
    id: ['urn:openheaders:notes:v2', 'https://openheaders.io/notes'],
  };
  const lineValue = (text: string, key: string, keyword: string): Value => {
    const value = values(text).find((run) => run.key === key && run.keyword === keyword);
    if (value === undefined) throw new Error(`the row ${key} draws no ${keyword} as a press`);
    return value;
  };

  it.each(TEXTS)(
    'draws from them what %s drew before for a host, a pathname, a protocol, a content type and the document’s id',
    async (_name, text) => {
      const before = await findings(text);
      const line = values(text).filter((value) => Object.hasOwn(OF_ITS_KIND, writtenUnder(value)));
      expect(line.length).toBeGreaterThan(3);
      for (const value of line) {
        for (const typed of OF_ITS_KIND[writtenUnder(value)]) {
          expect(await findings(write(text, value, typed)), `${value.key} ${value.keyword} ${typed}`).toEqual(before);
        }
      }
    },
    30_000,
  );

  it.each(TEXTS)(
    'draws from them what %s drew before for every known member of an open set: a protocol, a content type',
    async (_name, text) => {
      const before = await findings(text);
      const open = values(text).flatMap((value) => {
        const kind = kindOf(text, value);
        return kind.kind === 'text' && kind.known !== undefined ? [{ value, known: kind.known }] : [];
      });
      expect(open.map(({ value }) => value.keyword)).toContain('protocol');
      for (const { value, known } of open) {
        // The value's own text is a member, whatever it says.
        expect(known, `${value.key} ${value.keyword}`).toContain(value.text);
        for (const member of known) {
          if (member === value.text) continue;
          expect(await findings(write(text, value, member)), `${value.key} ${value.keyword} ${member}`).toEqual(before);
        }
      }
    },
    120_000,
  );

  it('draws the rules’ own finding for an address that names a parameter its channel does not describe', async () => {
    const before = await findings(NOTE_TOPICS);
    const address = lineValue(NOTE_TOPICS, 'channel:noteEvents', 'address');
    // Another address with the parameter the channel describes: nothing new.
    expect(await findings(write(NOTE_TOPICS, address, 'notes/{noteId}/changes'))).toEqual(before);
    // One that starts with a parameter is written quoted, and the finding is of what it says, not of how.
    const next = write(NOTE_TOPICS, address, '{tenant}/notes');
    expect(next).toContain("address: '{tenant}/notes'");
    expect((await findings(next)).filter((line) => !before.includes(line))).toEqual([
      'error asyncapi-channel-parameters: Not all channel\'s parameters are described with "parameters" object. Missed: tenant.',
      'error asyncapi-channel-parameters: Channel\'s "parameters" object has redundant defined "noteId" parameter.',
    ]);
  });

  it('draws the rules’ own findings for a security scheme’s type that asks for fields the part lacks', async () => {
    const before = await findings(NOTE_TOPICS);
    const type = lineValue(NOTE_TOPICS, 'component:securitySchemes:clientCertificate', 'type');
    expect(await findings(write(NOTE_TOPICS, type, 'userPassword'))).toEqual(before);
    const gained = (await findings(write(NOTE_TOPICS, type, 'apiKey'))).filter((line) => !before.includes(line));
    expect(gained).toContain(
      'error asyncapi-3-document-resolved: "clientCertificate" property must have required property "in"',
    );
  });
});

describe('a value that is one of a set written anew, and the built-in rules', () => {
  const findings = async (text: string): Promise<string[]> =>
    (await lintSpecText(text, 'asyncapi', null)).findings.map(
      (finding) => `${finding.grade} ${finding.rule}: ${finding.message}`,
    );
  /** What the rules say of a value that is none of the set its place takes. */
  const NOT_ALLOWED = 'must be equal to one of the allowed values';
  const setValue = (text: string, key: string, keyword: string): Value & { members: readonly string[] } => {
    const value = values(text).find((run) => run.key === key && run.keyword === keyword);
    if (value === undefined) throw new Error(`the row ${key} draws no ${keyword} as a press`);
    const kind = kindOf(text, value);
    if (kind.kind !== 'oneOf') throw new Error(`${key} ${keyword} is one of no set`);
    return { ...value, members: kind.values };
  };
  /** The findings a text written at a value draws that say a value is not allowed. */
  const refused = async (text: string, value: Value, typed: string): Promise<string[]> =>
    (await findings(write(text, value, typed))).filter((line) => line.includes(NOT_ALLOWED));
  /** A text with every field a part lacks written into it, each down More fields’ own road. */
  function filled(text: string, key: string): string {
    let doc = text;
    for (let field = specPartFields(sourceOf(doc), key)[0]; field !== undefined; ) {
      const plan = planSpecField(doc, 'asyncapi', 'yaml', field);
      if (plan === null) throw new Error(`no plan for ${key} ${field.keyword}`);
      doc = doc.slice(0, plan.offset) + plan.text + doc.slice(plan.offset);
      field = specPartFields(sourceOf(doc), key)[0];
    }
    return doc;
  }

  it('draws that finding for a text outside a set', async () => {
    const type = setValue(NOTE_TOPICS, 'component:securitySchemes:clientCertificate', 'type');
    expect(await refused(NOTE_TOPICS, type, 'certificate')).not.toEqual([]);
    const action = setValue(NOTE_TOPICS, 'asyncOperation:onNoteEvent', 'action');
    const said = await refused(NOTE_TOPICS, action, 'publish');
    expect(said).toHaveLength(1);
    expect(said[0]).toContain(`"action" property ${NOT_ALLOWED}: "send", "receive"`);
  });

  it('draws nothing new for an operation’s other direction', async () => {
    const before = await findings(NOTE_TOPICS);
    for (const key of ['asyncOperation:onNoteEvent', 'asyncOperation:sendCreateNote']) {
      const action = setValue(NOTE_TOPICS, key, 'action');
      expect(action.members).toEqual(['send', 'receive']);
      for (const member of action.members) {
        if (member !== action.text) expect(await findings(write(NOTE_TOPICS, action, member)), key).toEqual(before);
      }
    }
  });

  it('draws no error for a security scheme of any type its set holds, once it says what that type asks for', async () => {
    const SCHEME = 'component:securitySchemes:clientCertificate';
    const type = setValue(NOTE_TOPICS, SCHEME, 'type');
    expect(type.members).toHaveLength(13);
    const errors = async (text: string) => (await findings(text)).filter((line) => line.startsWith('error'));
    expect(await errors(NOTE_TOPICS)).toEqual([]);
    for (const member of type.members) {
      // The type picked on the page, then every field More fields lists for a scheme of that type.
      const picked = member === type.text ? NOTE_TOPICS : write(NOTE_TOPICS, type, member);
      expect(await errors(filled(picked, SCHEME)), member).toEqual([]);
    }
  }, 60_000);

  it('allows every place a key is carried in, by the type of the scheme that asks for it', async () => {
    const withKey = (lines: string[]) =>
      NOTE_TOPICS.replace('      type: X509\n', ['type: X509', ...lines].map((line) => `      ${line}\n`).join(''));
    const SCHEME = 'component:securitySchemes:clientCertificate';
    const cases: Array<[string, string[], string[]]> = [
      ['apiKey', ['in: user'], ['user', 'password']],
      ['httpApiKey', ['name: X-API-Key', 'in: header'], ['query', 'header', 'cookie']],
    ];
    for (const [type, lines, members] of cases) {
      const text = withKey(lines).replace('      type: X509', `      type: ${type}`);
      const before = await findings(text);
      expect(
        before.filter((line) => line.includes('clientCertificate')),
        type,
      ).toEqual([]);
      const carried = setValue(text, SCHEME, 'in');
      expect(carried.members, type).toEqual(members);
      for (const member of carried.members) {
        if (member !== carried.text) expect(await findings(write(text, carried, member)), member).toEqual(before);
      }
    }
    // A scheme of a type that asks for no key takes any text under the keyword.
    const stray = values(withKey(['in: anywhere'])).find((run) => run.key === SCHEME && run.keyword === 'in');
    if (stray === undefined) throw new Error('the scheme draws no `in` as a press');
    expect(kindOf(withKey(['in: anywhere']), stray)).toEqual({ kind: 'text' });
  }, 30_000);

  it('allows a schema every type of its set, and draws a finding for a text that is none of them', async () => {
    // A field that says its type and nothing a type could rule out.
    const type = setValue(NOTE_SCHEMAS, 'schema:Implied', 'only');
    expect(type.at.join('/')).toBe('components/schemas/Implied/properties/only/type');
    expect(type.members).toHaveLength(7);
    const before = await findings(NOTE_SCHEMAS);
    for (const member of type.members) {
      if (member !== type.text) expect(await findings(write(NOTE_SCHEMAS, type, member)), member).toEqual(before);
    }
    // The rules' own list of what a type may be is the set's, member for member.
    const gained = (await findings(write(NOTE_SCHEMAS, type, 'record'))).filter((line) => !before.includes(line));
    expect(gained).toContain(
      `error asyncapi-3-document-resolved: "type" property ${NOT_ALLOWED}: ${type.members.map((member) => `"${member}"`).join(', ')}`,
    );
  }, 60_000);

  it('draws a finding for one of the seven written in a language that is not the format’s own', async () => {
    // Where the door says any text, the rules read the schema as its own language: the seven are not its types.
    const foreign = NOTE_SCHEMAS.replace('          type: record\n', '          type: object\n');
    expect(foreign).not.toBe(NOTE_SCHEMAS);
    const before = await findings(NOTE_SCHEMAS);
    const gained = (await findings(foreign)).filter((line) => !before.includes(line));
    expect(gained).toContain(`error asyncapi-3-document-resolved: "type" property ${NOT_ALLOWED}`);
  }, 30_000);
});

describe('the channel an operation or a reply is on named anew, and the built-in rules', () => {
  const findings = async (text: string): Promise<string[]> =>
    (await lintSpecText(text, 'asyncapi', null)).findings.map(
      (finding) => `${finding.grade} ${finding.rule}: ${finding.message}`,
    );
  /** The name a row draws for the reference written at a place, and the pointers to the parts it can name instead. */
  const named = (text: string, key: string, ...at: string[]): Value & { others: readonly string[] } => {
    const value = values(text).find((run) => run.key === key && run.at.join('/') === at.join('/'));
    if (value === undefined) throw new Error(`the row ${key} draws no name written at ${at.join('/')}`);
    const kind = kindOf(text, value);
    if (kind.kind !== 'part') throw new Error(`${key} names no part at ${at.join('/')}`);
    return { ...value, others: kind.parts.filter((part) => !part.said).map((part) => part.written) };
  };
  const RECEIVE = 'asyncOperation:onNoteEvent';
  const SEND = 'asyncOperation:sendCreateNote';

  it('is written as a pointer on the reference’s own line, quoted, and the card reads the channel’s name', () => {
    const channel = named(NOTE_TOPICS, RECEIVE, 'operations', 'onNoteEvent', 'channel', '$ref');
    expect(channel.text).toBe('noteEvents');
    expect(channel.others).toEqual(['#/channels/noteCommands', '#/channels/noteReplies']);
    const next = write(NOTE_TOPICS, channel, '#/channels/noteReplies');
    const was = "  onNoteEvent:\n    action: receive\n    channel:\n      $ref: '#/channels/noteEvents'\n";
    expect(next).toBe(NOTE_TOPICS.replace(was, was.replace('noteEvents', 'noteReplies')));
    expect(named(next, RECEIVE, 'operations', 'onNoteEvent', 'channel', '$ref')).toMatchObject({
      text: 'noteReplies',
      others: ['#/channels/noteEvents', '#/channels/noteCommands'],
    });
    // The pointer the text says already is no edit.
    expect(planned(NOTE_TOPICS, channel, '#/channels/noteEvents')).toBeNull();
  });

  it('draws nothing new for any channel an operation that lists no message is put on', async () => {
    const before = await findings(NOTE_TOPICS);
    const channel = named(NOTE_TOPICS, RECEIVE, 'operations', 'onNoteEvent', 'channel', '$ref');
    for (const other of channel.others) {
      expect(await findings(write(NOTE_TOPICS, channel, other)), other).toEqual(before);
    }
  }, 30_000);

  it('draws nothing from the rules for the messages an operation, or a reply, still lists of the channel it was on', async () => {
    // The rules hold none for a listed message that is not its channel's: the text is written as picked and
    // the list stays the operation's to mend. Its card still reads the message it lists.
    const before = await findings(NOTE_TOPICS);
    const channel = named(NOTE_TOPICS, SEND, 'operations', 'sendCreateNote', 'channel', '$ref');
    const moved = write(NOTE_TOPICS, channel, '#/channels/noteEvents');
    expect(moved).toContain("      - $ref: '#/channels/noteCommands/messages/createNote'\n");
    expect(await findings(moved)).toEqual(before);
    expect(readSpecProblems(moved, 'asyncapi')).toEqual(readSpecProblems(NOTE_TOPICS, 'asyncapi'));
    const listed = (text: string) =>
      buildSpecRowCard(sourceOf(text), SEND)?.sections.flatMap((section) =>
        section.heading?.kind === 'text' ? [section.heading.text] : [],
      );
    expect(listed(moved)).toEqual(['createNote']);
    expect(listed(moved)).toEqual(listed(NOTE_TOPICS));
    const reply = named(NOTE_TOPICS, SEND, 'operations', 'sendCreateNote', 'reply', 'channel', '$ref');
    expect(await findings(write(NOTE_TOPICS, reply, '#/channels/noteEvents'))).toEqual(before);
  }, 30_000);
});
