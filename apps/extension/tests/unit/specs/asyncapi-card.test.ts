/**
 * An AsyncAPI part's card — read from the document through its reader:
 * what the part says, the parts it names as names that lead to them,
 * what refers to it, and what the card has no reading of as the file
 * wrote it; where a schema the part writes itself writes its plain
 * values — a field's type, a fact that is one value, the schema's own —
 * where it lists the fields it requires, and where a field of it writes
 * its description. A 2.x text's cards are `asyncapi-older-form`'s.
 */

import {
  buildSpecCard,
  buildSpecCardOf,
  readSpecCardSource,
  type SpecCard,
  type SpecCardSection,
} from '@openheaders/ui/workbench/components/specs/spec-card';
import { findSpecOutlineSpan, type SpecOutlineNode } from '@openheaders/ui/workbench/components/specs/spec-outline';
import { ASYNCAPI_30_MQTT_SCAFFOLD } from '@openheaders/ui/workbench/components/specs/spec-scaffold';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { describe, expect, it } from 'vitest';
import { NOTE_SCHEMAS } from '../../__fixtures__/asyncapi-note-schemas';
import { NOTE_TOPICS } from '../../__fixtures__/asyncapi-note-topics';

function groupsOf(text: string): SpecOutlineNode[] {
  const groups = buildSpecOutlineGroups(text, 'asyncapi');
  if (groups === null) throw new Error('the fixture does not parse');
  return groups;
}

/** The chain of keys down to the node with `key`. */
function chainTo(groups: readonly SpecOutlineNode[], key: string, above: string[] = []): string[] | null {
  for (const node of groups) {
    const chain = [...above, node.key];
    if (node.key === key) return chain;
    const below = chainTo(node.children, key, chain);
    if (below !== null) return below;
  }
  return null;
}

function everyChain(groups: readonly SpecOutlineNode[], above: string[] = []): string[][] {
  return groups.flatMap((node) => {
    const chain = [...above, node.key];
    return [chain, ...everyChain(node.children, chain)];
  });
}

/** The card of the part whose row goes by `key`; the document's head for no key. */
function cardOf(text: string, key?: string): SpecCard {
  const groups = groupsOf(text);
  const chain = key === undefined ? [] : chainTo(groups, key);
  if (chain === null) throw new Error(`the outline has no row ${key}`);
  return buildSpecCard(readSpecCardSource(text, 'asyncapi', groups), chain);
}

const card = (key?: string) => cardOf(NOTE_TOPICS, key);

function labelled(of: SpecCard, label: string): SpecCardSection {
  const section = of.sections.find((s) => s.heading?.kind === 'label' && s.heading.label === label);
  if (section === undefined) throw new Error(`the card has no ${label} section`);
  return section;
}

function grouped(of: SpecCard, outlineKey: string): SpecCardSection {
  const section = of.sections.find((s) => s.heading?.kind === 'group' && s.heading.outlineKey === outlineKey);
  if (section === undefined) throw new Error(`the card has no ${outlineKey} section`);
  return section;
}

function named(of: SpecCard, text: string): SpecCardSection {
  const section = of.sections.find((s) => s.heading?.kind === 'text' && s.heading.text === text);
  if (section === undefined) throw new Error(`the card has no ${text} section`);
  return section;
}

function fieldsOf(section: SpecCardSection) {
  if (section.kind !== 'fields') throw new Error('not a section of fields');
  return section.fields;
}

/**
 * The payload of a message a card says under its name: the section
 * itself where the message stands for a reusable one, its payload's own
 * where the message is written in place and says all a message says.
 */
function payloadIn(section: SpecCardSection): SpecCardSection {
  if (section.kind !== 'parts') return section;
  const payload = section.sections.find((s) => s.heading?.kind === 'label' && s.heading.label === 'payload');
  if (payload === undefined) throw new Error('the message says no payload');
  return payload;
}

function linksOf(section: SpecCardSection) {
  if (section.kind !== 'links') throw new Error('not a section of links');
  return section.links;
}

function linesOf(section: SpecCardSection) {
  if (section.kind !== 'lines') throw new Error('not a section of lines');
  return section.text;
}

const plain = (name: string, more: object = {}) => ({
  name,
  type: [],
  facts: [],
  required: false,
  deprecated: false,
  ...more,
});

describe('the head of an AsyncAPI document', () => {
  const head = card();

  it('says its title, version and description, and what it says beside them in its own keywords', () => {
    expect(head).toMatchObject({
      where: [],
      title: 'Note Topics',
      chip: 'AsyncAPI 3.0',
      subtitle: '2.0.0',
      description: 'Live changes to notes.',
      external: false,
    });
    expect(fieldsOf(head.sections[0])).toEqual([
      plain('contact', { type: [{ text: 'John Doe' }], facts: [{ text: 'john.doe@openheaders.io' }] }),
      plain('id', { type: [{ text: 'urn:openheaders:notes', at: ['id'] }] }),
      plain('defaultContentType', { type: [{ text: 'application/json', at: ['defaultContentType'] }] }),
    ]);
  });

  it('reads who it names as a name that leads to the web address beside it, an email by itself, the rest by keyword', () => {
    const text = [
      'asyncapi: 3.0.0',
      'info:',
      '  title: T',
      '  version: 1.0.0',
      '  contact:',
      '    name: John Doe',
      '    url: https://openheaders.io/team',
      '    email: john.doe@openheaders.io',
      '  license:',
      '    name: Apache 2.0',
      '    url: javascript:alert(1)',
      '    identifier: Apache-2.0',
      '',
    ].join('\n');
    // An address that is no web address leads nowhere: it reads as text after its keyword.
    expect(fieldsOf(cardOf(text).sections[0])).toEqual([
      plain('contact', {
        type: [{ text: 'John Doe', href: 'https://openheaders.io/team' }],
        facts: [{ text: 'john.doe@openheaders.io' }],
      }),
      plain('license', {
        type: [{ text: 'Apache 2.0' }],
        facts: [
          { keyword: 'url', text: 'javascript:alert(1)' },
          { keyword: 'identifier', text: 'Apache-2.0' },
        ],
      }),
    ]);
  });

  it('says where the text writes its title and its version, as it says of a plain fact', () => {
    expect(head.titleAt).toEqual(['info', 'title']);
    expect(head.subtitleAt).toEqual(['info', 'version']);
    // A part's title is its name, which is no value, and its quiet line is no one value of the text.
    const production = card('server:production');
    expect(production.title).toBe('production');
    expect([production.titleAt, production.subtitleAt]).toEqual([undefined, undefined]);
  });

  it('says no place for a title or a version the text writes another way, or not at all', () => {
    const headOf = (info: string[]) => cardOf(['asyncapi: 3.0.0', 'info:', ...info, ''].join('\n'));
    const places = ({ title, titleAt, subtitle, subtitleAt }: SpecCard) => [title, titleAt, subtitle, subtitleAt];
    // A number on one line is a plain value too: what it can be written as is asked by its place.
    expect(places(headOf(['  title: 7', '  version: 2.0']))).toEqual([
      '7',
      ['info', 'title'],
      '2',
      ['info', 'version'],
    ]);
    // A block text and a value over lines are written another way.
    expect(places(headOf(['  title: >-', '    Folded', '    title', '  version: one', '    two']))).toEqual([
      'Folded title',
      undefined,
      'one two',
      undefined,
    ]);
    // A text quoted on one line is a plain value, and says what it says.
    expect(places(headOf(["  title: 'Quoted: yes'", '  version: "2.0"']))).toEqual([
      'Quoted: yes',
      ['info', 'title'],
      '2.0',
      ['info', 'version'],
    ]);
    expect(places(headOf(['  description: No name']))).toEqual(['', undefined, undefined, undefined]);
    expect(places(headOf(["  title: ''", '  version: 1.0.0']))).toEqual(['', undefined, '1.0.0', ['info', 'version']]);
    expect(places(cardOf('asyncapi: 3.0.0\ninfo: {title: Flow, version: 1.0.0}\n'))).toEqual([
      'Flow',
      undefined,
      '1.0.0',
      undefined,
    ]);
    const json = JSON.stringify({ asyncapi: '3.0.0', info: { title: 'Json', version: '1.0.0' } });
    expect(places(cardOf(json))).toEqual(['Json', undefined, '1.0.0', undefined]);
  });

  it('says where the text writes its description, however many lines it runs over; a part says its own', () => {
    expect(head.descriptionAt).toEqual(['info', 'description']);
    expect(card('server:production').descriptionAt).toEqual(['servers', 'production', 'description']);
    expect(card('component:operationTraits:delivered').descriptionAt).toEqual([
      'components',
      'operationTraits',
      'delivered',
      'description',
    ]);
    const described = (...lines: string[]) =>
      cardOf(['asyncapi: 3.0.0', 'info:', '  title: T', '  version: 1.0.0', ...lines, ''].join('\n'));
    const places = ({ description, descriptionAt }: SpecCard) => [description, descriptionAt];
    expect(places(described('  description: |', '    One', '', '    - two'))).toEqual([
      'One\n\n- two\n',
      ['info', 'description'],
    ]);
    expect(places(described('  description: >-', '    Folded', '    text'))).toEqual([
      'Folded text',
      ['info', 'description'],
    ]);
    expect(places(described('  description: one', '    two'))).toEqual(['one two', ['info', 'description']]);
  });

  it('says a description’s place for a part of every kind that has a card of its own', () => {
    const text = NOTE_TOPICS.replace(
      '    summary: A note changed\n',
      '    summary: A note changed\n    description: O\n',
    )
      .replace('      title: Note event\n', '      title: Note event\n      description: M\n')
      .replace('    Note:\n      type: object\n', '    Note:\n      type: object\n      description: S\n')
      .replace('  operationTraits:\n', '  replies:\n    back:\n      description: R\n  operationTraits:\n');
    const at = (key: string) => cardOf(text, key).descriptionAt?.join('/');
    expect([
      at('server:production'),
      at('channel:noteEvents'),
      at('asyncOperation:onNoteEvent'),
      at('message:NoteEvent'),
      at('schema:Note'),
      at('component:replies:back'),
      at('component:securitySchemes:userPassword'),
    ]).toEqual([
      'servers/production/description',
      'channels/noteEvents/description',
      'operations/onNoteEvent/description',
      'components/messages/NoteEvent/description',
      'components/schemas/Note/description',
      'components/replies/back/description',
      'components/securitySchemes/userPassword/description',
    ]);
  });

  it('says no place for a description read through a reference, one that is no string, and one a page cannot write', () => {
    // A server that stands for a reusable one says that one's description, which is that one's to change.
    const text = NOTE_TOPICS.replace('    local:\n', '    local:\n      description: Local broker\n');
    expect(text).not.toBe(NOTE_TOPICS);
    const places = ({ description, descriptionAt }: SpecCard) => [description, descriptionAt];
    expect(places(cardOf(text, 'server:development'))).toEqual(['Local broker', undefined]);
    expect(places(cardOf(text, 'component:servers:local'))).toEqual([
      'Local broker',
      ['components', 'servers', 'local', 'description'],
    ]);
    // A part that says none says no place.
    expect(places(card('channel:noteCommands'))).toEqual([undefined, undefined]);
    const headOf = (info: string) => cardOf(`asyncapi: 3.0.0\ninfo:\n${info}`);
    expect(places(headOf('  title: T\n  version: 1.0.0\n  description: 5\n'))).toEqual(['5', undefined]);
    expect(places(cardOf('asyncapi: 3.0.0\ninfo: {title: T, version: 1.0.0, description: Flowed}\n'))).toEqual([
      'Flowed',
      undefined,
    ]);
    const json = JSON.stringify({ asyncapi: '3.0.0', info: { title: 'T', version: '1.0.0', description: 'Json' } });
    expect(places(cardOf(json))).toEqual(['Json', undefined]);
  });

  it('lists its tags as names that lead to them, each saying what it is for; a tag’s card says its name and what says the tag', () => {
    expect(grouped(head, 'tags')).toMatchObject({ headingKey: 'tags' });
    expect(linksOf(grouped(head, 'tags'))).toEqual([
      // One written as a reference says what its reusable tag says.
      { label: 'notes', outlineKey: 'tag:notes', detail: 'Notes and their changes' },
      { label: 'presence', outlineKey: 'tag:presence', detail: 'Who is online' },
    ]);
    const presence = card('tag:presence');
    expect(presence.lineFields).toEqual([
      plain('name', { type: [{ text: 'presence', at: ['info', 'tags', '1', 'name'] }] }),
    ]);
    expect(presence).toMatchObject({
      title: 'presence',
      description: 'Who is online',
      descriptionAt: ['info', 'tags', '1', 'description'],
    });
    expect(linksOf(labelled(presence, 'usedBy'))).toEqual([]);
    // One written as a reference stands for its reusable tag, and writes nothing of its own.
    const notes = card('tag:notes');
    expect(notes.ref).toEqual({ text: 'notes', outlineKey: 'component:tags:notes' });
    expect(notes.lineFields).toEqual([plain('name', { type: [{ text: 'notes' }] })]);
    expect(notes.descriptionAt).toBeUndefined();
  });

  it('says of a tag the parts that say it by its name, and leads a part’s own tag to the one the document lists', () => {
    const text = NOTE_TOPICS.replace(
      '  production:\n',
      '  production:\n    tags:\n      - name: presence\n      - name: elsewhere\n',
    );
    expect(linksOf(labelled(cardOf(text, 'tag:presence'), 'usedBy'))).toEqual([
      { label: 'production', outlineKey: 'server:production', detail: 'servers' },
    ]);
    // A part's tags are a section of their own, each a name: the one the document lists leads to it.
    const tagged = cardOf(text, 'server:production');
    expect(linksOf(grouped(tagged, 'tags'))).toEqual([
      { label: 'presence', outlineKey: 'tag:presence' },
      { label: 'elsewhere' },
    ]);
    expect(fieldsOf(tagged.sections[0]).some((field) => field.name === 'tags')).toBe(false);
  });

  it('lists its servers with host and protocol, and its operations with direction and address', () => {
    expect(grouped(head, 'servers')).toMatchObject({ headingKey: 'servers' });
    expect(linksOf(grouped(head, 'servers'))).toEqual([
      { label: 'production', outlineKey: 'server:production', detail: '{region}.mqtt.openheaders.io:8883 · mqtts' },
      { label: 'development', outlineKey: 'server:development', detail: 'localhost:1883 · mqtt' },
    ]);
    expect(grouped(head, 'operations')).toMatchObject({ headingKey: 'operations' });
    expect(linksOf(grouped(head, 'operations'))).toEqual([
      {
        label: 'onNoteEvent',
        outlineKey: 'asyncOperation:onNoteEvent',
        action: 'receive',
        detail: 'notes/{noteId}/events',
      },
      {
        label: 'sendCreateNote',
        outlineKey: 'asyncOperation:sendCreateNote',
        action: 'send',
        detail: 'notes/commands',
      },
    ]);
  });
});

