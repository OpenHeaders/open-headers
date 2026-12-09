/**
 * AsyncAPI's relations — which places of an AsyncAPI 3 text name
 * another of its parts, and the parts each can name.
 *
 * Pins the contract: the reference under an operation's `channel`, and
 * under its reply's, names a channel. One written in the document's own
 * sections can name a channel of the document's own; one written among
 * the reusable parts — an operation there, its reply, a reusable reply
 * — any channel the text holds. Each is said by its name, the pointer
 * the text writes for it and its address; the one the reference names
 * is marked, and none is where it names a part that is none of them.
 * Any other place names no part.
 *
 * A list of names: an operation's `messages` can name the messages of
 * its channel, and a reply's those of the channel the reply is on —
 * none where it says no channel; a channel's `servers` the document's
 * own servers — and the reusable ones too where the channel is a
 * reusable one; an operation's `traits` the reusable traits of an
 * operation and a message's those of a message. Each is said by its
 * name, the key of its row and a pointer to it, the ones the list names
 * marked; what else the list holds is said as the text writes it, ruled
 * out where the format takes no other. An item that is no reference is
 * not said.
 */

import { asyncApiListedAt, asyncApiNamedAt } from '@openheaders/ui/workbench/components/specs/asyncapi-relations';
import { readSpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { describe, expect, it } from 'vitest';
import { NOTE_TOPICS } from '../../__fixtures__/asyncapi-note-topics';

function readingOf(text: string) {
  const groups = buildSpecOutlineGroups(text, 'asyncapi');
  if (groups === null) throw new Error('the text has no outline');
  const { document } = readSpecCardSource(text, 'asyncapi', groups);
  if (document?.format !== 'asyncapi') throw new Error('the text has no reader');
  return document.reading;
}

const namedAt = (text: string, ...at: string[]) => asyncApiNamedAt(readingOf(text), at);
const listedAt = (text: string, ...at: string[]) => asyncApiListedAt(readingOf(text), at);

function swapped(text: string, was: string, next: string): string {
  const swappedText = text.replace(was, next);
  if (swappedText === text) throw new Error(`the text does not say ${was}`);
  return swappedText;
}

/** The fixture's own channels, as a reference that names `said` reads them. */
const own = (said: string | null) => [
  {
    written: '#/channels/noteEvents',
    name: 'noteEvents',
    said: said === 'noteEvents',
    detail: 'notes/{noteId}/events',
  },
  { written: '#/channels/noteCommands', name: 'noteCommands', said: said === 'noteCommands', detail: 'notes/commands' },
  { written: '#/channels/noteReplies', name: 'noteReplies', said: said === 'noteReplies', detail: 'notes/replies' },
];

/** The fixture with a reusable channel, a reusable operation that says a reply, and a reusable reply. */
const REUSABLE = swapped(
  NOTE_TOPICS,
  'components:\n',
  [
    'components:',
    '  channels:',
    '    audit:',
    '      address: notes/audit',
    '    quiet: {}',
    '  operations:',
    '    shared:',
    '      action: send',
    '      channel:',
    "        $ref: '#/components/channels/audit'",
    '      reply:',
    '        channel:',
    "          $ref: '#/channels/noteReplies'",
    '  replies:',
    '    back:',
    '      channel:',
    "        $ref: '#/channels/noteCommands'",
    '',
  ].join('\n'),
);

/** Every channel the text with the reusable parts holds: the document's own, then the reusable ones. */
const any = (said: string) => [
  ...own(said),
  { written: '#/components/channels/audit', name: 'audit', said: said === 'audit', detail: 'notes/audit' },
  { written: '#/components/channels/quiet', name: 'quiet', said: false },
];

describe('the channel an operation or a reply says it is on', () => {
  it('is one of the document’s own channels for an operation of the document’s own, the one it names marked', () => {
    expect(namedAt(NOTE_TOPICS, 'operations', 'onNoteEvent', 'channel', '$ref')).toEqual(own('noteEvents'));
    expect(namedAt(NOTE_TOPICS, 'operations', 'sendCreateNote', 'channel', '$ref')).toEqual(own('noteCommands'));
  });

  it('is one of them for the reply of such an operation', () => {
    expect(namedAt(NOTE_TOPICS, 'operations', 'sendCreateNote', 'reply', 'channel', '$ref')).toEqual(
      own('noteReplies'),
    );
  });

  it('is any channel the text holds for a reusable operation, its reply and a reusable reply', () => {
    const shared = ['components', 'operations', 'shared'];
    expect(namedAt(REUSABLE, ...shared, 'channel', '$ref')).toEqual(any('audit'));
    expect(namedAt(REUSABLE, ...shared, 'reply', 'channel', '$ref')).toEqual(any('noteReplies'));
    expect(namedAt(REUSABLE, 'components', 'replies', 'back', 'channel', '$ref')).toEqual(any('noteCommands'));
    // The document's own operations still name the document's own channels alone.
    expect(namedAt(REUSABLE, 'operations', 'onNoteEvent', 'channel', '$ref')).toEqual(own('noteEvents'));
  });

  it('marks none where the reference names a part that is none of them', () => {
    const gone = swapped(NOTE_TOPICS, "$ref: '#/channels/noteEvents'", "$ref: '#/channels/gone'");
    expect(namedAt(gone, 'operations', 'onNoteEvent', 'channel', '$ref')).toEqual(own(null));
    const elsewhere = swapped(NOTE_TOPICS, "$ref: '#/channels/noteEvents'", "$ref: 'shared.yaml#/channels/notes'");
    expect(namedAt(elsewhere, 'operations', 'onNoteEvent', 'channel', '$ref')).toEqual(own(null));
    // A reference to another file is never read as one into this text, whatever its path reads like.
    const beside = swapped(NOTE_TOPICS, "$ref: '#/channels/noteEvents'", '$ref: ./channels/noteEvents');
    expect(namedAt(beside, 'operations', 'onNoteEvent', 'channel', '$ref')).toEqual(own(null));
    // A reusable channel is none an operation of the document's own can name.
    const reusable = swapped(REUSABLE, "$ref: '#/channels/noteEvents'", "$ref: '#/components/channels/audit'");
    expect(namedAt(reusable, 'operations', 'onNoteEvent', 'channel', '$ref')).toEqual(own(null));
  });

  it('writes a pointer with `~` and `/` in a channel’s name written out', () => {
    const odd = swapped(NOTE_TOPICS, '  noteReplies:\n', "  'notes/replies~v2':\n");
    expect(namedAt(odd, 'operations', 'onNoteEvent', 'channel', '$ref')?.[2]).toEqual({
      written: '#/channels/notes~1replies~0v2',
      name: 'notes/replies~v2',
      said: false,
      detail: 'notes/replies',
    });
  });

  it('holds no channel where the text holds none', () => {
    const bare =
      "asyncapi: 3.0.0\ninfo:\n  title: Bare\n  version: 1.0.0\noperations:\n  send:\n    action: send\n    channel:\n      $ref: '#/channels/notes'\n";
    expect(namedAt(bare, 'operations', 'send', 'channel', '$ref')).toEqual([]);
  });
});

describe('a place that names no part', () => {
  it('is any other place: a plain value, a reference of another keyword, a channel’s own', () => {
    expect(namedAt(NOTE_TOPICS, 'operations', 'onNoteEvent', 'action')).toBeNull();
    expect(namedAt(NOTE_TOPICS, 'operations', 'onNoteEvent', 'channel')).toBeNull();
    expect(namedAt(NOTE_TOPICS, 'operations', 'onNoteEvent', 'traits', '0', '$ref')).toBeNull();
    expect(namedAt(NOTE_TOPICS, 'servers', 'development', '$ref')).toBeNull();
    expect(namedAt(NOTE_TOPICS, 'channels', 'noteEvents', 'messages', 'noteEvent', '$ref')).toBeNull();
    expect(namedAt(NOTE_TOPICS, 'channel', '$ref')).toBeNull();
    // An operation's reply written as a reference names a reply, and what a channel says beside its reference no part.
    expect(namedAt(NOTE_TOPICS, 'operations', 'sendCreateNote', 'reply', '$ref')).toBeNull();
    expect(namedAt(NOTE_TOPICS, 'operations', 'onNoteEvent', 'channel', 'description')).toBeNull();
  });

  it('is a `channel` of a part that says none by the format: a server’s, a reply’s of the document’s own sections', () => {
    expect(namedAt(NOTE_TOPICS, 'servers', 'production', 'channel', '$ref')).toBeNull();
    expect(namedAt(NOTE_TOPICS, 'replies', 'back', 'channel', '$ref')).toBeNull();
    expect(namedAt(NOTE_TOPICS, 'operations', 'sendCreateNote', 'bindings', 'channel', '$ref')).toBeNull();
    expect(namedAt(NOTE_TOPICS, 'components', 'messages', 'NoteEvent', 'channel', '$ref')).toBeNull();
  });
});

describe('the messages an operation lists', () => {
  const SEND = ['operations', 'sendCreateNote', 'messages'];
  const createNote = (said: boolean) => ({
    written: '#/channels/noteCommands/messages/createNote',
    name: 'createNote',
    outlineKey: 'channel:noteCommands:message:createNote',
    said,
  });
  const ping = (said: boolean) => ({
    written: '#/channels/noteCommands/messages/ping',
    name: 'ping',
    outlineKey: 'channel:noteCommands:message:ping',
    said,
  });
  const noteEvent = {
    written: '#/channels/noteEvents/messages/noteEvent',
    name: 'noteEvent',
    outlineKey: 'channel:noteEvents:message:noteEvent',
    said: false,
  };

  it('are of its channel: each by its name, its row’s key and a pointer to it, the ones it lists marked', () => {
    expect(listedAt(NOTE_TOPICS, ...SEND)).toEqual({ parts: [createNote(true), ping(false)], strays: [] });
    const both = swapped(
      NOTE_TOPICS,
      "      - $ref: '#/channels/noteCommands/messages/createNote'\n",
      "      - $ref: '#/channels/noteCommands/messages/ping'\n      - $ref: '#/channels/noteCommands/messages/createNote'\n",
    );
    // In the order the channel writes them, whatever order the list does.
    expect(listedAt(both, ...SEND)).toEqual({ parts: [createNote(true), ping(true)], strays: [] });
  });

  it('are every message of its channel, none marked, where it lists none', () => {
    expect(listedAt(NOTE_TOPICS, 'operations', 'onNoteEvent', 'messages')).toEqual({ parts: [noteEvent], strays: [] });
  });

  it('says a listed message of another channel as the text writes it, ruled out: an operation put on another channel', () => {
    const moved = swapped(
      NOTE_TOPICS,
      "    channel:\n      $ref: '#/channels/noteCommands'\n",
      "    channel:\n      $ref: '#/channels/noteEvents'\n",
    );
    expect(listedAt(moved, ...SEND)).toEqual({
      parts: [noteEvent],
      strays: [{ written: '#/channels/noteCommands/messages/createNote', ruledOut: true }],
    });
  });

  it('says a reusable message, a message of another file and a pointer that leads nowhere the same way', () => {
    const others = swapped(
      NOTE_TOPICS,
      "      - $ref: '#/channels/noteCommands/messages/createNote'\n",
      [
        "      - $ref: '#/components/messages/NoteEvent'",
        "      - $ref: 'shared.yaml#/messages/Ping'",
        "      - $ref: '#/channels/noteCommands/messages/gone'",
        "      - $ref: '#/channels/noteCommands/messages/ping'",
        '',
      ].join('\n'),
    );
    expect(listedAt(others, ...SEND)).toEqual({
      parts: [createNote(false), ping(true)],
      strays: [
        { written: '#/components/messages/NoteEvent', ruledOut: true },
        { written: 'shared.yaml#/messages/Ping', ruledOut: true },
        { written: '#/channels/noteCommands/messages/gone', ruledOut: true },
      ],
    });
  });

  it('says one reference a list holds twice as one part, and twice where it is none of them', () => {
    const twice = swapped(
      NOTE_TOPICS,
      "      - $ref: '#/channels/noteCommands/messages/createNote'\n",
      [
        "      - $ref: '#/channels/noteCommands/messages/createNote'",
        "      - $ref: '#/channels/noteCommands/messages/createNote'",
        "      - $ref: '#/channels/noteEvents/messages/noteEvent'",
        "      - $ref: '#/channels/noteEvents/messages/noteEvent'",
        '',
      ].join('\n'),
    );
    expect(listedAt(twice, ...SEND)).toEqual({
      parts: [createNote(true), ping(false)],
      strays: [
        { written: '#/channels/noteEvents/messages/noteEvent', ruledOut: true },
        { written: '#/channels/noteEvents/messages/noteEvent', ruledOut: true },
      ],
    });
  });

  it('says nothing of an item that is no reference', () => {
    const inPlace = swapped(
      NOTE_TOPICS,
      "      - $ref: '#/channels/noteCommands/messages/createNote'\n",
      '      - payload:\n          type: object\n',
    );
    expect(listedAt(inPlace, ...SEND)).toEqual({ parts: [createNote(false), ping(false)], strays: [] });
  });

  it('holds no part where the operation’s channel is not in the text, or is named in another file', () => {
    const stray = { written: '#/channels/noteCommands/messages/createNote', ruledOut: true };
    for (const ref of ["'#/channels/gone'", 'shared.yaml#/channels/notes']) {
      const text = swapped(
        NOTE_TOPICS,
        "    channel:\n      $ref: '#/channels/noteCommands'\n",
        `    channel:\n      $ref: ${ref}\n`,
      );
      expect(listedAt(text, ...SEND), ref).toEqual({ parts: [], strays: [stray] });
    }
  });

  it('are those of a reusable channel for an operation on one, with no row to lead to', () => {
    const text = swapped(
      NOTE_TOPICS,
      'components:\n',
      [
        'components:',
        '  channels:',
        '    audit:',
        '      address: notes/audit',
        '      messages:',
        '        audited:',
        '          payload:',
        '            type: object',
        '  operations:',
        '    shared:',
        '      action: send',
        '      channel:',
        "        $ref: '#/components/channels/audit'",
        '      messages:',
        "        - $ref: '#/components/channels/audit/messages/audited'",
        '',
      ].join('\n'),
    );
    expect(listedAt(text, 'components', 'operations', 'shared', 'messages')).toEqual({
      parts: [{ written: '#/components/channels/audit/messages/audited', name: 'audited', said: true }],
      strays: [],
    });
  });
});

describe('the servers a channel is on', () => {
  const EVENTS = ['channels', 'noteEvents', 'servers'];
  const production = (said: boolean) => ({
    written: '#/servers/production',
    name: 'production',
    outlineKey: 'server:production',
    said,
  });
  const development = (said: boolean) => ({
    written: '#/servers/development',
    name: 'development',
    outlineKey: 'server:development',
    said,
  });

  it('are the document’s own for one of its own channels, the ones it names marked', () => {
    expect(listedAt(NOTE_TOPICS, ...EVENTS)).toEqual({ parts: [production(true), development(false)], strays: [] });
    expect(listedAt(NOTE_TOPICS, 'channels', 'noteCommands', 'servers')).toEqual({
      parts: [production(false), development(false)],
      strays: [],
    });
  });

  it('says any other server such a channel names as the text writes it, ruled out: a reusable one, one of another file', () => {
    const others = swapped(
      NOTE_TOPICS,
      "      - $ref: '#/servers/production'\n",
      "      - $ref: '#/components/servers/local'\n      - $ref: 'shared.yaml#/servers/edge'\n",
    );
    expect(listedAt(others, ...EVENTS)).toEqual({
      parts: [production(false), development(false)],
      strays: [
        { written: '#/components/servers/local', ruledOut: true },
        { written: 'shared.yaml#/servers/edge', ruledOut: true },
      ],
    });
  });

  it('never reads a reference to another file as one into this text, whatever its path reads like', () => {
    const beside = swapped(
      NOTE_TOPICS,
      "      - $ref: '#/servers/production'\n",
      '      - $ref: ./servers/production\n',
    );
    expect(listedAt(beside, ...EVENTS)).toEqual({
      parts: [production(false), development(false)],
      strays: [{ written: './servers/production', ruledOut: true }],
    });
  });

  it('are any server the text holds for a reusable channel, which may name one of another file too', () => {
    const text = swapped(
      NOTE_TOPICS,
      'components:\n',
      [
        'components:',
        '  channels:',
        '    audit:',
        '      address: notes/audit',
        '      servers:',
        "        - $ref: '#/components/servers/local'",
        "        - $ref: 'shared.yaml#/servers/edge'",
        "        - $ref: '#/servers/gone'",
        '',
      ].join('\n'),
    );
    expect(listedAt(text, 'components', 'channels', 'audit', 'servers')).toEqual({
      parts: [
        production(false),
        development(false),
        { written: '#/components/servers/local', name: 'local', outlineKey: 'component:servers:local', said: true },
      ],
      strays: [
        { written: 'shared.yaml#/servers/edge', ruledOut: false },
        // A pointer into this text that leads to no server names none, wherever the channel is written.
        { written: '#/servers/gone', ruledOut: true },
      ],
    });
  });
});

describe('the messages a reply lists', () => {
  const REPLY = ['operations', 'sendCreateNote', 'reply', 'messages'];
  const CREATED = '#/channels/noteReplies/messages/noteCreated';
  const noteCreated = (said: boolean) => ({
    written: CREATED,
    name: 'noteCreated',
    outlineKey: 'channel:noteReplies:message:noteCreated',
    said,
  });

  it('are of the channel the reply is on, the ones it lists marked, and none marked where it lists none', () => {
    expect(listedAt(NOTE_TOPICS, ...REPLY)).toEqual({ parts: [noteCreated(true)], strays: [] });
    const none = swapped(NOTE_TOPICS, `      messages:\n        - $ref: '${CREATED}'\n`, '');
    expect(listedAt(none, ...REPLY)).toEqual({ parts: [noteCreated(false)], strays: [] });
  });

  it('says a message of any other channel as the text writes it, ruled out: one of the operation’s own channel', () => {
    const own = swapped(
      NOTE_TOPICS,
      `        - $ref: '${CREATED}'\n`,
      "        - $ref: '#/channels/noteCommands/messages/createNote'\n",
    );
    expect(listedAt(own, ...REPLY)).toEqual({
      parts: [noteCreated(false)],
      strays: [{ written: '#/channels/noteCommands/messages/createNote', ruledOut: true }],
    });
  });

  it('can name none where the reply says no channel: what it lists is said as the text writes it, ruled out', () => {
    const lost = swapped(NOTE_TOPICS, "      channel:\n        $ref: '#/channels/noteReplies'\n", '');
    expect(listedAt(lost, ...REPLY)).toEqual({ parts: [], strays: [{ written: CREATED, ruledOut: true }] });
    const bare = swapped(lost, `      messages:\n        - $ref: '${CREATED}'\n`, '');
    expect(listedAt(bare, ...REPLY)).toEqual({ parts: [], strays: [] });
  });

  it('are those of its own channel for a reusable operation’s reply and for a reusable reply', () => {
    expect(listedAt(REUSABLE, 'components', 'operations', 'shared', 'reply', 'messages')).toEqual({
      parts: [noteCreated(false)],
      strays: [],
    });
    expect(listedAt(REUSABLE, 'components', 'replies', 'back', 'messages')?.parts.map((part) => part.name)).toEqual([
      'createNote',
      'ping',
    ]);
  });
});

describe('the traits an operation or a message takes', () => {
  const RECEIVE = ['operations', 'onNoteEvent', 'traits'];
  const DELIVERED = '#/components/operationTraits/delivered';
  const delivered = (said: boolean) => ({
    written: DELIVERED,
    name: 'delivered',
    outlineKey: 'component:operationTraits:delivered',
    said,
  });
  const traced = {
    written: '#/components/messageTraits/traced',
    name: 'traced',
    outlineKey: 'component:messageTraits:traced',
    said: false,
  };
  /** The fixture with a reusable trait of a message. */
  const TRACED = swapped(
    NOTE_TOPICS,
    '  operationTraits:\n',
    '  messageTraits:\n    traced:\n      contentType: application/json\n  operationTraits:\n',
  );

  it('are the reusable traits of an operation for an operation, the ones it lists marked', () => {
    expect(listedAt(NOTE_TOPICS, ...RECEIVE)).toEqual({ parts: [delivered(true)], strays: [] });
    expect(listedAt(NOTE_TOPICS, 'operations', 'sendCreateNote', 'traits')).toEqual({
      parts: [delivered(false)],
      strays: [],
    });
    expect(listedAt(REUSABLE, 'components', 'operations', 'shared', 'traits')).toEqual({
      parts: [delivered(false)],
      strays: [],
    });
  });

  it('are the reusable traits of a message for a message: a reusable one, and one a channel writes itself', () => {
    expect(listedAt(TRACED, 'components', 'messages', 'NoteEvent', 'traits')).toEqual({ parts: [traced], strays: [] });
    expect(listedAt(TRACED, 'channels', 'noteCommands', 'messages', 'createNote', 'traits')).toEqual({
      parts: [traced],
      strays: [],
    });
    // Each kind takes its own: an operation none of a message's.
    expect(listedAt(TRACED, ...RECEIVE)).toEqual({ parts: [delivered(true)], strays: [] });
  });

  it('holds no part in a text with no reusable trait of the kind', () => {
    expect(listedAt(NOTE_TOPICS, 'components', 'messages', 'NoteEvent', 'traits')).toEqual({ parts: [], strays: [] });
  });

  it('says a trait of another file as the text writes it, and rules out a pointer into this text that is none of them', () => {
    const others = swapped(
      TRACED,
      `      - $ref: '${DELIVERED}'\n`,
      [
        "      - $ref: 'shared.yaml#/traits/audited'",
        "      - $ref: '#/components/operationTraits/gone'",
        "      - $ref: '#/components/messageTraits/traced'",
        '',
      ].join('\n'),
    );
    expect(listedAt(others, ...RECEIVE)).toEqual({
      parts: [delivered(false)],
      strays: [
        { written: 'shared.yaml#/traits/audited', ruledOut: false },
        { written: '#/components/operationTraits/gone', ruledOut: true },
        { written: '#/components/messageTraits/traced', ruledOut: true },
      ],
    });
  });

  it('says nothing of a trait written in place', () => {
    const inPlace = swapped(
      NOTE_TOPICS,
      `      - $ref: '${DELIVERED}'\n`,
      `      - description: Kept for a day\n      - $ref: '${DELIVERED}'\n`,
    );
    expect(listedAt(inPlace, ...RECEIVE)).toEqual({ parts: [delivered(true)], strays: [] });
  });
});

describe('a place that is no list of names', () => {
  it('is any other list, and one of these keywords in a part of another kind or deeper than a part', () => {
    expect(listedAt(NOTE_TOPICS, 'channels', 'noteEvents', 'messages')).toBeNull();
    expect(listedAt(NOTE_TOPICS, 'operations', 'sendCreateNote', 'servers')).toBeNull();
    expect(listedAt(NOTE_TOPICS, 'servers', 'production', 'security')).toBeNull();
    expect(listedAt(NOTE_TOPICS, 'info', 'tags')).toBeNull();
    expect(listedAt(NOTE_TOPICS, 'servers', 'production', 'servers')).toBeNull();
    expect(listedAt(NOTE_TOPICS, 'components', 'messages', 'NoteEvent', 'messages')).toBeNull();
    expect(listedAt(NOTE_TOPICS, 'operations', 'sendCreateNote', 'bindings', 'messages')).toBeNull();
    expect(listedAt(NOTE_TOPICS, 'operations', 'messages')).toBeNull();
    expect(listedAt(NOTE_TOPICS, 'messages')).toBeNull();
  });

  it('is `traits` of a part that takes none: a server, a channel, a reply, a trait', () => {
    expect(listedAt(NOTE_TOPICS, 'servers', 'production', 'traits')).toBeNull();
    expect(listedAt(NOTE_TOPICS, 'channels', 'noteEvents', 'traits')).toBeNull();
    expect(listedAt(NOTE_TOPICS, 'operations', 'sendCreateNote', 'reply', 'traits')).toBeNull();
    expect(listedAt(NOTE_TOPICS, 'components', 'operationTraits', 'delivered', 'traits')).toBeNull();
    expect(listedAt(NOTE_TOPICS, 'traits')).toBeNull();
  });

  it('is a reply’s other lists, a reply the format knows no place for, and a place deeper than what lists', () => {
    expect(listedAt(NOTE_TOPICS, 'operations', 'sendCreateNote', 'reply', 'servers')).toBeNull();
    // A reply is one an operation writes in place, or a reusable one: the document has no section of them.
    expect(listedAt(NOTE_TOPICS, 'replies', 'back', 'messages')).toBeNull();
    expect(listedAt(NOTE_TOPICS, 'operations', 'sendCreateNote', 'reply', 'address', 'messages')).toBeNull();
    expect(listedAt(NOTE_TOPICS, 'channels', 'noteCommands', 'reply', 'messages')).toBeNull();
    // A message is a reusable one, or one a channel writes under its `messages`.
    expect(listedAt(NOTE_TOPICS, 'messages', 'NoteEvent', 'traits')).toBeNull();
    expect(listedAt(NOTE_TOPICS, 'channels', 'noteCommands', 'parameters', 'noteId', 'traits')).toBeNull();
    expect(listedAt(NOTE_TOPICS, 'operations', 'sendCreateNote', 'messages', '0', 'traits')).toBeNull();
    expect(listedAt(NOTE_TOPICS, 'channels', 'noteCommands', 'messages', 'createNote', 'payload', 'traits')).toBeNull();
    expect(listedAt(NOTE_TOPICS, 'channels', 'noteCommands', 'messages', 'traits')).toBeNull();
  });
});
