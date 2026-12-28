/**
 * An AsyncAPI 2.x text through the reader, the cards and the page — the
 * parts where a 2.x text writes them (an operation inside its channel,
 * under the word for its direction; a message where its operation
 * writes it), what names a part by its name alone, the cards by a 2.x
 * text's own keywords — how a part may sign in as ways that name their
 * schemes, an operation's direction as the word it is written under —
 * and a page that reads the text and writes into it its own way.
 */

import { buildAsyncApiOutline } from '@openheaders/ui/workbench/components/specs/asyncapi-outline';
import { asyncApiChannelMessageKeys } from '@openheaders/ui/workbench/components/specs/asyncapi-part-keys';
import {
  type AsyncApiPart,
  type AsyncApiReading,
  readAsyncApiDocument,
} from '@openheaders/ui/workbench/components/specs/asyncapi-reading';
import {
  buildSpecCard,
  buildSpecCardOf,
  readSpecCardSource,
  type SpecCard,
  type SpecCardSection,
  type SpecCardSource,
} from '@openheaders/ui/workbench/components/specs/spec-card';
import { parseSpecDocument } from '@openheaders/ui/workbench/components/specs/spec-doc-path';
import { buildSpecPage, type SpecPage, type SpecPageRow } from '@openheaders/ui/workbench/components/specs/spec-page';
import { specPartFields } from '@openheaders/ui/workbench/components/specs/spec-part-fields';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { specValueKind } from '@openheaders/ui/workbench/components/specs/spec-value-kinds';
import { describe, expect, it } from 'vitest';
import { NOTE_TOPICS } from '../../__fixtures__/asyncapi-note-topics';
import { NOTE_TOPICS_26 } from '../../__fixtures__/asyncapi-note-topics-26';

/** A channel whose two operations are of the same reusable message, one of them of a message of that name written in place too. */
const SAME_NAMED_26 = `asyncapi: 2.6.0
info:
  title: Note chat
  version: 1.0.0
channels:
  notes/chat:
    publish:
      operationId: sendNote
      message:
        $ref: '#/components/messages/Note'
    subscribe:
      operationId: onNote
      message:
        oneOf:
          - $ref: '#/components/messages/Note'
          - name: Note
            summary: A note written in place
components:
  messages:
    Note:
      summary: A note any channel may carry
      payload:
        type: object
`;

function sourceOf(text: string): SpecCardSource {
  const groups = buildSpecOutlineGroups(text, 'asyncapi');
  if (groups === null) throw new Error('the fixture does not parse');
  return readSpecCardSource(text, 'asyncapi', groups);
}

function reading(text = NOTE_TOPICS_26): AsyncApiReading {
  const doc = parseSpecDocument(text);
  const groups = buildAsyncApiOutline(text);
  const held = doc === null || groups === null ? null : readAsyncApiDocument(doc, text, groups);
  if (held === null) throw new Error('the fixture has no reader');
  return held;
}

function partOf(held: AsyncApiReading, outlineKey: string): AsyncApiPart {
  const part = held.partOf(outlineKey);
  if (part === undefined) throw new Error(`no part goes by ${outlineKey}`);
  return part;
}

function cardOf(outlineKey: string): SpecCard {
  const card = buildSpecCardOf(sourceOf(NOTE_TOPICS_26), outlineKey);
  if (card === null) throw new Error(`no card goes by ${outlineKey}`);
  return card;
}

function page(): SpecPage {
  const read = buildSpecPage(sourceOf(NOTE_TOPICS_26));
  if (read === null) throw new Error('the fixture has no page');
  return read;
}

function rowOf(outlineKey: string): SpecPageRow {
  const rows = page().sections.flatMap((section) => [
    ...section.rows,
    ...section.groups.flatMap((group) => group.rows),
  ]);
  const row = rows.find((candidate) => candidate.outlineKey === outlineKey);
  if (row === undefined) throw new Error(`the page has no row ${outlineKey}`);
  return row;
}