describe('a server’s card', () => {
  const production = card('server:production');

  it('says where it is, its protocol, and its host with its pathname', () => {
    expect(production).toMatchObject({
      where: [{ text: 'servers', group: 'servers' }, { text: 'production' }],
      title: 'production',
      chip: 'MQTTS',
      url: { path: '{region}.mqtt.openheaders.io:8883/v2' },
      description: 'Public broker',
    });
    expect(production.ref).toBeUndefined();
    // A plain value the part writes itself says where: the names from the text's root down to it.
    expect(fieldsOf(production.sections[0])).toEqual([
      plain('protocolVersion', { type: [{ text: '5.0', at: ['servers', 'production', 'protocolVersion'] }] }),
    ]);
  });

  it('says the values its mark and its box are drawn from as fields too, as written and by where', () => {
    // The mark draws the protocol in capitals and the box the host with its pathname: a field says each as the text does.
    expect(production.lineFields).toEqual([
      plain('host', { type: [{ text: '{region}.mqtt.openheaders.io:8883', at: ['servers', 'production', 'host'] }] }),
      plain('pathname', { type: [{ text: '/v2', at: ['servers', 'production', 'pathname'] }] }),
      plain('protocol', { type: [{ text: 'mqtts', at: ['servers', 'production', 'protocol'] }] }),
    ]);
    // None of them is among the fields the card lists itself.
    const listed = production.sections.flatMap((section) => (section.kind === 'fields' ? section.fields : []));
    expect(listed.map((field) => field.name)).toEqual(['protocolVersion', 'region']);
    // A server that says no pathname lists none; one read through a reference says no place.
    expect(card('component:servers:local').lineFields?.map((field) => field.name)).toEqual(['host', 'protocol']);
    expect(card('server:development').lineFields).toEqual([
      plain('host', { type: [{ text: 'localhost:1883' }] }),
      plain('protocol', { type: [{ text: 'mqtt' }] }),
    ]);
  });

  it('names what a connection must carry and reads a variable through the reusable one it names', () => {
    expect(linksOf(labelled(production, 'authorization'))).toEqual([
      { label: 'userPassword', outlineKey: 'component:securitySchemes:userPassword' },
    ]);
    expect(fieldsOf(labelled(production, 'variables'))).toEqual([
      plain('region', {
        type: [{ text: 'region', outlineKey: 'component:serverVariables:region' }],
        facts: [
          { keyword: 'default', text: 'eu' },
          { keyword: 'enum', text: 'eu, us' },
        ],
      }),
    ]);
  });

  it('draws its bindings as the file’s own lines, under their heading', () => {
    expect(linesOf(labelled(production, 'bindings'))).toBe(
      'mqtt:\n  clientId: notes-client # as issued\n  keepAlive: 60',
    );
  });

  it('lists the channels on it: the ones that name it, and every one that names no server', () => {
    expect(grouped(production, 'channels')).toMatchObject({ headingKey: 'channels' });
    expect(linksOf(grouped(production, 'channels'))).toEqual([
      { label: 'noteEvents', outlineKey: 'channel:noteEvents', detail: 'notes/{noteId}/events' },
      { label: 'noteCommands', outlineKey: 'channel:noteCommands', detail: 'notes/commands' },
      { label: 'noteReplies', outlineKey: 'channel:noteReplies', detail: 'notes/replies' },
    ]);
    const development = card('server:development');
    expect(linksOf(grouped(development, 'channels')).map((link) => link.label)).toEqual([
      'noteCommands',
      'noteReplies',
    ]);
  });

  it('written as a reference, reads the reusable server and says which one it stands for', () => {
    expect(card('server:development')).toMatchObject({
      title: 'development',
      chip: 'MQTT',
      url: { path: 'localhost:1883' },
      ref: { text: 'local', outlineKey: 'component:servers:local' },
    });
  });
});

