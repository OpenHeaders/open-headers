/**
 * An AsyncAPI 3 text read as a page — the head with no list of its own,
 * the sections with their counts, a section and a kind of reusable part
 * the text holds none of standing all the same, a row's folded facts
 * by the kind of its part, the document's own tags as a section of rows
 * that say how many parts say each, no page for a text of a format with none
 * (a 2.x text's page is `asyncapi-older-form`'s), and the
 * card an open row's body draws: the part's card, with the values the
 * row's line draws as its mark and its box first among its fields, what
 * a schema's quiet line says among them.
 */

import type { SpecFormat } from '@openheaders/core/types';
import {
  buildSpecCardOf,
  readSpecCardSource,
  type SpecCardSection,
} from '@openheaders/ui/workbench/components/specs/spec-card';
import {
  buildSpecPage,
  buildSpecRowCard,
  type SpecPage,
  type SpecPageRow,
  specPageHeld,
} from '@openheaders/ui/workbench/components/specs/spec-page';
import { specPartUsers } from '@openheaders/ui/workbench/components/specs/spec-part-users';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { describe, expect, it } from 'vitest';
import { NOTE_SCHEMAS } from '../../__fixtures__/asyncapi-note-schemas';
import { NOTE_TOPICS } from '../../__fixtures__/asyncapi-note-topics';

function pageOf(text: string, format: SpecFormat = 'asyncapi'): SpecPage | null {
  const groups = buildSpecOutlineGroups(text, format);
  if (groups === null) throw new Error('the fixture does not parse');
  return buildSpecPage(readSpecCardSource(text, format, groups));
}