/** A section's heading as one word, whatever kind of heading it is. */
function headingOf(section: SpecCardSection): string | null {
  const { heading } = section;
  if (heading === null) return null;
  if (heading.kind === 'names') return heading.names.join(', ');
  return heading.kind === 'label' ? heading.label : heading.text;
}

const linksOf = (card: SpecCard, heading: string) =>
  card.sections.flatMap((section) => (section.kind === 'links' && headingOf(section) === heading ? section.links : []));

/** How a card says its part may sign in. */
const signInOf = (card: SpecCard) => card.sections.find((section) => section.kind === 'ways');

describe('the parts of a 2.x text', () => {
  it('are a channel under its address, and the operations each channel writes, in its order', () => {
    const held = reading();
    expect(held.rule.inChannels).toBe(true);
    expect(held.channels.map((part) => [part.name, part.path, part.outlineKey])).toEqual([
      ['notes/{noteId}/events', ['channels', 'notes/{noteId}/events'], 'channel:notes/{noteId}/events'],
      ['notes/commands', ['channels', 'notes/commands'], 'channel:notes/commands'],
      ['notes/presence', ['channels', 'notes/presence'], 'channel:notes/presence'],
    ]);
    expect(held.operations.map((part) => [part.name, part.path, part.written?.key, part.under?.name])).toEqual([
      ['onNoteEvent', ['channels', 'notes/{noteId}/events', 'subscribe'], 'subscribe', 'notes/{noteId}/events'],
      ['sendCreateNote', ['channels', 'notes/commands', 'publish'], 'publish', 'notes/commands'],
      ['subscribe:notes/presence', ['channels', 'notes/presence', 'subscribe'], 'subscribe', 'notes/presence'],
      ['sendStatus', ['channels', 'notes/presence', 'publish'], 'publish', 'notes/presence'],
    ]);
    // The same part its row's key and its place lead to.
    expect(held.partAt(['channels', 'notes/commands', 'publish'])).toBe(partOf(held, 'asyncOperation:sendCreateNote'));
  });

  it('are a channel’s messages where its operations write them: one, or each of a list', () => {
    const held = reading();
    const presence = partOf(held, 'channel:notes/presence');
    expect(held.messagesOf(held.read(presence))).toEqual([
      { name: 'NoteEvent', path: ['channels', 'notes/presence', 'subscribe', 'message', 'oneOf', '0'] },
      { name: 'status', path: ['channels', 'notes/presence', 'subscribe', 'message', 'oneOf', '1'] },
      { name: 'presence', path: ['channels', 'notes/presence', 'publish', 'message'] },
    ]);
    expect(held.messagesIn(partOf(held, 'asyncOperation:sendStatus'))).toEqual([
      { name: 'presence', path: ['channels', 'notes/presence', 'publish', 'message'] },
    ]);
    expect(partOf(held, 'channel:notes/presence:message:status')).toMatchObject({
      kind: 'messages',
      path: ['channels', 'notes/presence', 'subscribe', 'message', 'oneOf', '1'],
    });
    // An operation of a section of its own writes no message itself.
    const newer = reading(NOTE_TOPICS);
    expect(newer.messagesIn(partOf(newer, 'asyncOperation:onNoteEvent'))).toEqual([]);
  });

  it('are told apart where the messages of one channel go by one name: a row, a part and a card each', () => {
    const chat = 'channel:notes/chat';
    const keys = [`${chat}:message:Note`, `${chat}:message:Note:2`, `${chat}:message:Note:3`];
    const channels = buildAsyncApiOutline(SAME_NAMED_26)?.find((group) => group.key === 'channels');
    expect(channels?.children[0].children.map((node) => [node.key, node.label])).toEqual(
      keys.map((key) => [key, 'Note']),
    );

    const held = reading(SAME_NAMED_26);
    expect(keys.map((key) => partOf(held, key).path)).toEqual([
      ['channels', 'notes/chat', 'publish', 'message'],
      ['channels', 'notes/chat', 'subscribe', 'message', 'oneOf', '0'],
      ['channels', 'notes/chat', 'subscribe', 'message', 'oneOf', '1'],
    ]);
    // Each place leads to its own part, and the channel's card heads each message by its own row.
    expect(held.partAt(['channels', 'notes/chat', 'publish', 'message'])).toBe(partOf(held, keys[0]));
    // A message says its one line beside its name where it stands for a reusable one, among its facts where it
    // is written in place.
    const listed = buildSpecCardOf(sourceOf(SAME_NAMED_26), chat)?.sections.flatMap((section) => {
      if (section.headingKey?.startsWith(`${chat}:message:`) !== true) return [];
      const facts =
        section.kind === 'parts' ? section.sections.flatMap((s) => (s.kind === 'fields' ? s.fields : [])) : [];
      const line = section.summary ?? facts.find((field) => field.name === 'summary')?.type[0]?.text;
      return [[section.headingKey, line]];
    });
    expect(listed).toEqual([
      [keys[0], 'A note any channel may carry'],
      [keys[1], 'A note any channel may carry'],
      [keys[2], 'A note written in place'],
    ]);
  });

  it('give a later message the next count no message of the channel goes by', () => {
    expect(asyncApiChannelMessageKeys('chat', ['Note', 'Note:2', 'Note', 'Ping', 'Note'])).toEqual([
      'channel:chat:message:Note',
      'channel:chat:message:Note:2',
      'channel:chat:message:Note:3',
      'channel:chat:message:Ping',
      'channel:chat:message:Note:4',
    ]);
  });

  it('are used by what names them by name: a server by a channel, a security scheme by a server and an operation', () => {
    const held = reading();
    const users = (outlineKey: string) =>
      held.usesOf(partOf(held, outlineKey)).map((use) => [use.name, use.part?.kind]);
    expect(users('server:production')).toEqual([['notes/{noteId}/events', 'channels']]);
    expect(users('server:development')).toEqual([]);
    expect(users('component:securitySchemes:userPassword')).toEqual([
      ['production', 'servers'],
      ['sendCreateNote', 'operations'],
    ]);
    expect(users('component:securitySchemes:spare')).toEqual([]);
    // A reference is said of the operation it is written in, before its channel.
    expect(users('message:NoteEvent')).toEqual([
      ['onNoteEvent', 'operations'],
      ['subscribe:notes/presence', 'operations'],
    ]);
  });
});