describe('a channel’s card', () => {
  const events = card('channel:noteEvents');
  const commands = card('channel:noteCommands');

  it('goes by its name with its address under it', () => {
    expect(events).toMatchObject({
      where: [{ text: 'channels', group: 'channels' }, { text: 'notes/{noteId}/events' }],
      title: 'noteEvents',
      url: { path: 'notes/{noteId}/events' },
      description: 'Every change to one note.',
    });
    expect(events.lineFields).toEqual([
      plain('address', { type: [{ text: 'notes/{noteId}/events', at: ['channels', 'noteEvents', 'address'] }] }),
    ]);
  });

  it('says no address as a field where it says none, or one that is no text', () => {
    const text = NOTE_TOPICS.replace('address: notes/commands', 'address: null');
    expect(text).not.toBe(NOTE_TOPICS);
    const unknown = cardOf(text, 'channel:noteCommands');
    expect(unknown.url).toBeUndefined();
    expect(unknown.lineFields).toBeUndefined();
  });

  it('lists the servers it names, and says so where it names none', () => {
    expect(linksOf(grouped(events, 'servers'))).toEqual([{ label: 'production', outlineKey: 'server:production' }]);
    expect(grouped(events, 'servers').note).toBeUndefined();
    expect(grouped(commands, 'servers')).toMatchObject({ links: [], note: 'everyServer', headingKey: 'servers' });
    // They say where the channel itself stands: a host that stands a part's fields in place stands them among those.
    expect(grouped(events, 'servers')).toMatchObject({ among: true });
    expect(grouped(commands, 'servers')).toMatchObject({ among: true });
    expect(grouped(card('asyncOperation:onNoteEvent'), 'components:operationTraits')).not.toHaveProperty('among');
  });

  it('says where it writes the list of its servers: where it writes one, and where it writes none yet', () => {
    expect(grouped(events, 'servers')).toMatchObject({ listAt: ['channels', 'noteEvents', 'servers'] });
    expect(grouped(commands, 'servers')).toMatchObject({ listAt: ['channels', 'noteCommands', 'servers'] });
  });

  it('says no place for a list written in flow style, nor for one of a channel read through a reference', () => {
    const flow = cardOf(
      NOTE_TOPICS.replace(
        "    servers:\n      - $ref: '#/servers/production'\n",
        "    servers: [{ $ref: '#/servers/production' }]\n",
      ),
      'channel:noteEvents',
    );
    expect(linksOf(grouped(flow, 'servers'))).toEqual([{ label: 'production', outlineKey: 'server:production' }]);
    expect(grouped(flow, 'servers')).not.toHaveProperty('listAt');
    const through = cardOf(
      NOTE_TOPICS.replace(
        '  noteCommands:\n',
        "  viaReference:\n    $ref: '#/components/channels/shared'\n  noteCommands:\n",
      ).replace(
        'components:\n',
        "components:\n  channels:\n    shared:\n      address: notes/shared\n      servers:\n        - $ref: '#/servers/production'\n",
      ),
      'channel:viaReference',
    );
    expect(linksOf(grouped(through, 'servers'))).toEqual([{ label: 'production', outlineKey: 'server:production' }]);
    expect(grouped(through, 'servers')).not.toHaveProperty('listAt');
  });

  it('reads a parameter through the reusable one it names', () => {
    expect(fieldsOf(grouped(events, 'components:parameters'))).toEqual([
      plain('noteId', {
        type: [{ text: 'noteId', outlineKey: 'component:parameters:noteId' }],
        facts: [{ keyword: 'location', text: '$message.payload#/id' }],
        description: "The note's number",
      }),
    ]);
  });

  it('lists the operations that name it, each with its direction', () => {
    expect(linksOf(grouped(events, 'operations'))).toEqual([
      { label: 'onNoteEvent', outlineKey: 'asyncOperation:onNoteEvent', action: 'receive', detail: 'A note changed' },
    ]);
  });

  it('reads each message it lists: the reusable one it stands for, its payload’s schema and fields', () => {
    expect(named(events, 'noteEvent')).toEqual({
      kind: 'fields',
      heading: { kind: 'text', text: 'noteEvent' },
      headingKey: 'channel:noteEvents:message:noteEvent',
      // The content type the reusable message says is the mark beside its name.
      chips: ['application/cloudevents+json'],
      ref: { text: 'NoteEvent', outlineKey: 'message:NoteEvent' },
      of: [{ text: 'Note', outlineKey: 'schema:Note' }],
      // Read through a reference, the fields are the reusable schema's to change: none says a place.
      fields: [
        plain('id', { type: [{ text: 'integer' }], required: true }),
        plain('state', { facts: [{ keyword: 'const', text: 'open' }] }),
      ],
    });
    const createNote = ['channels', 'noteCommands', 'messages', 'createNote'];
    const payload = [...createNote, 'payload', 'properties'];
    const requiredAt = [...createNote, 'payload', 'required'];
    // One the channel writes in place says all a message says, and the description it does not say yet.
    const written = named(commands, 'createNote');
    expect(written).toMatchObject({
      kind: 'parts',
      heading: { kind: 'text', text: 'createNote' },
      headingKey: 'channel:noteCommands:message:createNote',
      chips: [],
      describes: { path: createNote, keyword: 'description' },
    });
    expect(written).not.toHaveProperty('moreAt');
    const said = written.kind === 'parts' ? written.sections : [];
    // Its facts, the place of its traits' list, its headers, its payload, an example made of that, then its tags,
    // its docs and its bindings: each heading there though the message says nothing under it.
    expect(said.map(({ heading }) => (heading?.kind === 'label' ? heading.label : (heading?.kind ?? null)))).toEqual([
      null,
      'group',
      'headerParameters',
      'payload',
      'example',
      'group',
      'group',
      'bindings',
    ]);
    expect(said.map((section) => section.lacks?.keyword ?? null)).toEqual([
      null,
      null,
      'headers',
      null,
      null,
      'tags',
      'externalDocs',
      'bindings',
    ]);
    // What else it does not say yet stands after what it says, what names it first.
    const unsaid = (keyword: string) => plain(keyword, { lacks: { path: createNote, keyword } });
    expect(fieldsOf(said[0])).toEqual([
      plain('summary', { type: [{ text: 'The fields a new note carries', at: [...createNote, 'summary'] }] }),
      unsaid('name'),
      unsaid('title'),
      unsaid('contentType'),
      unsaid('correlationId'),
    ]);
    expect(said[3]).toEqual({
      kind: 'fields',
      heading: { kind: 'label', label: 'payload' },
      chips: [],
      of: [],
      fields: [
        // The channel writes the message itself: a field, its type and a fact that is one value say where,
        // and every field where its schema lists the ones it requires.
        plain('title', {
          type: [{ text: 'string', at: [...payload, 'title', 'type'] }],
          facts: [
            { keyword: 'maxLength', text: '120', at: [...payload, 'title', 'maxLength'] },
            { keyword: 'examples', text: 'Release checklist' },
          ],
          required: true,
          at: [...payload, 'title'],
          requiredAt,
        }),
        // An empty word reads as JSON writes it, which is not what the text says: no place.
        plain('body', {
          type: [{ text: 'string', at: [...payload, 'body', 'type'] }],
          facts: [{ keyword: 'default', text: '""' }],
          at: [...payload, 'body'],
          requiredAt,
        }),
      ],
    });
  });

  it('names a payload of another file as written and says the card names one', () => {
    expect(payloadIn(named(commands, 'ping'))).toMatchObject({
      of: [{ text: 'shared.yaml#/Ping', external: true }],
      fields: [],
    });
    expect(commands.external).toBe(true);
    expect(events.external).toBe(false);
  });
});

