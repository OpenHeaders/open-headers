/**
 * An AsyncAPI 2.x text through the reader, the cards and the page — the
 * parts where a 2.x text writes them (an operation inside its channel,
 * under the word for its direction; a message where its operation
 * writes it), what names a part by its name alone, the cards by a 2.x
 * text's own keywords, and a page that reads the text and writes
 * nothing into it.
 */

import { buildAsyncApiOutline } from '@openheaders/ui/workbench/components/specs/asyncapi-outline';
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
import {
  buildSpecPage,
  type SpecPage,
  type SpecPageRow,
  specPageWrites,
} from '@openheaders/ui/workbench/components/specs/spec-page';
import { specPartFields } from '@openheaders/ui/workbench/components/specs/spec-part-fields';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { specValueKind } from '@openheaders/ui/workbench/components/specs/spec-value-kinds';
import { specValueList } from '@openheaders/ui/workbench/components/specs/spec-value-lists';
import { describe, expect, it } from 'vitest';
import { NOTE_TOPICS } from '../../__fixtures__/asyncapi-note-topics';
import { NOTE_TOPICS_26 } from '../../__fixtures__/asyncapi-note-topics-26';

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
  it('say the document’s tags, written beside its info, and its servers by their URL', () => {
    const head = buildSpecCard(sourceOf(NOTE_TOPICS_26), []);
    expect(head).toMatchObject({ title: 'Note Topics', chip: 'AsyncAPI 2.6', subtitle: '2.0.0' });
    const facts = head.sections[0];
    expect(facts.kind === 'fields' ? facts.fields.map((field) => field.name) : []).toEqual([
      'contact',
      'id',
      'defaultContentType',
      'externalDocs',
      'tags',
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

  it('say a server’s URL, the schemes it asks for by name with their scopes, and the channels on it', () => {
    const card = cardOf('server:production');
    expect(card).toMatchObject({ chip: 'MQTTS', url: { path: '{region}.mqtt.openheaders.io:8883' } });
    expect(card.lineFields?.map((field) => field.name)).toEqual(['url', 'protocol']);
    expect(linksOf(card, 'authorization')).toEqual([
      { label: 'userPassword', outlineKey: 'component:securitySchemes:userPassword' },
      { label: 'tokens', outlineKey: 'component:securitySchemes:tokens', detail: 'notes:read, notes:write' },
    ]);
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
    expect(card.sections.map(headingOf)).toEqual(['servers', 'parameters', 'operations', 'NoteEvent']);
    const everywhere = cardOf('channel:notes/presence');
    expect(everywhere.sections[0]).toMatchObject({ kind: 'links', links: [], note: 'everyServer' });
    expect(everywhere.sections.map(headingOf)).toEqual(['servers', 'operations', 'NoteEvent', 'status', 'presence']);
  });

  it('say an operation’s direction by its word, its channel as a name with no place, and the messages it writes', () => {
    const card = cardOf('asyncOperation:sendCreateNote');
    expect(card).toMatchObject({ action: 'send', url: { path: 'notes/commands' } });
    expect(card.lineFields).toBeUndefined();
    const [facts] = card.sections;
    expect(facts.kind === 'fields' ? facts.fields.map((field) => [field.name, field.type]) : []).toMatchObject([
      ['channel', [{ text: 'notes/commands', outlineKey: 'channel:notes/commands' }]],
      ['summary', [{ text: 'Create a note' }]],
    ]);
    expect(facts.kind === 'fields' ? facts.fields[0].type[0].at : null).toBeUndefined();
    expect(linksOf(card, 'authorization')).toEqual([
      { label: 'userPassword', outlineKey: 'component:securitySchemes:userPassword' },
    ]);
    // No list ticked from its channel's, no traits to tick, no reply: its own message, then what it says beside.
    expect(card.sections.map(headingOf)).toEqual([null, 'authorization', 'CreateNote', 'bindings']);
    expect(card.sections[2]).toMatchObject({
      headingKey: 'channel:notes/commands:message:CreateNote',
      ref: { text: 'CreateNote', outlineKey: 'message:CreateNote' },
    });
    const listed = cardOf('asyncOperation:subscribe:notes/presence');
    expect(listed.sections.map(headingOf)).toEqual([null, 'NoteEvent', 'status']);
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
  it('lists the same sections as a 3.x text’s, and the kinds of reusable part the text holds', () => {
    expect(page().sections.map((section) => [section.outlineKey, section.count])).toEqual([
      ['servers', 2],
      ['channels', 3],
      ['operations', 4],
      ['components', 6],
    ]);
    expect(page().sections[3].groups.map((group) => group.outlineKey)).toEqual([
      'components:schemas',
      'components:messages',
      'components:securitySchemes',
    ]);
  });

  it('names a channel by the address it is written under, with no box beside it', () => {
    expect(rowOf('channel:notes/commands')).toEqual({
      outlineKey: 'channel:notes/commands',
      name: 'notes/commands',
      renames: true,
      relations: [],
      folds: true,
      under: 'notes/commands',
    });
  });

  it('says an operation’s word as the text writes it, and the address of the channel it is in', () => {
    expect(rowOf('asyncOperation:sendCreateNote')).toEqual({
      outlineKey: 'asyncOperation:sendCreateNote',
      name: 'sendCreateNote',
      relations: [],
      folds: true,
      // The id it says is a name a page writes anew.
      renames: true,
      action: 'send',
      said: 'publish',
      place: 'notes/commands',
    });
    expect(rowOf('asyncOperation:subscribe:notes/presence').renames).toBeUndefined();
    expect(rowOf('asyncOperation:onNoteEvent')).toMatchObject({ action: 'receive', said: 'subscribe' });
    // A 3.x text's operation says the page's own word.
    const newer = buildSpecPage(sourceOf(NOTE_TOPICS));
    expect(newer?.sections.flatMap((section) => section.rows).some((row) => row.said !== undefined)).toBe(false);
  });

  it('says a server’s one URL, and that no rename follows a part named by name', () => {
    expect(rowOf('server:production')).toEqual({
      outlineKey: 'server:production',
      name: 'production',
      relations: [],
      folds: true,
      place: '{region}.mqtt.openheaders.io:8883',
      protocol: 'mqtts',
    });
    expect(rowOf('component:securitySchemes:tokens').renames).toBeUndefined();
    expect(rowOf('schema:Note').renames).toBe(true);
  });

  it('takes a part more and a field more its own way, and no value written in place', () => {
    const source = sourceOf(NOTE_TOPICS_26);
    expect(specPageWrites(source)).toBe(false);
    expect(specPageWrites(sourceOf(NOTE_TOPICS))).toBe(true);
    expect(page().sections.map((section) => [section.text, section.insert?.kind])).toEqual([
      ['servers', 'asyncServer'],
      ['channels', 'asyncChannel'],
      ['operations', 'asyncOperation'],
      ['components', undefined],
    ]);
    expect(page().sections[3].groups.map((group) => group.insert)).toEqual([
      { kind: 'asyncSchema' },
      { kind: 'asyncMessage' },
      { kind: 'asyncComponent', section: 'securitySchemes' },
    ]);
    // The kinds a 2.x text keeps a section for and holds none of, and no kind a later form brought.
    expect(page().lacks.map((lack) => lack.text)).toEqual([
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
    expect(specValueList(source, ['channels', 'notes/{noteId}/events', 'servers'])).toBeNull();
    expect(specValueKind(source, ['servers', 'production', 'protocol'])).toMatchObject({ kind: 'text' });
  });
});