describe('the cards of a 2.x text', () => {
  it('say the document’s tags, written beside its info, as names that lead to them, and its servers by their URL', () => {
    const head = buildSpecCard(sourceOf(NOTE_TOPICS_26), []);
    expect(head).toMatchObject({ title: 'Note Topics', chip: 'AsyncAPI 2.6', subtitle: '2.0.0' });
    const facts = head.sections[0];
    expect(facts.kind === 'fields' ? facts.fields.map((field) => field.name) : []).toEqual([
      'contact',
      'id',
      'defaultContentType',
      'externalDocs',
    ]);
    expect(linksOf(head, 'tags')).toEqual([
      { label: 'notes', outlineKey: 'tag:notes', detail: 'Notes and their changes' },
    ]);
    // A tag the document lists is a part: its name a value of its own, and the operation that says it.
    const tag = cardOf('tag:notes');
    expect(tag.lineFields?.map((field) => [field.name, field.type])).toEqual([
      ['name', [{ text: 'notes', at: ['tags', '0', 'name'] }]],
    ]);
    expect(tag).toMatchObject({ description: 'Notes and their changes', descriptionAt: ['tags', '0', 'description'] });
    expect(linksOf(tag, 'usedBy')).toEqual([
      { label: 'onNoteEvent', outlineKey: 'asyncOperation:onNoteEvent', detail: 'operations' },
    ]);
    expect(linksOf(head, 'servers').map((link) => link.detail)).toEqual([
      '{region}.mqtt.openheaders.io:8883 · mqtts',
      'localhost:1883 · mqtt',
    ]);
    expect(linksOf(head, 'operations').map((link) => [link.label, link.action, link.detail])).toEqual([
      ['onNoteEvent', 'receive', 'notes/{noteId}/events'],
      ['sendCreateNote', 'send', 'notes/commands'],
      ['subscribe:notes/presence', 'receive', 'notes/presence'],
      ['sendStatus', 'send', 'notes/presence'],
    ]);
  });

  it('say a server’s URL, the ways it may sign in by its schemes’ names with their scopes, and the channels on it', () => {
    const card = cardOf('server:production');
    expect(card).toMatchObject({ chip: 'MQTTS', url: { path: '{region}.mqtt.openheaders.io:8883' } });
    expect(card.lineFields?.map((field) => field.name)).toEqual(['url', 'protocol']);
    const list = ['servers', 'production', 'security'];
    // A way an entry of the list, each scheme a name that leads to it; no word of whose the ways are.
    expect(signInOf(card)).toEqual({
      kind: 'ways',
      heading: { kind: 'label', label: 'authorization' },
      chips: [],
      at: list,
      ways: [
        {
          schemes: [{ name: 'userPassword', outlineKey: 'component:securitySchemes:userPassword', scopes: [] }],
          at: [...list, '0'],
        },
        {
          schemes: [
            { name: 'tokens', outlineKey: 'component:securitySchemes:tokens', scopes: ['notes:read', 'notes:write'] },
          ],
          at: [...list, '1'],
        },
      ],
    });
    // A server that asks for none says where its list would be written, and no way.
    expect(signInOf(cardOf('server:development'))).toMatchObject({
      ways: [],
      at: ['servers', 'development', 'security'],
    });
    // A channel that names no server is on every one; its address is its name and is said once.
    expect(linksOf(card, 'channels')).toEqual([
      { label: 'notes/{noteId}/events', outlineKey: 'channel:notes/{noteId}/events' },
      { label: 'notes/commands', outlineKey: 'channel:notes/commands' },
      { label: 'notes/presence', outlineKey: 'channel:notes/presence' },
    ]);
    expect(linksOf(cardOf('server:development'), 'channels').map((link) => link.label)).toEqual([
      'notes/commands',
      'notes/presence',
    ]);
  });

  it('say a channel’s address, its servers by name, a parameter’s schema, its operations and their messages', () => {
    const card = cardOf('channel:notes/{noteId}/events');
    expect(card.url).toEqual({ path: 'notes/{noteId}/events' });
    expect(card.lineFields).toBeUndefined();
    expect(linksOf(card, 'servers')).toEqual([{ label: 'production', outlineKey: 'server:production' }]);
    // The list of names says its place, for a page that ticks them.
    expect(card.sections[0]).toMatchObject({ listAt: ['channels', 'notes/{noteId}/events', 'servers'] });
    const parameters = card.sections.find((section) => headingOf(section) === 'parameters');
    expect(parameters?.kind === 'fields' ? parameters.fields : []).toMatchObject([
      {
        name: 'noteId',
        type: [{ text: 'string' }],
        facts: [{ keyword: 'examples', text: '42' }],
        description: "The note's number",
      },
    ]);
    expect(linksOf(card, 'operations')).toMatchObject([
      { label: 'onNoteEvent', action: 'receive', detail: 'A note changed' },
    ]);
    // What it says itself, then — where it says none — its bindings' place, then who is on it.
    expect(card.sections.map(headingOf)).toEqual(['servers', 'parameters', 'NoteEvent', 'bindings', 'operations']);
    expect(card.sections[3]).toMatchObject({
      fields: [],
      lacks: { path: ['channels', 'notes/{noteId}/events'], keyword: 'bindings' },
    });
    const everywhere = cardOf('channel:notes/presence');
    expect(everywhere.sections[0]).toMatchObject({
      kind: 'links',
      links: [],
      note: 'everyServer',
      listAt: ['channels', 'notes/presence', 'servers'],
    });
    expect(everywhere.sections.map(headingOf)).toEqual([
      'servers',
      'parameters',
      'NoteEvent',
      'status',
      'presence',
      'bindings',
      'operations',
    ]);
  });

  it('say an operation’s direction by its word, its channel as a name with no place, and the messages it writes', () => {
    const card = cardOf('asyncOperation:sendCreateNote');
    expect(card).toMatchObject({ action: 'send', url: { path: 'notes/commands' } });
    // The word is the key the operation is written under, and says where, for a page that writes the other.
    expect(card.lineFields).toEqual([
      {
        name: 'direction',
        type: [{ text: 'publish', keyAt: ['channels', 'notes/commands', 'publish'] }],
        facts: [],
        required: false,
        deprecated: false,
        unkeyed: true,
      },
    ]);
    const [facts] = card.sections;
    expect(facts.kind === 'fields' ? facts.fields.map((field) => [field.name, field.type]) : []).toMatchObject([
      ['channel', [{ text: 'notes/commands', outlineKey: 'channel:notes/commands' }]],
      ['summary', [{ text: 'Create a note' }]],
    ]);
    expect(facts.kind === 'fields' ? facts.fields[0].type[0].at : null).toBeUndefined();
    expect(signInOf(card)).toMatchObject({
      at: ['channels', 'notes/commands', 'publish', 'security'],
      ways: [{ schemes: [{ name: 'userPassword', scopes: [] }] }],
    });
    // No list ticked from its channel's, no reply: where its traits would be listed, its own message, then what
    // it says beside.
    expect(card.sections.map(headingOf)).toEqual([
      null,
      'CreateNote',
      'authorization',
      'traits',
      'tags',
      'externalDocs',
      'bindings',
    ]);
    expect(card.sections.map((section) => section.lacks?.keyword ?? null)).toEqual([
      null,
      null,
      null,
      null,
      'tags',
      'externalDocs',
      null,
    ]);
    expect(card.sections[3]).toMatchObject({
      kind: 'links',
      links: [],
      listAt: ['channels', 'notes/commands', 'publish', 'traits'],
    });
    expect(card.sections[1]).toMatchObject({
      headingKey: 'channel:notes/commands:message:CreateNote',
      ref: { text: 'CreateNote', outlineKey: 'message:CreateNote' },
    });
    const listed = cardOf('asyncOperation:subscribe:notes/presence');
    // One that asks for no scheme says where its list would be written: its version has one.
    expect(listed.sections.map(headingOf)).toEqual([
      null,
      'NoteEvent',
      'status',
      'authorization',
      'traits',
      'tags',
      'externalDocs',
      'bindings',
    ]);
    expect(signInOf(listed)).toMatchObject({ ways: [] });
  });

  it('say what uses a part named by name, each by the section it is listed under', () => {
    expect(linksOf(cardOf('component:securitySchemes:userPassword'), 'usedBy')).toEqual([
      { label: 'production', outlineKey: 'server:production', detail: 'servers' },
      { label: 'sendCreateNote', outlineKey: 'asyncOperation:sendCreateNote', detail: 'operations' },
    ]);
    expect(linksOf(cardOf('message:NoteEvent'), 'usedBy').map((link) => link.detail)).toEqual([
      'operations',
      'operations',
    ]);
  });
});