describe('an operation’s card', () => {
  const receive = card('asyncOperation:onNoteEvent');
  const send = card('asyncOperation:sendCreateNote');

  it('says its direction, its channel as a name that leads there, and the address a message goes to', () => {
    expect(receive).toMatchObject({ title: 'onNoteEvent', action: 'receive', url: { path: 'notes/{noteId}/events' } });
    expect(fieldsOf(receive.sections[0])).toEqual([
      plain('channel', {
        // The name leads to the channel and says where the operation writes the reference to it.
        type: [
          {
            text: 'noteEvents',
            outlineKey: 'channel:noteEvents',
            at: ['operations', 'onNoteEvent', 'channel', '$ref'],
          },
        ],
        facts: [{ text: 'notes/{noteId}/events' }],
      }),
      plain('summary', { type: [{ text: 'A note changed', at: ['operations', 'onNoteEvent', 'summary'] }] }),
    ]);
    expect(send).toMatchObject({ action: 'send', url: { path: 'notes/commands' } });
    // The address in its box is its channel's to say, so the operation says no field for it: its direction alone.
    expect(receive.lineFields).toEqual([
      plain('action', { type: [{ text: 'receive', at: ['operations', 'onNoteEvent', 'action'] }] }),
    ]);
    expect(send.lineFields).toEqual([
      plain('action', { type: [{ text: 'send', at: ['operations', 'sendCreateNote', 'action'] }] }),
    ]);
    // Neither is among the fields the card lists itself.
    expect(fieldsOf(receive.sections[0]).map((field) => field.name)).toEqual(['channel', 'summary']);
  });

  it('names its traits, each leading to its part', () => {
    expect(linksOf(grouped(receive, 'components:operationTraits'))).toEqual([
      { label: 'delivered', outlineKey: 'component:operationTraits:delivered' },
    ]);
  });

  it('says where it writes the list of its traits: with the names it lists, as the place alone where it lists none', () => {
    expect(grouped(receive, 'components:operationTraits')).toMatchObject({
      listAt: ['operations', 'onNoteEvent', 'traits'],
    });
    expect(grouped(send, 'components:operationTraits')).toEqual({
      kind: 'links',
      heading: { kind: 'group', outlineKey: 'components:operationTraits', text: 'traits' },
      chips: [],
      links: [],
      listAt: ['operations', 'sendCreateNote', 'traits'],
    });
    // A trait written in place is no name: the section is the place alone.
    const inPlace = cardOf(
      NOTE_TOPICS.replace(
        "      - $ref: '#/components/operationTraits/delivered'\n",
        '      - description: Kept for a day\n',
      ),
      'asyncOperation:onNoteEvent',
    );
    expect(grouped(inPlace, 'components:operationTraits')).toMatchObject({
      links: [],
      listAt: ['operations', 'onNoteEvent', 'traits'],
    });
  });

  it('says no place for traits written in flow style, nor for those of an operation read through a reference', () => {
    const traits = (of: SpecCard) =>
      of.sections.filter((s) => s.heading?.kind === 'group' && s.heading.outlineKey === 'components:operationTraits');
    const flow = cardOf(
      NOTE_TOPICS.replace(
        "    traits:\n      - $ref: '#/components/operationTraits/delivered'\n",
        "    traits: [{ $ref: '#/components/operationTraits/delivered' }]\n",
      ),
      'asyncOperation:onNoteEvent',
    );
    expect(traits(flow)).toHaveLength(1);
    expect(traits(flow)[0]).toMatchObject({ links: [{ label: 'delivered' }] });
    expect(traits(flow)[0]).not.toHaveProperty('listAt');
    const referred = NOTE_TOPICS.replace(
      '  sendCreateNote:\n',
      "  viaReference:\n    $ref: '#/components/operations/shared'\n  sendCreateNote:\n",
    ).replace(
      'components:\n',
      "components:\n  operations:\n    shared:\n      action: send\n      channel:\n        $ref: '#/channels/noteEvents'\n      reply:\n        channel:\n          $ref: '#/channels/noteReplies'\n",
    );
    // It lists none, and a list it could write is the reusable operation's: no section at all.
    expect(traits(cardOf(referred, 'asyncOperation:viaReference'))).toEqual([]);
    expect(traits(cardOf(referred, 'component:operations:shared'))).toMatchObject([
      { links: [], listAt: ['components', 'operations', 'shared', 'traits'] },
    ]);
    // Its reply's messages, written in the operation it stands for, are that operation's too.
    const messagesOf = (of: SpecCard) => fieldsOf(labelled(of, 'reply')).filter((field) => field.name === 'messages');
    expect(messagesOf(cardOf(referred, 'asyncOperation:viaReference'))).toEqual([]);
    expect(messagesOf(cardOf(referred, 'component:operations:shared'))).toEqual([
      plain('messages', { listAt: ['components', 'operations', 'shared', 'reply', 'messages'] }),
    ]);
  });

  it('takes every message of its channel where it lists none, and says so', () => {
    expect(grouped(receive, 'components:messages')).toMatchObject({ kind: 'links', links: [], note: 'everyMessage' });
    expect(named(receive, 'noteEvent')).toMatchObject({ headingKey: 'channel:noteEvents:message:noteEvent' });
  });

  it('reads only the messages it lists where it lists some', () => {
    expect(send.sections.some((s) => s.note === 'everyMessage')).toBe(false);
    expect(named(send, 'createNote')).toMatchObject({ headingKey: 'channel:noteCommands:message:createNote' });
    expect(send.sections.some((s) => s.heading?.kind === 'text' && s.heading.text === 'ping')).toBe(false);
    expect(send.external).toBe(false);
  });

  it('says where it writes the list of its messages: with its note where it lists none, as the place alone where it lists some', () => {
    expect(grouped(receive, 'components:messages')).toMatchObject({
      note: 'everyMessage',
      listAt: ['operations', 'onNoteEvent', 'messages'],
    });
    const place = grouped(send, 'components:messages');
    expect(place).toEqual({
      kind: 'links',
      heading: { kind: 'group', outlineKey: 'components:messages', text: 'messages' },
      chips: [],
      links: [],
      listAt: ['operations', 'sendCreateNote', 'messages'],
    });
    // The place leads the messages it lists.
    expect(send.sections.indexOf(place)).toBe(send.sections.indexOf(named(send, 'createNote')) - 1);
  });

  it('says no place for a list written in flow style, nor for one of an operation read through a reference', () => {
    const flow = cardOf(
      NOTE_TOPICS.replace(
        "    messages:\n      - $ref: '#/channels/noteCommands/messages/createNote'\n",
        "    messages: [{ $ref: '#/channels/noteCommands/messages/createNote' }]\n",
      ),
      'asyncOperation:sendCreateNote',
    );
    expect(named(flow, 'createNote')).toMatchObject({ headingKey: 'channel:noteCommands:message:createNote' });
    expect(
      flow.sections.some((s) => s.heading?.kind === 'group' && s.heading.outlineKey === 'components:messages'),
    ).toBe(false);
    const through = cardOf(
      NOTE_TOPICS.replace(
        '  sendCreateNote:\n',
        "  viaReference:\n    $ref: '#/components/operations/shared'\n  sendCreateNote:\n",
      ).replace(
        'components:\n',
        "components:\n  operations:\n    shared:\n      action: send\n      channel:\n        $ref: '#/channels/noteEvents'\n",
      ),
      'asyncOperation:viaReference',
    );
    expect(grouped(through, 'components:messages')).toMatchObject({ note: 'everyMessage' });
    expect(grouped(through, 'components:messages')).not.toHaveProperty('listAt');
  });

  it('reads its reply: the channel, where the address comes from, the messages', () => {
    expect(fieldsOf(labelled(send, 'reply'))).toEqual([
      plain('channel', {
        type: [
          {
            text: 'noteReplies',
            outlineKey: 'channel:noteReplies',
            at: ['operations', 'sendCreateNote', 'reply', 'channel', '$ref'],
          },
        ],
        facts: [{ text: 'notes/replies' }],
      }),
      plain('address', { facts: [{ text: '$message.header#/replyTo' }] }),
      // The names it lists, and where the reply writes the list of them.
      plain('messages', {
        type: [{ text: 'noteCreated', outlineKey: 'channel:noteReplies:message:noteCreated' }],
        listAt: ['operations', 'sendCreateNote', 'reply', 'messages'],
      }),
    ]);
    // An operation that says none has the section all the same: it holds nothing, and says what writes one.
    expect(labelled(receive, 'reply')).toEqual({
      kind: 'fields',
      heading: { kind: 'label', label: 'reply' },
      chips: [],
      of: [],
      fields: [],
      lacks: { path: ['operations', 'onNoteEvent'], keyword: 'reply' },
    });
  });

  it('keeps its reply’s `messages` as the list’s place alone where the reply lists none', () => {
    const LISTED = "      messages:\n        - $ref: '#/channels/noteReplies/messages/noteCreated'\n";
    const messagesOf = (text: string) =>
      fieldsOf(labelled(cardOf(text, 'asyncOperation:sendCreateNote'), 'reply')).filter(
        (field) => field.name === 'messages',
      );
    expect(messagesOf(NOTE_TOPICS.replace(LISTED, ''))).toEqual([
      plain('messages', { listAt: ['operations', 'sendCreateNote', 'reply', 'messages'] }),
    ]);
    // Written in flow style, the list is the names alone; none written so is no field.
    const flow = NOTE_TOPICS.replace(
      LISTED,
      "      messages: [{ $ref: '#/channels/noteReplies/messages/noteCreated' }]\n",
    );
    expect(flow).not.toBe(NOTE_TOPICS);
    expect(messagesOf(flow)).toEqual([
      plain('messages', { type: [{ text: 'noteCreated', outlineKey: 'channel:noteReplies:message:noteCreated' }] }),
    ]);
    expect(messagesOf(NOTE_TOPICS.replace(LISTED, '      messages: []\n'))).toEqual([]);
  });

  it('names a channel the text does not hold without a lead, and goes to no address', () => {
    const text = NOTE_TOPICS.replace("$ref: '#/channels/noteEvents'", "$ref: '#/channels/gone'");
    const lost = cardOf(text, 'asyncOperation:onNoteEvent');
    // The reference is still the operation's to write anew: it says where.
    expect(fieldsOf(lost.sections[0])[0]).toEqual(
      plain('channel', { type: [{ text: 'gone', at: ['operations', 'onNoteEvent', 'channel', '$ref'] }] }),
    );
    expect(lost.url).toBeUndefined();
  });

  it('says where its channel’s reference is written only where it writes the reference itself, on one line', () => {
    const channelRun = (of: SpecCard) => fieldsOf(of.sections[0]).find((field) => field.name === 'channel')?.type[0];
    // An operation written as a reference reads another's channel: that operation's to change.
    const referred = NOTE_TOPICS.replace(
      'components:\n',
      "  viaRef:\n    $ref: '#/components/operations/shared'\ncomponents:\n  operations:\n    shared:\n      action: send\n      channel:\n        $ref: '#/channels/noteCommands'\n      reply:\n        channel:\n          $ref: '#/channels/noteReplies'\n",
    );
    expect(channelRun(cardOf(referred, 'asyncOperation:viaRef'))).toEqual({
      text: 'noteCommands',
      outlineKey: 'channel:noteCommands',
    });
    // Its reply's channel, written in place in the operation it stands for, is that operation's too.
    expect(fieldsOf(labelled(cardOf(referred, 'asyncOperation:viaRef'), 'reply'))[0].type).toEqual([
      { text: 'noteReplies', outlineKey: 'channel:noteReplies' },
    ]);
    // The reusable operation itself writes both.
    const shared = ['components', 'operations', 'shared'];
    const own = cardOf(referred, 'component:operations:shared');
    expect(channelRun(own)).toEqual({
      text: 'noteCommands',
      outlineKey: 'channel:noteCommands',
      at: [...shared, 'channel', '$ref'],
    });
    expect(fieldsOf(labelled(own, 'reply'))[0].type).toEqual([
      { text: 'noteReplies', outlineKey: 'channel:noteReplies', at: [...shared, 'reply', 'channel', '$ref'] },
    ]);
    // A reference written in flow style is no value a page writes alone.
    const flow = NOTE_TOPICS.replace(
      "    channel:\n      $ref: '#/channels/noteEvents'\n",
      "    channel: { $ref: '#/channels/noteEvents' }\n",
    );
    expect(flow).not.toBe(NOTE_TOPICS);
    expect(channelRun(cardOf(flow, 'asyncOperation:onNoteEvent'))).toEqual({
      text: 'noteEvents',
      outlineKey: 'channel:noteEvents',
    });
  });

  it('says where a reusable reply writes its channel’s reference, and none for a reply read through one', () => {
    const text = NOTE_TOPICS.replace(
      'components:\n',
      "components:\n  replies:\n    back:\n      channel:\n        $ref: '#/channels/noteReplies'\n",
    ).replace(
      "    reply:\n      address:\n        location: $message.header#/replyTo\n      channel:\n        $ref: '#/channels/noteReplies'\n      messages:\n        - $ref: '#/channels/noteReplies/messages/noteCreated'\n",
      "    reply:\n      $ref: '#/components/replies/back'\n",
    );
    expect(fieldsOf(cardOf(text, 'component:replies:back').sections[0])[0].type).toEqual([
      {
        text: 'noteReplies',
        outlineKey: 'channel:noteReplies',
        at: ['components', 'replies', 'back', 'channel', '$ref'],
      },
    ]);
    expect(fieldsOf(labelled(cardOf(text, 'asyncOperation:sendCreateNote'), 'reply'))[0].type).toEqual([
      { text: 'noteReplies', outlineKey: 'channel:noteReplies' },
    ]);
    // The list of its messages is the reusable reply's to write: its own card says where, the operation's none.
    expect(fieldsOf(cardOf(text, 'component:replies:back').sections[0])[1]).toEqual(
      plain('messages', { listAt: ['components', 'replies', 'back', 'messages'] }),
    );
    expect(
      fieldsOf(labelled(cardOf(text, 'asyncOperation:sendCreateNote'), 'reply')).map((field) => field.name),
    ).toEqual(['channel']);
  });
});

describe('a message’s card', () => {
  const reusable = card('message:NoteEvent');
  const listed = card('channel:noteCommands:message:createNote');

  it('wears its content type, its own before the document’s', () => {
    expect(reusable.chip).toBe('application/cloudevents+json');
    expect(listed.chip).toBe('application/json');
  });

  it('says the content type it writes itself as a field, and none for the document’s', () => {
    expect(reusable.lineFields).toEqual([
      plain('contentType', {
        type: [{ text: 'application/cloudevents+json', at: ['components', 'messages', 'NoteEvent', 'contentType'] }],
      }),
    ]);
    // The mark is the document's default: the head's to say, no value of the message.
    expect(listed.lineFields).toBeUndefined();
    // Listed by reference, the content type is the reusable message's to change.
    expect(card('channel:noteEvents:message:noteEvent').lineFields).toEqual([
      plain('contentType', { type: [{ text: 'application/cloudevents+json' }] }),
    ]);
  });

  it('says a map of plain values on one line, in the document’s keywords', () => {
    expect(fieldsOf(reusable.sections[0])).toEqual([
      plain('title', { type: [{ text: 'Note event', at: ['components', 'messages', 'NoteEvent', 'title'] }] }),
      plain('correlationId', { facts: [{ keyword: 'location', text: '$message.header#/correlationId' }] }),
    ]);
  });

  it('reads its headers and its payload as fields, a named schema leading to its part', () => {
    expect(labelled(reusable, 'headerParameters')).toMatchObject({
      of: [],
      // Written in place, a header's type says where; the payload names a schema, whose fields say none.
      fields: [
        plain('replyTo', {
          type: [
            {
              text: 'string',
              at: ['components', 'messages', 'NoteEvent', 'headers', 'properties', 'replyTo', 'type'],
            },
          ],
        }),
      ],
    });
    expect(labelled(reusable, 'payload')).toMatchObject({
      of: [{ text: 'Note', outlineKey: 'schema:Note' }],
      fields: [
        plain('id', { type: [{ text: 'integer' }], required: true }),
        plain('state', { facts: [{ keyword: 'const', text: 'open' }] }),
      ],
    });
  });

  it('shows the example the document wrote, and makes one from the schema where it wrote none', () => {
    expect(labelled(reusable, 'example')).toMatchObject({ kind: 'lines', text: '{\n  "id": 42\n}' });
    expect(labelled(reusable, 'example').note).toBeUndefined();
    expect(labelled(listed, 'example')).toMatchObject({
      kind: 'lines',
      text: '{\n  "title": "Release checklist",\n  "body": ""\n}',
      note: 'madeFromSchema',
    });
  });

  it('written in a channel, says what names it only where an operation does', () => {
    expect(linksOf(labelled(listed, 'usedBy'))).toEqual([
      { label: 'sendCreateNote', outlineKey: 'asyncOperation:sendCreateNote', detail: 'operations' },
    ]);
    const ping = card('channel:noteCommands:message:ping');
    expect(ping.sections.some((s) => s.heading?.kind === 'label' && s.heading.label === 'usedBy')).toBe(false);
    expect(ping.sections.some((s) => s.heading?.kind === 'label' && s.heading.label === 'example')).toBe(false);
    expect(ping.external).toBe(true);
  });

  it('listed by reference, reads the reusable message and says which one it stands for', () => {
    expect(card('channel:noteEvents:message:noteEvent')).toMatchObject({
      title: 'noteEvent',
      chip: 'application/cloudevents+json',
      ref: { text: 'NoteEvent', outlineKey: 'message:NoteEvent' },
    });
  });

  it('says where it writes the list of its traits, and names the ones it lists', () => {
    const traits = (of: SpecCard) =>
      of.sections.filter((s) => s.heading?.kind === 'group' && s.heading.outlineKey === 'components:messageTraits');
    const place = {
      kind: 'links',
      heading: { kind: 'group', outlineKey: 'components:messageTraits', text: 'traits' },
      chips: [],
      links: [],
    };
    expect(traits(reusable)).toEqual([{ ...place, listAt: ['components', 'messages', 'NoteEvent', 'traits'] }]);
    expect(traits(listed)).toEqual([
      { ...place, listAt: ['channels', 'noteCommands', 'messages', 'createNote', 'traits'] },
    ]);
    // Listed by reference, a list it could write is the reusable message's.
    expect(traits(card('channel:noteEvents:message:noteEvent'))).toEqual([]);
    const traced = cardOf(
      NOTE_TOPICS.replace(
        '    NoteEvent:\n      title: Note event\n',
        "    NoteEvent:\n      title: Note event\n      traits:\n        - $ref: '#/components/messageTraits/traced'\n        - $ref: 'shared.yaml#/traits/audited'\n",
      ).replace(
        '  operationTraits:\n',
        '  messageTraits:\n    traced:\n      contentType: application/json\n  operationTraits:\n',
      ),
      'message:NoteEvent',
    );
    expect(traits(traced)).toEqual([
      {
        ...place,
        links: [
          { label: 'traced', outlineKey: 'component:messageTraits:traced' },
          { label: 'shared.yaml#/traits/audited', external: true },
        ],
        listAt: ['components', 'messages', 'NoteEvent', 'traits'],
      },
    ]);
  });
});