function page(): SpecPage {
  const read = pageOf(NOTE_TOPICS);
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

describe('the head of an AsyncAPI page', () => {
  it('says the document’s name, version and description', () => {
    const { head } = page();
    expect(head.title).toBe('Note Topics');
    expect(head.subtitle).toBe('2.0.0');
    expect(head.description).toBe('Live changes to notes.');
    expect(head.where).toEqual([]);
  });

  it('says where the text writes what the head draws as a value: its name, its version and its plain facts', () => {
    const { head } = page();
    expect(head.titleAt).toEqual(['info', 'title']);
    expect(head.subtitleAt).toEqual(['info', 'version']);
    const [facts] = head.sections;
    if (facts.kind !== 'fields') throw new Error('the head’s first section lists no fields');
    expect(facts.fields.map((field) => [field.name, field.type.map((run) => run.at)])).toEqual([
      ['contact', [undefined]],
      ['id', [['id']]],
      ['defaultContentType', [['defaultContentType']]],
    ]);
  });

  it('keeps the head’s own facts, its tags among them, and leaves the servers and operations to the sections', () => {
    const headings = page().head.sections.map((section) =>
      section.heading === null ? null : section.heading.kind === 'group' ? section.heading.outlineKey : section.heading,
    );
    expect(headings).toEqual([null]);
  });

  it('says a reference to another file only where the head names one', () => {
    expect(page().head.external).toBe(false);
  });
});

describe('the sections of an AsyncAPI page', () => {
  it('lists the sections the text holds, in the document’s order of meaning, each with how many parts it holds', () => {
    expect(page().sections.map(({ outlineKey, count }) => [outlineKey, count])).toEqual([
      ['servers', 2],
      ['channels', 3],
      ['operations', 2],
      ['components', 9],
      ['tags', 2],
    ]);
  });

  it('lists a top section’s parts as rows and Components as a group for each kind the text holds, then for each it holds none of', () => {
    const [servers, , , components] = page().sections;
    expect(servers.rows.map((row) => row.outlineKey)).toEqual(['server:production', 'server:development']);
    expect(servers.groups).toEqual([]);
    expect(components.rows).toEqual([]);
    const held = components.groups.filter((group) => group.none !== true);
    // The kinds the text holds none of stand after the ones it holds, each with no row.
    expect(components.groups.slice(0, held.length)).toEqual(held);
    expect(components.groups.slice(held.length).map((group) => [group.none, group.rows])).toEqual(
      Array.from({ length: 11 }, () => [true, []]),
    );
    expect(held.map((group) => [group.outlineKey, group.rows.map((row) => row.name)])).toEqual([
      ['components:schemas', ['Note']],
      ['components:messages', ['NoteEvent']],
      ['components:securitySchemes', ['userPassword', 'clientCertificate']],
      ['components:servers', ['local']],
      ['components:serverVariables', ['region']],
      ['components:parameters', ['noteId']],
      ['components:operationTraits', ['delivered']],
      ['components:tags', ['notes']],
    ]);
  });

  it('lists a section the text holds no part of all the same, saying it holds none, with the Add that writes its first', () => {
    const read = pageOf(
      'asyncapi: 3.0.0\ninfo:\n  title: Bare\n  version: 1.0.0\nchannels:\n  only:\n    address: only\n',
    );
    expect(read?.sections.map(({ outlineKey, count, none }) => [outlineKey, count, none ?? false])).toEqual([
      ['servers', 0, true],
      ['channels', 1, false],
      ['operations', 0, true],
      // Components holds no part: every kind is a group of it that says so.
      ['components', 0, false],
      ['tags', 0, true],
    ]);
    expect(read?.sections[0]).toEqual({
      outlineKey: 'servers',
      text: 'servers',
      insert: { kind: 'asyncServer' },
      none: true,
      count: 0,
      rows: [],
      groups: [],
    });
    expect(read?.sections[3].groups).toHaveLength(19);
    expect(read?.sections[3].groups.every((group) => group.none === true && group.rows.length === 0)).toBe(true);
  });
});

describe('the tags of an AsyncAPI page', () => {
  const TAGGED = `asyncapi: 3.0.0
info:
  title: Tagged
  version: 1.0.0
  tags:
    - $ref: '#/components/tags/notes'
    - name: presence
      description: |
        Who is online.
        Kept for a minute.
    - name: unused
servers:
  production:
    host: mqtt.openheaders.io
    protocol: mqtt
    tags:
      - name: presence
channels:
  notes:
    address: notes
    tags:
      - $ref: '#/components/tags/notes'
    messages:
      changed:
        tags:
          - name: presence
          - name: presence
        payload:
          type: object
      copied:
        $ref: '#/components/messages/Copied'
operations:
  onChanged:
    action: receive
    channel:
      $ref: '#/channels/notes'
    tags:
      - name: notes
components:
  messages:
    Copied:
      tags:
        - name: unused
      payload:
        type: object
  tags:
    notes:
      name: notes
      description: Notes and their changes
`;

  it('are a section of rows after Components: each its name, the first line of what it is for, and how many parts say it', () => {
    const read = pageOf(TAGGED);
    const tags = read?.sections.at(-1);
    expect(tags).toMatchObject({ outlineKey: 'tags', count: 3, insert: { kind: 'asyncTag' }, groups: [] });
    expect(tags?.rows).toEqual([
      {
        outlineKey: 'tag:notes',
        name: 'notes',
        relations: [],
        // One written as a reference stands for its reusable tag, and says what that says.
        ref: { text: 'notes', outlineKey: 'component:tags:notes' },
        summary: 'Notes and their changes',
        // The channel says it by a reference to the reusable tag, the operation in place.
        uses: 2,
      },
      // A part that says a tag twice says it once.
      { outlineKey: 'tag:presence', name: 'presence', relations: [], summary: 'Who is online.', uses: 2 },
      // A channel's message written as a reference says what its reusable message says: that one alone is counted.
      { outlineKey: 'tag:unused', name: 'unused', relations: [], uses: 1 },
    ]);
  });

  it('say to a Delete the parts that say them by their name, which stay as written', () => {
    const groups = buildSpecOutlineGroups(TAGGED, 'asyncapi');
    if (groups === null) throw new Error('the fixture does not parse');
    const source = readSpecCardSource(TAGGED, 'asyncapi', groups);
    expect(specPartUsers(source, 'tag:presence')).toEqual(['production', 'changed']);
    expect(specPartUsers(source, 'tag:notes')).toEqual(['notes', 'onChanged']);
    // A reusable tag is named by references: the document's own entry, and the channel's.
    expect(specPartUsers(source, 'component:tags:notes')).toEqual(['notes']);
  });

  it('take no other name by their row: a tag’s name is a value it says, and no key', () => {
    expect(rowOf('tag:presence').renames).toBeUndefined();
    expect(rowOf('component:tags:notes').renames).toBe(true);
    // A reusable tag is named by references, and its row counts no part.
    expect(rowOf('component:tags:notes').uses).toBeUndefined();
  });
});

describe('what an Add writes at a head of an AsyncAPI page', () => {
  it('is the section’s own part at a top section’s head, and nothing at the head of Components', () => {
    expect(page().sections.map(({ outlineKey, insert }) => [outlineKey, insert])).toEqual([
      ['servers', { kind: 'asyncServer' }],
      ['channels', { kind: 'asyncChannel' }],
      ['operations', { kind: 'asyncOperation' }],
      ['components', undefined],
      ['tags', { kind: 'asyncTag' }],
    ]);
  });

  it('is the group’s own kind of part at a group’s head', () => {
    expect(page().sections[3].groups.map(({ outlineKey, insert }) => [outlineKey, insert])).toEqual([
      ['components:schemas', { kind: 'asyncSchema' }],
      ['components:messages', { kind: 'asyncMessage' }],
      ['components:securitySchemes', { kind: 'asyncComponent', section: 'securitySchemes' }],
      ['components:servers', { kind: 'asyncComponent', section: 'servers' }],
      ['components:serverVariables', { kind: 'asyncComponent', section: 'serverVariables' }],
      ['components:parameters', { kind: 'asyncComponent', section: 'parameters' }],
      ['components:operationTraits', { kind: 'asyncComponent', section: 'operationTraits' }],
      ['components:tags', { kind: 'asyncComponent', section: 'tags' }],
      // The kinds the text holds none of, in the kinds' own order: the Add writes the first of each.
      ['components:channels', { kind: 'asyncComponent', section: 'channels' }],
      ['components:operations', { kind: 'asyncComponent', section: 'operations' }],
      ['components:replies', { kind: 'asyncComponent', section: 'replies' }],
      ['components:replyAddresses', { kind: 'asyncComponent', section: 'replyAddresses' }],
      ['components:correlationIds', { kind: 'asyncComponent', section: 'correlationIds' }],
      ['components:messageTraits', { kind: 'asyncComponent', section: 'messageTraits' }],
      ['components:externalDocs', { kind: 'asyncComponent', section: 'externalDocs' }],
      ['components:serverBindings', { kind: 'asyncComponent', section: 'serverBindings' }],
      ['components:channelBindings', { kind: 'asyncComponent', section: 'channelBindings' }],
      ['components:operationBindings', { kind: 'asyncComponent', section: 'operationBindings' }],
      ['components:messageBindings', { kind: 'asyncComponent', section: 'messageBindings' }],
    ]);
  });
});

describe('what an AsyncAPI text holds none of', () => {
  const kindsOf = (read: SpecPage | null) =>
    (read?.sections ?? []).flatMap((section) =>
      section.groups.length > 0 ? section.groups.map((group) => group.outlineKey) : [section.outlineKey],
    );

  it('is listed with what it holds: every kind exactly once among its sections and its groups, whatever it holds', () => {
    const bare = pageOf(
      'asyncapi: 3.0.0\ninfo:\n  title: Bare\n  version: 1.0.0\nchannels:\n  only:\n    address: only\n',
    );
    for (const read of [page(), bare]) {
      expect(kindsOf(read)).toHaveLength(23);
      expect(new Set(kindsOf(read)).size).toBe(23);
    }
    // The document's own tags are the last section of a page.
    expect(bare?.sections.at(-1)).toEqual({
      outlineKey: 'tags',
      text: 'tags',
      insert: { kind: 'asyncTag' },
      none: true,
      count: 0,
      rows: [],
      groups: [],
    });
  });

  it('is left out of the page read as what the text holds alone', () => {
    const held = specPageHeld(page());
    expect(held.sections.map(({ outlineKey, count }) => [outlineKey, count])).toEqual([
      ['servers', 2],
      ['channels', 3],
      ['operations', 2],
      ['components', 9],
      ['tags', 2],
    ]);
    expect(held.sections[3].groups).toHaveLength(8);
    expect(held.sections[3].groups.some((group) => group.none === true)).toBe(false);
    const bare = pageOf(
      'asyncapi: 3.0.0\ninfo:\n  title: Bare\n  version: 1.0.0\nchannels:\n  only:\n    address: only\n',
    );
    if (bare === null) throw new Error('the text has no page');
    // A section of groups that holds no part goes with its groups.
    expect(specPageHeld(bare).sections.map((section) => section.outlineKey)).toEqual(['channels']);
  });
});

describe('a row of an AsyncAPI page', () => {
  it('says a server’s host with its pathname and its protocol', () => {
    expect(rowOf('server:production')).toEqual({
      outlineKey: 'server:production',
      name: 'production',
      renames: true,
      place: '{region}.mqtt.openheaders.io:8883/v2',
      protocol: 'mqtts',
      folds: true,
      inPlace: true,
      relations: [],
    });
  });

  it('reads a part written as a reference through it, and names the part it stands for', () => {
    expect(rowOf('server:development')).toEqual({
      outlineKey: 'server:development',
      name: 'development',
      renames: true,
      place: 'localhost:1883',
      protocol: 'mqtt',
      folds: true,
      inPlace: true,
      ref: { text: 'local', outlineKey: 'component:servers:local' },
      relations: [],
    });
  });

  it('says a channel’s address, and no operation on it', () => {
    expect(rowOf('channel:noteEvents')).toEqual({
      outlineKey: 'channel:noteEvents',
      name: 'noteEvents',
      renames: true,
      place: 'notes/{noteId}/events',
      folds: true,
      inPlace: true,
      relations: [],
    });
  });

  it('says an operation’s direction and its channel’s address, and neither its summary nor a message it lists', () => {
    expect(rowOf('asyncOperation:onNoteEvent')).toEqual({
      outlineKey: 'asyncOperation:onNoteEvent',
      name: 'onNoteEvent',
      renames: true,
      action: 'receive',
      place: 'notes/{noteId}/events',
      folds: true,
      inPlace: true,
      relations: [],
    });
  });

  it('says that an operation says a reply, of the one that does alone', () => {
    expect(rowOf('asyncOperation:sendCreateNote')).toEqual({
      outlineKey: 'asyncOperation:sendCreateNote',
      name: 'sendCreateNote',
      renames: true,
      action: 'send',
      reply: true,
      place: 'notes/commands',
      folds: true,
      inPlace: true,
      relations: [],
    });
    expect(rowOf('asyncOperation:onNoteEvent').reply).toBeUndefined();
  });

  it('says of a server, a channel and an operation, reusable ones too, that their parts start folded, and of no other part', () => {
    expect(rowOf('component:servers:local').folds).toBe(true);
    expect(rowOf('schema:Note').folds).toBeUndefined();
    expect(rowOf('component:securitySchemes:userPassword').folds).toBeUndefined();
  });

  it('marks any other part with the type it says, and with nothing where it says none', () => {
    expect(rowOf('component:securitySchemes:userPassword').chip).toBe('userPassword');
    expect(rowOf('schema:Note').chip).toBe('object');
    expect(rowOf('message:NoteEvent')).toEqual({
      outlineKey: 'message:NoteEvent',
      name: 'NoteEvent',
      renames: true,
      relations: [],
    });
  });

  it('says the summary of a part that is no server, channel or operation, and of none of those three', () => {
    const summed = NOTE_TOPICS.replace(
      '      title: Note event\n',
      '      title: Note event\n      summary: One change\n',
    )
      .replace('    address: notes/commands\n', '    address: notes/commands\n    summary: What a client asks\n')
      .replace('    protocol: mqtts\n', '    protocol: mqtts\n    summary: The broker clients use\n');
    const rows = pageOf(summed)?.sections.flatMap((section) => [
      ...section.rows,
      ...section.groups.flatMap((group) => group.rows),
    ]);
    const summaryOf = (outlineKey: string) => rows?.find((row) => row.outlineKey === outlineKey)?.summary;
    expect(summaryOf('message:NoteEvent')).toBe('One change');
    expect(summaryOf('channel:noteCommands')).toBeUndefined();
    expect(summaryOf('server:production')).toBeUndefined();
  });
});

describe('a text with no page', () => {
  it('is a text of a format with no page', () => {
    expect(pageOf('type Query {\n  note: String\n}\n', 'graphql')).toBeNull();
  });
});

describe('the card of an open row', () => {
  const source = (text: string) => {
    const groups = buildSpecOutlineGroups(text, 'asyncapi');
    if (groups === null) throw new Error('the fixture does not parse');
    return readSpecCardSource(text, 'asyncapi', groups);
  };
  const cardOf = (outlineKey: string, text = NOTE_TOPICS) => {
    const card = buildSpecCardOf(source(text), outlineKey);
    if (card === null) throw new Error(`the text has no part ${outlineKey}`);
    return card;
  };
  const rowCardOf = (outlineKey: string, text = NOTE_TOPICS) => {
    const card = buildSpecRowCard(source(text), outlineKey);
    if (card === null) throw new Error(`the text has no part ${outlineKey}`);
    return card;
  };
  const names = (section: SpecCardSection | undefined) =>
    section?.kind === 'fields' ? section.fields.map((field) => field.name) : null;

  it('lists the values the row’s line draws as its mark and its box first among the part’s own fields', () => {
    const card = cardOf('server:production');
    const row = rowCardOf('server:production');
    expect(names(card.sections[0])).toEqual(['protocolVersion']);
    expect(names(row.sections[0])).toEqual(['host', 'pathname', 'protocol', 'protocolVersion']);
    // The same fields, said once: the card's own are the card's, and every other section is as it was.
    expect(row.sections[0]).toEqual({
      ...card.sections[0],
      fields: [...(card.lineFields ?? []), ...(card.sections[0].kind === 'fields' ? card.sections[0].fields : [])],
    });
    expect(row.sections.slice(1)).toEqual(card.sections.slice(1));
    expect({ ...row, sections: [] }).toEqual({ ...card, sections: [] });
  });

  it('opens a section for them where the card lists no field of its own', () => {
    const card = cardOf('channel:noteEvents');
    const row = rowCardOf('channel:noteEvents');
    expect(names(card.sections[0])).toBeNull();
    expect(row.sections[0]).toEqual({
      kind: 'fields',
      heading: null,
      chips: [],
      of: [],
      fields: card.lineFields,
      keywords: true,
    });
    expect(names(row.sections[0])).toEqual(['address']);
    expect(row.sections.slice(1)).toEqual(card.sections);
  });

  it('says of what a part itself says that its fields are the document’s keywords, and never of fields listed by name', () => {
    const keywords = (section: SpecCardSection | undefined) => section?.kind === 'fields' && section.keywords === true;
    // A channel's address, an operation's own values, a reply's under its heading, an array's items.
    expect(keywords(rowCardOf('channel:noteEvents').sections[0])).toBe(true);
    expect(keywords(rowCardOf('asyncOperation:onNoteEvent').sections[0])).toBe(true);
    expect(keywords(rowCardOf('schema:Names', NOTE_SCHEMAS).sections[0])).toBe(true);
    const reply = cardOf('asyncOperation:sendCreateNote').sections.find(
      (section) => section.heading?.kind === 'label' && section.heading.label === 'reply',
    );
    expect(keywords(reply)).toBe(true);
    // A schema's properties are names its author chose; so are a server's variables.
    expect(rowCardOf('schema:Note').sections.map(keywords).slice(0, 2)).toEqual([true, false]);
    const variables = cardOf('server:production').sections.find(
      (section) => section.heading?.kind === 'label' && section.heading.label === 'variables',
    );
    expect(variables?.kind).toBe('fields');
    expect(keywords(variables)).toBe(false);
  });

  it('never joins them to fields that stand under a heading, or that are a schema’s', () => {
    // A security scheme's first section is what refers to it: its type opens a section above.
    const scheme = rowCardOf('component:securitySchemes:userPassword');
    expect(names(scheme.sections[0])).toEqual(['type']);
    expect(scheme.sections.slice(1)).toEqual(cardOf('component:securitySchemes:userPassword').sections);
    // A message whose first fields are its payload's: its content type opens a section above them.
    const text = [
      'asyncapi: 3.0.0',
      'info:',
      '  title: T',
      '  version: 1.0.0',
      'components:',
      '  messages:',
      '    Ping:',
      '      contentType: text/plain',
      '      payload:',
      '        type: object',
      '        properties:',
      '          op:',
      '            type: string',
      '',
    ].join('\n');
    const ping = rowCardOf('message:Ping', text);
    // Between the two stands the place of the traits the message could list: a section of names, no fields.
    expect(ping.sections.map(names).slice(0, 3)).toEqual([['contentType'], null, ['op']]);
    expect(ping.sections.slice(1)).toEqual(cardOf('message:Ping', text).sections);
    // A schema's properties stand under their keyword: the type it writes opens a section above them.
    const note = rowCardOf('schema:Note');
    expect(note.sections.map(names).slice(0, 2)).toEqual([['type'], ['id', 'state']]);
    expect(note.sections.slice(1)).toEqual(cardOf('schema:Note').sections);
  });

  it('lists what a schema says beside its type among them: all that its quiet line says', () => {
    const card = cardOf('schema:Count', NOTE_SCHEMAS);
    const row = rowCardOf('schema:Count', NOTE_SCHEMAS);
    expect(card.subtitle).toBe('minimum: 0 · maximum: 10');
    expect(names(row.sections[0])).toEqual(['type', 'minimum', 'maximum']);
    expect(row.sections.slice(1)).toEqual(card.sections);
    expect({ ...row, sections: [] }).toEqual({ ...card, sections: [] });
  });

  it('joins them to what an array’s items are: one more value under its own keyword', () => {
    const row = rowCardOf('schema:Names', NOTE_SCHEMAS);
    expect(names(row.sections[0])).toEqual(['type', 'items']);
    expect(row.sections.slice(1)).toEqual(cardOf('schema:Names', NOTE_SCHEMAS).sections.slice(1));
    // A schema that says nothing of itself is its card as it is.
    expect(rowCardOf('schema:Implied', NOTE_SCHEMAS)).toEqual(cardOf('schema:Implied', NOTE_SCHEMAS));
  });

  it('leads an operation’s fields with its direction, which its line draws as its lead', () => {
    const operation = rowCardOf('asyncOperation:onNoteEvent');
    expect(operation.sections.map(names)[0]).toEqual(['action', 'channel', 'summary']);
    expect(operation.sections.slice(1)).toEqual(cardOf('asyncOperation:onNoteEvent').sections.slice(1));
  });

  it('is the part’s card as it is where the line draws no value of the part’s own', () => {
    for (const outlineKey of ['component:serverVariables:region', 'components']) {
      expect(rowCardOf(outlineKey), outlineKey).toEqual(cardOf(outlineKey));
    }
  });

  it('is none for a key the outline does not hold', () => {
    expect(buildSpecRowCard(source(NOTE_TOPICS), 'server:gone')).toBeNull();
  });
});