describe('the page of a 2.x text', () => {
  it('lists the same sections as a 3.x text’s, and the kinds of reusable part the text holds before those it holds none of', () => {
    expect(page().sections.map((section) => [section.outlineKey, section.count])).toEqual([
      ['servers', 2],
      ['channels', 3],
      ['operations', 4],
      ['components', 6],
      ['tags', 1],
    ]);
    expect(page().sections[4].rows).toEqual([
      { outlineKey: 'tag:notes', name: 'notes', relations: [], summary: 'Notes and their changes', uses: 1 },
    ]);
    expect(page().sections[3].groups.map((group) => [group.outlineKey, group.none ?? false])).toEqual([
      ['components:schemas', false],
      ['components:messages', false],
      ['components:securitySchemes', false],
      ['components:servers', true],
      ['components:serverVariables', true],
      ['components:channels', true],
      ['components:parameters', true],
      ['components:correlationIds', true],
      ['components:operationTraits', true],
      ['components:messageTraits', true],
      ['components:serverBindings', true],
      ['components:channelBindings', true],
      ['components:operationBindings', true],
      ['components:messageBindings', true],
    ]);
  });

  it('names a channel by the address it is written under, with no box beside it', () => {
    expect(rowOf('channel:notes/commands')).toEqual({
      outlineKey: 'channel:notes/commands',
      name: 'notes/commands',
      renames: true,
      relations: [],
      folds: true,
      inPlace: true,
      under: 'notes/commands',
    });
  });

  it('says an operation’s word as the text writes it, and the address of the channel it is in', () => {
    expect(rowOf('asyncOperation:sendCreateNote')).toEqual({
      outlineKey: 'asyncOperation:sendCreateNote',
      name: 'sendCreateNote',
      relations: [],
      folds: true,
      inPlace: true,
      // The id it says is a name a page writes anew, and a value of its own: its body reads it under that keyword.
      renames: true,
      named: 'operationId',
      action: 'send',
      said: 'publish',
      place: 'notes/commands',
    });
    expect(rowOf('asyncOperation:subscribe:notes/presence').renames).toBeUndefined();
    expect(rowOf('asyncOperation:subscribe:notes/presence').named).toBeUndefined();
    expect(rowOf('asyncOperation:onNoteEvent')).toMatchObject({ action: 'receive', said: 'subscribe' });
    // A 3.x text's operation says the page's own word.
    const newer = buildSpecPage(sourceOf(NOTE_TOPICS));
    expect(newer?.sections.flatMap((section) => section.rows).some((row) => row.said !== undefined)).toBe(false);
  });

  it('says a server’s one URL, and takes another name for a part named by name', () => {
    expect(rowOf('server:production')).toEqual({
      outlineKey: 'server:production',
      name: 'production',
      renames: true,
      relations: [],
      folds: true,
      inPlace: true,
      place: '{region}.mqtt.openheaders.io:8883',
      protocol: 'mqtts',
    });
    expect(rowOf('component:securitySchemes:tokens').renames).toBe(true);
    expect(rowOf('schema:Note').renames).toBe(true);
  });

  it('takes a part more, a field more and a value written in place its own way', () => {
    const source = sourceOf(NOTE_TOPICS_26);
    expect(page().sections.map((section) => [section.text, section.insert?.kind])).toEqual([
      ['servers', 'asyncServer'],
      ['channels', 'asyncChannel'],
      ['operations', 'asyncOperation'],
      ['components', undefined],
      ['tags', 'asyncTag'],
    ]);
    const kinds = page().sections[3].groups;
    expect(kinds.filter((group) => group.none !== true).map((group) => group.insert)).toEqual([
      { kind: 'asyncSchema' },
      { kind: 'asyncMessage' },
      { kind: 'asyncComponent', section: 'securitySchemes' },
    ]);
    // The kinds a 2.x text keeps a section for and holds none of, and no kind a later form brought.
    expect(kinds.filter((group) => group.none === true).map((group) => group.text)).toEqual([
      'servers',
      'serverVariables',
      'channels',
      'parameters',
      'correlationIds',
      'operationTraits',
      'messageTraits',
      'serverBindings',
      'channelBindings',
      'operationBindings',
      'messageBindings',
    ]);
    expect(specPartFields(source, 'server:production').map((field) => field.keyword)).toEqual([
      'protocolVersion',
      'tags',
      'bindings',
    ]);
    expect(specValueKind(source, ['servers', 'production', 'protocol'])).toMatchObject({ kind: 'text' });
    expect(specValueKind(source, ['servers', 'production', 'protocol'])).toHaveProperty('known');
    // A server's one URL is an address, as a newer text's host is.
    expect(specValueKind(source, ['servers', 'production', 'url'])).toEqual({ kind: 'text', address: true });
  });
});