describe('a reusable part’s card', () => {
  it('reads a schema’s fields and what refers to it, each by the section it is written in', () => {
    const note = card('schema:Note');
    expect(note).toMatchObject({ title: 'Note', chip: 'object' });
    expect(fieldsOf(note.sections[0]).map((field) => field.name)).toEqual(['id', 'state']);
    expect(linksOf(labelled(note, 'usedBy'))).toEqual([
      { label: 'noteReplies', outlineKey: 'channel:noteReplies', detail: 'channels' },
      { label: 'NoteEvent', outlineKey: 'message:NoteEvent', detail: 'messages' },
    ]);
  });

  it('wears a type it says, and keeps the section, empty, where nothing refers to it', () => {
    const scheme = card('component:securitySchemes:userPassword');
    expect(scheme).toMatchObject({
      where: [
        { text: 'components', group: 'components' },
        { text: 'securitySchemes', group: 'components:securitySchemes' },
        { text: 'userPassword' },
      ],
      title: 'userPassword',
      chip: 'userPassword',
      description: "The broker's user name and password",
    });
    expect(scheme.sections).toEqual([
      {
        kind: 'links',
        heading: { kind: 'label', label: 'usedBy' },
        chips: [],
        links: [{ label: 'production', outlineKey: 'server:production', detail: 'servers' }],
      },
    ]);
    expect(linksOf(labelled(card('component:securitySchemes:clientCertificate'), 'usedBy'))).toEqual([]);
    // The type its mark says is a field too, and so is a schema's.
    expect(scheme.lineFields).toEqual([
      plain('type', {
        type: [{ text: 'userPassword', at: ['components', 'securitySchemes', 'userPassword', 'type'] }],
      }),
    ]);
    expect(card('schema:Note').lineFields).toEqual([
      plain('type', { type: [{ text: 'object', at: ['components', 'schemas', 'Note', 'type'] }] }),
    ]);
    expect(card('component:serverVariables:region').lineFields).toBeUndefined();
  });

  it('says a list of plain values on one line, and names a use that is no part by its section', () => {
    const region = card('component:serverVariables:region');
    expect(fieldsOf(region.sections[0])).toEqual([
      plain('enum', { type: [{ text: 'eu, us' }] }),
      plain('default', { type: [{ text: 'eu', at: ['components', 'serverVariables', 'region', 'default'] }] }),
    ]);
    const docs =
      'asyncapi: 3.0.0\ninfo:\n  title: T\n  version: 1.0.0\n  externalDocs:\n    $ref: "#/components/externalDocs/guide"\ncomponents:\n  externalDocs:\n    guide:\n      url: https://openheaders.io/docs\n';
    expect(linksOf(labelled(cardOf(docs, 'component:externalDocs:guide'), 'usedBy'))).toEqual([{ label: 'info' }]);
    // A tag the document lists as a reference is a part, and names its reusable tag as one.
    expect(linksOf(labelled(card('component:tags:notes'), 'usedBy'))).toEqual([
      { label: 'notes', outlineKey: 'tag:notes', detail: 'tags' },
    ]);
  });

  it('reads a reusable server as a server, and says what stands for it in place of the channels on it', () => {
    const local = card('component:servers:local');
    expect(local).toMatchObject({ title: 'local', chip: 'MQTT', url: { path: 'localhost:1883' } });
    // It says a host and a protocol alone: every section but the last holds nothing, and says what writes its first.
    expect(local.sections.map((section) => section.lacks?.keyword ?? null)).toEqual([
      'variables',
      'security',
      'tags',
      'externalDocs',
      'bindings',
      null,
    ]);
    expect(local.sections[local.sections.length - 1]).toEqual({
      kind: 'links',
      heading: { kind: 'label', label: 'usedBy' },
      chips: [],
      links: [{ label: 'development', outlineKey: 'server:development', detail: 'servers' }],
    });
  });
});

describe('the sections a server, a channel and an operation always have', () => {
  const lacks = (of: SpecCard) => of.sections.map((section) => section.lacks?.keyword ?? null);

  it('hold nothing where the part says none and the text takes it, each where what the part would say stands', () => {
    const commands = card('channel:noteCommands');
    // Its servers, its parameters, its two messages, its tags, docs and bindings, then who is on it.
    expect(lacks(commands)).toEqual([null, 'parameters', null, null, 'tags', 'externalDocs', 'bindings', null]);
    expect(commands.sections[1]).toEqual({
      kind: 'fields',
      heading: { kind: 'group', outlineKey: 'components:parameters', text: 'parameters' },
      chips: [],
      of: [],
      fields: [],
      lacks: { path: ['channels', 'noteCommands'], keyword: 'parameters' },
    });
    expect(commands.sections[commands.sections.length - 1]).toMatchObject({ kind: 'links', headingKey: 'operations' });
    // An operation: its facts, its messages, then its reply, its sign-in, its traits, its tags, docs and bindings.
    expect(lacks(card('asyncOperation:onNoteEvent'))).toEqual([
      null,
      null,
      null,
      'reply',
      'security',
      null,
      'tags',
      'externalDocs',
      'bindings',
    ]);
  });

  it('say none for a part read through a reference: what it would say is that part’s', () => {
    expect(lacks(card('server:development')).every((keyword) => keyword === null)).toBe(true);
  });

  it('are a message’s too where its holder writes it in place, and none where the message is another part’s to change', () => {
    const lacksIn = (section: SpecCardSection) =>
      section.kind === 'parts' ? section.sections.map((inner) => inner.lacks?.keyword ?? null) : [];
    const at = ['channels', 'noteCommands', 'messages', 'ping'];
    const ping = named(card('channel:noteCommands'), 'ping');
    // Its facts, the place of its traits' list, its headers, its payload, then its tags, docs and bindings.
    expect(lacksIn(ping)).toEqual([null, null, 'headers', null, 'tags', 'externalDocs', 'bindings']);
    // It says no fact yet: each it can say stands among them, and its description is its entry's to say.
    expect(ping.kind === 'parts' ? fieldsOf(ping.sections[0]) : []).toEqual(
      ['name', 'title', 'summary', 'contentType', 'correlationId'].map((keyword) =>
        plain(keyword, { lacks: { path: at, keyword } }),
      ),
    );
    expect(ping).toMatchObject({ describes: { path: at, keyword: 'description' } });
    // In the card of an operation that lists it, a message is its channel's to change.
    const listed = named(card('asyncOperation:sendCreateNote'), 'createNote');
    expect(lacksIn(listed).every((keyword) => keyword === null)).toBe(true);
    expect(listed).not.toHaveProperty('describes');
    expect(listed.kind === 'parts' ? fieldsOf(listed.sections[0]).map(({ name }) => name) : []).toEqual(['summary']);
    // A reusable message's own card stands none: its row's foot lists what it lacks.
    expect(card('message:NoteEvent').sections.every((section) => section.lacks === undefined)).toBe(true);
  });

  it('say a message’s tags, docs and bindings as its holder says its own, where a holder’s card says the message', () => {
    const text = NOTE_TOPICS.replace(
      '      ping:\n',
      '      ping:\n        tags:\n          - name: presence\n        bindings:\n          mqtt:\n            qos: 1\n',
    );
    expect(text).not.toBe(NOTE_TOPICS);
    const ping = named(cardOf(text, 'channel:noteCommands'), 'ping');
    const said = ping.kind === 'parts' ? ping.sections : [];
    const tags = said.find((section) => section.heading?.kind === 'group' && section.heading.outlineKey === 'tags');
    expect(tags).toMatchObject({ kind: 'links', links: [{ label: 'presence', outlineKey: 'tag:presence' }] });
    const bindings = said.find((section) => section.heading?.kind === 'label' && section.heading.label === 'bindings');
    expect(bindings).toMatchObject({ kind: 'lines', text: 'mqtt:\n  qos: 1' });
    // Its facts say no tag: the section does.
    expect(fieldsOf(said[0]).map(({ name }) => name)).not.toContain('tags');
  });

  it('say a part’s docs as plain values, each where the part writes it, and its tags as names', () => {
    const text = NOTE_TOPICS.replace(
      '  production:\n',
      '  production:\n    externalDocs:\n      url: https://openheaders.io/docs\n      description: The broker’s manual\n',
    );
    const docs = grouped(cardOf(text, 'server:production'), 'components:externalDocs');
    expect(docs).toMatchObject({ kind: 'fields', keywords: true });
    expect(docs.lacks).toBeUndefined();
    expect(fieldsOf(docs)).toEqual([
      plain('url', {
        type: [{ text: 'https://openheaders.io/docs', at: ['servers', 'production', 'externalDocs', 'url'] }],
      }),
      plain('description', {
        type: [{ text: 'The broker’s manual', at: ['servers', 'production', 'externalDocs', 'description'] }],
      }),
    ]);
    // A section the part says is none it lacks: the others stand as they did.
    expect(lacks(cardOf(text, 'server:production'))).toEqual([null, null, null, 'tags', null, null, null]);
  });

  it('say what a part names by a reference as the name that leads to it', () => {
    const text = NOTE_TOPICS.replace(
      '  production:\n',
      "  production:\n    externalDocs:\n      $ref: '#/components/externalDocs/manual'\n",
    ).replace('components:\n', 'components:\n  externalDocs:\n    manual:\n      url: https://openheaders.io/docs\n');
    expect(linksOf(grouped(cardOf(text, 'server:production'), 'components:externalDocs'))).toEqual([
      { label: 'manual', outlineKey: 'component:externalDocs:manual' },
    ]);
  });
});

describe('a schema’s card, and a schema a part writes in place', () => {
  const of = (key: string) => cardOf(NOTE_SCHEMAS, key);
  const schema = (name: string) => ['components', 'schemas', name];
  const typed = (text: string, ...at: string[]) => ({ text, at });

  it('stands its properties under their keyword, apart from what the schema says of itself', () => {
    const note = of('schema:Note');
    expect(note.sections[0]).toMatchObject({ kind: 'fields', heading: { kind: 'text', text: 'properties' }, of: [] });
    expect(note.lineFields).toEqual([plain('type', { type: [typed('object', ...schema('Note'), 'type')] })]);
    // A schema that only implies its type writes none: its mark says it, and no field does.
    const implied = of('schema:Implied');
    expect(implied.chip).toBe('object');
    expect(implied.lineFields).toBeUndefined();
    expect(named(implied, 'properties')).toMatchObject({ fields: [{ name: 'only' }] });
  });

  it('says where a field writes its type and each fact that is one value', () => {
    const at = [...schema('Note'), 'properties'];
    const requiredAt = [...schema('Note'), 'required'];
    const [id, state, pinned] = fieldsOf(named(of('schema:Note'), 'properties'));
    expect(id).toEqual(
      plain('id', {
        type: [typed('integer', ...at, 'id', 'type')],
        // A fact that reads by itself says no keyword, and says where it is written as any other.
        facts: [
          { text: 'int64', at: [...at, 'id', 'format'] },
          { keyword: 'minimum', text: '1', at: [...at, 'id', 'minimum'] },
        ],
        required: true,
        at: [...at, 'id'],
        requiredAt,
      }),
    );
    expect(state).toEqual(
      plain('state', {
        type: [typed('string', ...at, 'state', 'type')],
        // A list is no one value: it says where the list is written, for a page that adds to it and takes from it.
        facts: [
          { keyword: 'default', text: 'open', at: [...at, 'state', 'default'] },
          { keyword: 'enum', text: 'open, done', listAt: [...at, 'state', 'enum'] },
        ],
        at: [...at, 'state'],
        requiredAt,
      }),
    );
    expect(pinned.facts).toEqual([{ keyword: 'default', text: 'false', at: [...at, 'pinned', 'default'] }]);
  });

  /** The fact by which the fixture's `state` says the values it allows, with its list written another way. */
  function allowed(members: string) {
    const text = NOTE_SCHEMAS.replace('enum: [open, done]', `enum: ${members}`);
    if (text === NOTE_SCHEMAS) throw new Error('the list is written no other way');
    const [, state] = fieldsOf(named(cardOf(text, 'schema:Note'), 'properties'));
    return state.facts.find((fact) => fact.keyword === 'enum');
  }

  it('says where a schema lists the values it allows: a field’s on its fact, its own on its field', () => {
    const listAt = [...schema('Note'), 'properties', 'state', 'enum'];
    expect(allowed('[1, 5]')).toEqual({ keyword: 'enum', text: '1, 5', listAt });
    expect(allowed('[true]')).toEqual({ keyword: 'enum', text: 'true', listAt });
    expect(allowed('\n            - open\n            - done')).toEqual({
      keyword: 'enum',
      text: 'open, done',
      listAt,
    });
    // The fact trails off after eight; the list's place is said for them all.
    expect(allowed('[a, b, c, d, e, f, g, h, i]')).toEqual({
      keyword: 'enum',
      text: 'a, b, c, d, e, f, g, h, …',
      listAt,
    });
    const count = NOTE_SCHEMAS.replace(
      '    Count:\n      type: integer\n',
      '    Count:\n      type: integer\n      enum:\n        - 1\n        - 5\n',
    );
    expect(cardOf(count, 'schema:Count').lineFields?.[1]).toEqual(
      plain('enum', { type: [{ text: '1, 5' }], listAt: [...schema('Count'), 'enum'] }),
    );
  });

  it('says no place for a list of more than one kind, one that holds nothing or a collection, and one over lines in flow style', () => {
    expect(allowed('[open, 1]')).toEqual({ keyword: 'enum', text: 'open, 1' });
    expect(allowed('[open, null]')).toEqual({ keyword: 'enum', text: 'open, null' });
    expect(allowed('[open, { x: 1 }]')).toEqual({ keyword: 'enum', text: 'open, {"x":1}' });
    expect(allowed('[\n            open,\n            done\n          ]')).toEqual({
      keyword: 'enum',
      text: 'open, done',
    });
    // A list of another keyword is no list of the values a schema allows.
    const examples = NOTE_SCHEMAS.replace('enum: [open, done]', 'examples: [open, done]');
    const [, exampled] = fieldsOf(named(cardOf(examples, 'schema:Note'), 'properties'));
    expect(exampled.facts[1]).toEqual({ keyword: 'examples', text: 'open, done' });
    // A schema read through a reference is another part's to change.
    const [, state] = fieldsOf(named(of('schema:Both'), 'properties'));
    expect(state.facts).toEqual([
      { keyword: 'default', text: 'open' },
      { keyword: 'enum', text: 'open, done' },
    ]);
  });

  it('reads no type for a field that only lists the values it allows: its fact says them', () => {
    const only = NOTE_SCHEMAS.replace(
      '          type: string\n          enum: [open, done]\n',
      '          enum: [open, done]\n',
    );
    expect(only).not.toBe(NOTE_SCHEMAS);
    const [, state] = fieldsOf(named(cardOf(only, 'schema:Note'), 'properties'));
    expect(state.type).toEqual([]);
    expect(state.facts.map((fact) => fact.keyword)).toEqual(['default', 'enum']);
  });

  it('says the type of what a field is made of where each part writes one', () => {
    const at = [...schema('Note'), 'properties'];
    const fields = fieldsOf(named(of('schema:Note'), 'properties'));
    const types = Object.fromEntries(fields.map((field) => [field.name, field.type]));
    // An array reads as its items' type, written under its items.
    expect(types.tags).toEqual([typed('string', ...at, 'tags', 'items', 'type'), { text: '[]' }]);
    expect(types.either).toEqual([
      typed('string', ...at, 'either', 'oneOf', '0', 'type'),
      { text: ' | ' },
      typed('integer', ...at, 'either', 'oneOf', '1', 'type'),
    ]);
    // A schema named is a name that leads to it; a type written as a list is no one value.
    expect(types.owner).toEqual([{ text: 'Count', outlineKey: 'schema:Count' }]);
    expect(types.many).toEqual([{ text: 'string | null' }]);
  });

  it('says none for a field written in flow style', () => {
    const loose = fieldsOf(named(of('schema:Note'), 'properties')).find((field) => field.name === 'loose');
    expect(loose).toEqual(
      plain('loose', {
        type: [{ text: 'string' }],
        facts: [{ keyword: 'maxLength', text: '5' }],
        // The list of what its schema requires is the schema's, written beside its properties.
        requiredAt: [...schema('Note'), 'required'],
      }),
    );
  });

  it('says what a schema says of itself as fields: the type it writes, then what it says beside it', () => {
    const count = of('schema:Count');
    expect(count).toMatchObject({ chip: 'integer', subtitle: 'minimum: 0 · maximum: 10' });
    expect(count.lineFields).toEqual([
      plain('type', { type: [typed('integer', ...schema('Count'), 'type')] }),
      plain('minimum', { type: [typed('0', ...schema('Count'), 'minimum')] }),
      plain('maximum', { type: [typed('10', ...schema('Count'), 'maximum')] }),
    ]);
    // An array's items are one such value: no heading stands over them.
    const names = of('schema:Names');
    expect(names.lineFields).toEqual([plain('type', { type: [typed('array', ...schema('Names'), 'type')] })]);
    expect(names.sections[0]).toMatchObject({
      heading: null,
      fields: [plain('items', { type: [typed('string', ...schema('Names'), 'items', 'type')] })],
    });
  });

  it('says none for a schema read through a reference, nor for the fields a part of an allOf names', () => {
    const alias = of('schema:Alias');
    expect(alias.lineFields).toEqual([
      plain('type', { type: [{ text: 'integer' }] }),
      plain('minimum', { type: [{ text: '0' }] }),
      plain('maximum', { type: [{ text: '10' }] }),
    ]);
    const both = fieldsOf(named(of('schema:Both'), 'properties'));
    expect(both.map((field) => field.name)).toEqual([
      'id',
      'state',
      'pinned',
      'tags',
      'owner',
      'either',
      'loose',
      'many',
      'extra',
    ]);
    const places = both.map((field) => [...field.type, ...field.facts].some((said) => said.at !== undefined));
    // The part written in place is the schema's own, under its place in the list.
    expect(places).toEqual([false, false, false, false, false, false, false, false, true]);
    expect(both[8].type).toEqual([typed('boolean', ...schema('Both'), 'allOf', '1', 'properties', 'extra', 'type')]);
  });

  it('says it for the payload a message writes in place, under the keyword a schema format wraps it by', () => {
    const wrapped = ['components', 'messages', 'Wrapped', 'payload', 'schema'];
    expect(fieldsOf(labelled(of('message:Wrapped'), 'payload'))).toEqual([
      plain('id', {
        type: [typed('integer', ...wrapped, 'properties', 'id', 'type')],
        at: [...wrapped, 'properties', 'id'],
        requiredAt: [...wrapped, 'required'],
      }),
    ]);
  });

  it('says it for a channel’s own message in the channel’s card, and none in the card of an operation that lists it', () => {
    const payload = ['channels', 'notes', 'messages', 'created', 'payload'];
    const title = [...payload, 'properties', 'title'];
    expect(fieldsOf(payloadIn(named(of('channel:notes'), 'created')))).toEqual([
      plain('title', {
        type: [typed('string', ...title, 'type')],
        facts: [{ keyword: 'maxLength', text: '120', at: [...title, 'maxLength'] }],
        at: title,
        requiredAt: [...payload, 'required'],
      }),
    ]);
    // The message is its channel's to change.
    expect(fieldsOf(payloadIn(named(of('asyncOperation:sendNote'), 'created')))).toEqual([
      plain('title', { type: [{ text: 'string' }], facts: [{ keyword: 'maxLength', text: '120' }] }),
    ]);
  });

  it('says none for a message read through a reference, nor for the messages an operation takes from its channel', () => {
    // The reusable message writes its payload in place: it is that message's to change, not the channel's.
    expect(fieldsOf(named(of('channel:notes'), 'wrapped'))).toEqual([plain('id', { type: [{ text: 'integer' }] })]);
    // An operation that lists none reads every message of its channel.
    const every = of('asyncOperation:receiveNote');
    expect(fieldsOf(payloadIn(named(every, 'created')))).toEqual([
      plain('title', { type: [{ text: 'string' }], facts: [{ keyword: 'maxLength', text: '120' }] }),
    ]);
    expect(fieldsOf(named(every, 'wrapped'))).toEqual([plain('id', { type: [{ text: 'integer' }] })]);
    // A channel's message that stands for a reusable one reads the headers that one writes in place.
    expect(fieldsOf(labelled(card('channel:noteEvents:message:noteEvent'), 'headerParameters'))).toEqual([
      plain('replyTo', { type: [{ text: 'string' }] }),
    ]);
  });

  it('says an array’s own type where it says no items, no place for a list of types, and none beside a reference', () => {
    const text = [
      'asyncapi: 3.0.0',
      'info:',
      '  title: Odd',
      '  version: 1.0.0',
      'channels:',
      '  near:',
      "    $ref: '#/components/channels/shared'",
      'components:',
      '  schemas:',
      '    Bag:',
      '      type: object',
      '      properties:',
      '        list:',
      '          type: array',
      '    Maybe:',
      "      type: [string, 'null']",
      '    Beside:',
      '      allOf:',
      "        - $ref: '#/components/schemas/Bag'",
      '          properties:',
      '            list:',
      '              type: string',
      '  channels:',
      '    shared:',
      '      address: shared',
      '      messages:',
      '        ping:',
      '          payload:',
      '            type: object',
      '            properties:',
      '              op:',
      '                type: string',
      '',
    ].join('\n');
    const odd = (key: string) => cardOf(text, key);
    expect(fieldsOf(named(odd('schema:Bag'), 'properties'))).toEqual([
      plain('list', {
        type: [typed('array', ...schema('Bag'), 'properties', 'list', 'type')],
        at: [...schema('Bag'), 'properties', 'list'],
        requiredAt: [...schema('Bag'), 'required'],
      }),
    ]);
    expect(odd('schema:Maybe')).toMatchObject({ chip: 'string | null' });
    expect(odd('schema:Maybe').lineFields).toEqual([plain('type', { type: [{ text: 'string | null' }] })]);
    // What stands beside a reference is not what the reference is read as: the named schema's field, no place.
    expect(fieldsOf(named(odd('schema:Beside'), 'properties'))).toEqual([plain('list', { type: [{ text: 'array' }] })]);
    // A channel that stands for a reusable one reads that one's own message; the reusable channel writes it.
    expect(fieldsOf(payloadIn(named(odd('channel:near'), 'ping')))).toEqual([
      plain('op', { type: [{ text: 'string' }] }),
    ]);
    const shared = ['components', 'channels', 'shared', 'messages', 'ping', 'payload'];
    expect(fieldsOf(payloadIn(named(odd('component:channels:shared'), 'ping')))).toEqual([
      plain('op', {
        type: [typed('string', ...shared, 'properties', 'op', 'type')],
        at: [...shared, 'properties', 'op'],
        requiredAt: [...shared, 'required'],
      }),
    ]);
  });
});

describe('where a schema lists the fields it requires', () => {
  const of = (key: string) => cardOf(NOTE_SCHEMAS, key);
  const schema = (name: string) => ['components', 'schemas', name];
  /** Where each field of a section says its schema lists what it requires, by the field's name. */
  const listedAt = (section: SpecCardSection) =>
    Object.fromEntries(fieldsOf(section).map((field) => [field.name, field.requiredAt]));

  /** A text whose one reusable schema is written as given, two spaces in from its name. */
  const holding = (...lines: string[]) =>
    ['asyncapi: 3.0.0', 'info:', '  title: Lists', '  version: 1.0.0', 'components:', '  schemas:', ...lines, ''].join(
      '\n',
    );
  const HELD = ['components', 'schemas', 'Held', 'required'];
  const heldAt = (...lines: string[]) => listedAt(named(cardOf(holding(...lines), 'schema:Held'), 'properties'));

  it('is said by every property of a schema its part writes, required or not, whether the list is written yet', () => {
    const note = fieldsOf(named(of('schema:Note'), 'properties'));
    expect(note.map((field) => field.required)).toEqual([true, false, false, false, false, false, false, false]);
    expect(note.map((field) => field.requiredAt)).toEqual(note.map(() => [...schema('Note'), 'required']));
    // A schema that lists none yet: the place is where its list would stand.
    expect(listedAt(named(of('schema:Implied'), 'properties'))).toEqual({ only: [...schema('Implied'), 'required'] });
  });

  it('is said for a list written as lines, in flow style on one line, and by a key with nothing after it', () => {
    const fields = ['    Held:', '      properties:', '        a:', '          type: string'];
    expect(heldAt(...fields, '      required:', '        - a')).toEqual({ a: HELD });
    expect(heldAt(...fields, '      required: [a]')).toEqual({ a: HELD });
    expect(heldAt(...fields, '      required: []')).toEqual({ a: HELD });
    expect(heldAt(...fields, '      required:')).toEqual({ a: HELD });
  });

  it('is the part’s own under its place in a composition, and none for the fields a part of it names', () => {
    const both = listedAt(named(of('schema:Both'), 'properties'));
    expect(both.extra).toEqual([...schema('Both'), 'allOf', '1', 'required']);
    expect(Object.entries(both).filter(([, at]) => at !== undefined)).toHaveLength(1);
  });

  it('is none for the one field an array’s items are, and for a schema read through a reference', () => {
    expect(fieldsOf(of('schema:Names').sections[0])).toEqual([
      plain('items', {
        type: [{ text: 'string', at: [...schema('Names'), 'items', 'type'] }],
        at: [...schema('Names'), 'items'],
      }),
    ]);
    const through = holding(
      '    Held:',
      "      $ref: '#/components/schemas/Other'",
      '    Other:',
      '      properties:',
      '        a:',
      '          type: string',
    );
    expect(listedAt(named(cardOf(through, 'schema:Held'), 'properties'))).toEqual({ a: undefined });
  });

  it('is none in the card of a part that only names the schema’s part', () => {
    // The message is its channel's to change, and a reusable message's payload that message's.
    expect(listedAt(payloadIn(named(of('asyncOperation:sendNote'), 'created')))).toEqual({ title: undefined });
    expect(listedAt(named(of('channel:notes'), 'wrapped'))).toEqual({ id: undefined });
  });

  it('is none where the text writes a list the page cannot change by itself', () => {
    const fields = ['    Held:', '      properties:', '        a:', '          type: string'];
    for (const written of [
      ['      required: [', '        a', '      ]'],
      ['      required: [[a]]'],
      ['      required:', '        - [a]'],
      ['      required: true'],
      ['      required: a'],
      ['      required: ~'],
    ]) {
      expect(heldAt(...fields, ...written), written.join(' ')).toEqual({ a: undefined });
    }
    // A schema written in flow style takes no line of its own.
    expect(heldAt('    Held: { properties: { a: { type: string } } }')).toEqual({ a: undefined });
  });

  it('is none where the list’s key shares the line of its composition’s `- `', () => {
    const shared = holding(
      '    Held:',
      '      allOf:',
      '        - required: [a]',
      '          properties:',
      '            a:',
      '              type: string',
    );
    expect(listedAt(named(cardOf(shared, 'schema:Held'), 'properties'))).toEqual({ a: undefined });
    const apart = holding(
      '    Held:',
      '      allOf:',
      '        - properties:',
      '            a:',
      '              type: string',
      '          required: [a]',
    );
    expect(listedAt(named(cardOf(apart, 'schema:Held'), 'properties'))).toEqual({
      a: ['components', 'schemas', 'Held', 'allOf', '0', 'required'],
    });
  });

  it('is said under a schema format of the format’s own, and none for a schema in another language', () => {
    const message = (format: string) =>
      [
        'asyncapi: 3.0.0',
        'info:',
        '  title: Lists',
        '  version: 1.0.0',
        'components:',
        '  messages:',
        '    Held:',
        '      payload:',
        `        schemaFormat: ${format}`,
        '        schema:',
        '          type: object',
        '          required: [a]',
        '          properties:',
        '            a:',
        '              type: string',
        '',
      ].join('\n');
    const at = (format: string) => listedAt(labelled(cardOf(message(format), 'message:Held'), 'payload'));
    const wrapped = ['components', 'messages', 'Held', 'payload', 'schema', 'required'];
    expect(at('application/vnd.aai.asyncapi+yaml;version=3.0.0')).toEqual({ a: wrapped });
    expect(at('application/schema+json;version=draft-07')).toEqual({ a: wrapped });
    // Another language reads the same keyword its own way: the field is read, and no place is said.
    expect(at('application/vnd.oai.openapi;version=3.0.0')).toEqual({ a: undefined });
    expect(at('application/raml+yaml;version=1.0')).toEqual({ a: undefined });
  });

  it('is said for the headers a message writes in place', () => {
    const text = [
      'asyncapi: 3.0.0',
      'info:',
      '  title: Lists',
      '  version: 1.0.0',
      'components:',
      '  messages:',
      '    Held:',
      '      headers:',
      '        type: object',
      '        properties:',
      '          a:',
      '            type: string',
      '',
    ].join('\n');
    expect(listedAt(labelled(cardOf(text, 'message:Held'), 'headerParameters'))).toEqual({
      a: ['components', 'messages', 'Held', 'headers', 'required'],
    });
  });
});

describe('where a field of a schema writes its description', () => {
  /** What each field of a section says as its description, and where the text writes it, by the field's name. */
  const describedAt = (section: SpecCardSection) =>
    Object.fromEntries(fieldsOf(section).map((field) => [field.name, [field.description, field.descriptionAt]]));

  /** A text whose reusable schemas are written as given, two spaces in from their names. */
  const holding = (...lines: string[]) =>
    ['asyncapi: 3.0.0', 'info:', '  title: Texts', '  version: 1.0.0', 'components:', '  schemas:', ...lines, ''].join(
      '\n',
    );
  const HELD = ['components', 'schemas', 'Held'];
  const at = (name: string) => [...HELD, 'properties', name, 'description'];
  /** The properties of one reusable schema, written as given. */
  const held = (...lines: string[]) =>
    describedAt(named(cardOf(holding('    Held:', '      properties:', ...lines), 'schema:Held'), 'properties'));

  it('is said by a property its part writes, however the text writes it: on its key’s line, quoted, as a block', () => {
    expect(
      held(
        '        a:',
        '          type: string',
        '          description: The **id**',
        '        b:',
        "          description: 'Quoted: text'",
        '        c:',
        '          description: |',
        '            One',
        '',
        '            - two',
        '        d:',
        '          description: >-',
        '            Folded',
        '            text',
      ),
    ).toEqual({
      a: ['The **id**', at('a')],
      b: ['Quoted: text', at('b')],
      c: ['One\n\n- two\n', at('c')],
      d: ['Folded text', at('d')],
    });
  });

  it('is none for a field that says none, one that is no string or space alone, and one written in flow style', () => {
    expect(
      held(
        '        a:',
        '          type: string',
        '        b:',
        '          description: 5',
        '        c:',
        "          description: '  '",
        '        d: { type: string, description: Flowed }',
      ),
    ).toEqual({
      a: [undefined, undefined],
      b: ['5', undefined],
      c: ['  ', undefined],
      d: ['Flowed', undefined],
    });
  });

  it('is the property’s own beside a reference, the one field’s an array’s items are, and one under a place in a composition', () => {
    const text = holding(
      '    Held:',
      '      properties:',
      '        other:',
      "          $ref: '#/components/schemas/List'",
      '          description: Named',
      '    List:',
      '      type: array',
      '      items:',
      '        type: string',
      '        description: Each one',
      '    Made:',
      '      allOf:',
      "        - $ref: '#/components/schemas/Held'",
      '        - properties:',
      '            extra:',
      '              description: Its own',
    );
    expect(describedAt(named(cardOf(text, 'schema:Held'), 'properties'))).toEqual({ other: ['Named', at('other')] });
    expect(describedAt(cardOf(text, 'schema:List').sections[0])).toEqual({
      items: ['Each one', ['components', 'schemas', 'List', 'items', 'description']],
    });
    // The fields a part of a composition names are that schema's to change.
    expect(describedAt(named(cardOf(text, 'schema:Made'), 'properties'))).toEqual({
      other: ['Named', undefined],
      extra: ['Its own', ['components', 'schemas', 'Made', 'allOf', '1', 'properties', 'extra', 'description']],
    });
  });

  it('is none for a schema read through a reference', () => {
    const through = holding(
      '    Held:',
      "      $ref: '#/components/schemas/Other'",
      '    Other:',
      '      properties:',
      '        a:',
      '          description: Another’s',
    );
    expect(describedAt(named(cardOf(through, 'schema:Held'), 'properties'))).toEqual({ a: ['Another’s', undefined] });
    expect(describedAt(named(cardOf(through, 'schema:Other'), 'properties'))).toEqual({
      a: ['Another’s', ['components', 'schemas', 'Other', 'properties', 'a', 'description']],
    });
  });

  it('is said for a schema a message writes in place, and none in the card of a part that only names the message', () => {
    const text = NOTE_SCHEMAS.replace(
      '              maxLength: 120\n',
      '              maxLength: 120\n              description: The title\n',
    ).replace(
      '            id:\n              type: integer\n',
      '            id:\n              type: integer\n              description: The id\n',
    );
    const title = ['channels', 'notes', 'messages', 'created', 'payload', 'properties', 'title', 'description'];
    const id = ['components', 'messages', 'Wrapped', 'payload', 'schema', 'properties', 'id', 'description'];
    expect(describedAt(payloadIn(named(cardOf(text, 'channel:notes'), 'created')))).toEqual({
      title: ['The title', title],
    });
    // Under the keyword a schema format wraps the schema by.
    expect(describedAt(labelled(cardOf(text, 'message:Wrapped'), 'payload'))).toEqual({ id: ['The id', id] });
    // The message is its channel's to change, and a reusable message's payload that message's.
    expect(describedAt(payloadIn(named(cardOf(text, 'asyncOperation:sendNote'), 'created')))).toEqual({
      title: ['The title', undefined],
    });
    expect(describedAt(payloadIn(named(cardOf(text, 'asyncOperation:receiveNote'), 'created')))).toEqual({
      title: ['The title', undefined],
    });
    expect(describedAt(named(cardOf(text, 'channel:notes'), 'wrapped'))).toEqual({ id: ['The id', undefined] });
  });

  it('is said for the headers a message writes in place, and in a schema of any language: a text is a text', () => {
    const message = (keyword: string, ...wrap: string[]) =>
      [
        'asyncapi: 3.0.0',
        'info:',
        '  title: Texts',
        '  version: 1.0.0',
        'components:',
        '  messages:',
        '    Held:',
        `      ${keyword}:`,
        ...wrap,
        '          type: object',
        '          properties:',
        '            a:',
        '              description: Said',
        '',
      ].join('\n');
    const place = (label: 'payload' | 'headerParameters', text: string) =>
      describedAt(labelled(cardOf(text, 'message:Held'), label)).a?.[1];
    const under = (keyword: string, ...more: string[]) => [
      'components',
      'messages',
      'Held',
      keyword,
      ...more,
      'properties',
      'a',
      'description',
    ];
    const wrapped = (format: string) => [`        schemaFormat: ${format}`, '        schema:'];
    expect(place('headerParameters', message('headers', ...wrapped('application/schema+json')))).toEqual(
      under('headers', 'schema'),
    );
    expect(place('payload', message('payload', ...wrapped('application/vnd.oai.openapi;version=3.0.0')))).toEqual(
      under('payload', 'schema'),
    );
  });

  it('is an entry’s own for a server’s variable written in place, and none for a reply’s address', () => {
    const text = NOTE_TOPICS.replace(
      "        $ref: '#/components/serverVariables/region'\n",
      '        description: Where the broker runs\n        default: eu\n',
    ).replace(
      '        location: $message.header#/replyTo\n',
      '        location: $message.header#/replyTo\n        description: Where the answer goes\n',
    );
    const [region] = fieldsOf(labelled(cardOf(text, 'server:production'), 'variables'));
    expect([region.description, region.descriptionAt]).toEqual([
      'Where the broker runs',
      ['servers', 'production', 'variables', 'region', 'description'],
    ]);
    const address = fieldsOf(labelled(cardOf(text, 'asyncOperation:sendCreateNote'), 'reply')).find(
      (field) => field.name === 'address',
    );
    expect([address?.description, address?.descriptionAt]).toEqual(['Where the answer goes', undefined]);
  });
});

describe('where a field of a schema is written', () => {
  const of = (key: string) => cardOf(NOTE_SCHEMAS, key);
  const schema = (name: string) => ['components', 'schemas', name];
  /** Where each field of a section says it is written, by the field's name. */
  const writtenAt = (section: SpecCardSection) =>
    Object.fromEntries(fieldsOf(section).map((field) => [field.name, field.at]));

  it('is said by every field its part writes in lines, and by none written as a reference or in flow style', () => {
    const at = [...schema('Note'), 'properties'];
    expect(writtenAt(named(of('schema:Note'), 'properties'))).toEqual({
      id: [...at, 'id'],
      state: [...at, 'state'],
      pinned: [...at, 'pinned'],
      tags: [...at, 'tags'],
      // A field that names a schema says what that schema says: nothing is written beside the name.
      owner: undefined,
      either: [...at, 'either'],
      loose: undefined,
      many: [...at, 'many'],
    });
    expect(writtenAt(named(of('schema:Implied'), 'properties'))).toEqual({
      only: [...schema('Implied'), 'properties', 'only'],
    });
  });

  it('is the part’s own under its place in a composition, and none for the fields a part of it names', () => {
    const both = writtenAt(named(of('schema:Both'), 'properties'));
    expect(both.extra).toEqual([...schema('Both'), 'allOf', '1', 'properties', 'extra']);
    expect(Object.entries(both).filter(([, at]) => at !== undefined)).toHaveLength(1);
  });

  it('is none in the card of a part that only names the schema’s part', () => {
    expect(writtenAt(payloadIn(named(of('asyncOperation:sendNote'), 'created')))).toEqual({ title: undefined });
    expect(writtenAt(named(of('channel:notes'), 'wrapped'))).toEqual({ id: undefined });
    const through = NOTE_SCHEMAS.replace(
      '    Names:\n      type: array\n',
      "    Names:\n      $ref: '#/components/schemas/Note'\n",
    );
    expect(through).not.toBe(NOTE_SCHEMAS);
    const held = writtenAt(named(cardOf(through, 'schema:Names'), 'properties'));
    expect(Object.values(held).filter((at) => at !== undefined)).toEqual([]);
  });

  it('is none for a schema in a language that is not the format’s own, and said under a schema format that is', () => {
    const wrapped = ['components', 'messages', 'Wrapped', 'payload', 'schema', 'properties', 'id'];
    expect(writtenAt(labelled(of('message:Wrapped'), 'payload'))).toEqual({ id: wrapped });
    const foreign = NOTE_SCHEMAS.replace(
      'schemaFormat: application/vnd.aai.asyncapi+json;version=3.0.0',
      'schemaFormat: application/vnd.apache.avro;version=1.9.0',
    );
    expect(foreign).not.toBe(NOTE_SCHEMAS);
    expect(writtenAt(labelled(cardOf(foreign, 'message:Wrapped'), 'payload'))).toEqual({ id: undefined });
  });

  it('is none for an entry a reference names: a server’s variable, a channel’s parameter', () => {
    expect(writtenAt(labelled(card('server:production'), 'variables'))).toEqual({ region: undefined });
    expect(writtenAt(grouped(card('channel:noteEvents'), 'components:parameters'))).toEqual({ noteId: undefined });
  });
});

describe('every card of an AsyncAPI text', () => {
  it('leads only to parts the text holds', () => {
    for (const text of [NOTE_TOPICS, ASYNCAPI_30_MQTT_SCAFFOLD]) {
      const groups = groupsOf(text);
      const source = readSpecCardSource(text, 'asyncapi', groups);
      const keys: string[] = [];
      for (const chain of [[], ...everyChain(groups)]) {
        const built = buildSpecCard(source, chain);
        const runs = built.ref !== undefined ? [built.ref] : [];
        for (const section of built.sections) {
          if (section.headingKey !== undefined) keys.push(section.headingKey);
          if (section.ref !== undefined) runs.push(section.ref);
          if (section.kind === 'links') keys.push(...section.links.flatMap((link) => link.outlineKey ?? []));
          if (section.kind === 'fields') runs.push(...section.of, ...section.fields.flatMap((field) => field.type));
        }
        keys.push(...runs.flatMap((run) => run.outlineKey ?? []));
      }
      expect(keys.length).toBeGreaterThan(40);
      expect(keys.filter((key) => findSpecOutlineSpan(groups, key) === null)).toEqual([]);
    }
  });

  it('keeps a group’s card as the outline gives it: its parts as links', () => {
    const components = card('components');
    expect(components.titleGroup).toBe('components');
    expect(components.sections.map((s) => (s.heading?.kind === 'group' ? s.heading.outlineKey : null))).toEqual([
      'components:schemas',
      'components:messages',
      'components:securitySchemes',
      'components:servers',
      'components:serverVariables',
      'components:parameters',
      'components:operationTraits',
      'components:tags',
    ]);
  });

  it('is read through the reader for a 2.x text too, by its own keywords', () => {
    const older =
      "asyncapi: '2.6.0'\ninfo:\n  title: Older\nservers:\n  main:\n    url: ws.openheaders.io\n    protocol: wss\n    description: The only one\n";
    const source = readSpecCardSource(older, 'asyncapi', groupsOf(older));
    expect(source.document).not.toBeNull();
    expect(buildSpecCard(source, ['servers', 'server:main'])).toMatchObject({
      title: 'main',
      chip: 'WSS',
      url: { path: 'ws.openheaders.io' },
      description: 'The only one',
    });
    expect(buildSpecCard(source, []).title).toBe('Older');
  });

  it('reads a text that holds itself without going round it', () => {
    const looped = 'asyncapi: 3.0.0\ninfo: &info\n  title: Loop\n  self: *info\n';
    const source = readSpecCardSource(looped, 'asyncapi', groupsOf(looped));
    expect(buildSpecCard(source, []).sections).toEqual([]);
  });
});

describe('the card of a part by its key', () => {
  const source = () => readSpecCardSource(NOTE_TOPICS, 'asyncapi', groupsOf(NOTE_TOPICS));

  it('is the card its chain of keys gives, wherever the outline holds the part', () => {
    for (const key of ['server:production', 'channel:noteCommands:message:createNote', 'message:NoteEvent']) {
      expect(buildSpecCardOf(source(), key)).toEqual(card(key));
    }
    expect(buildSpecCardOf(source(), 'message:NoteEvent')?.where.map((crumb) => crumb.text)).toHaveLength(3);
  });

  it('is none for a key the outline does not hold', () => {
    expect(buildSpecCardOf(source(), 'message:Gone')).toBeNull();
  });

  it('says the head’s own facts apart from its lists', () => {
    const head = card();
    const lists = head.sections.filter((section) => section.kind === 'links' && section.headingKey !== undefined);
    expect(lists.map((section) => section.headingKey)).toEqual(['servers', 'operations', 'tags']);
  });
});
