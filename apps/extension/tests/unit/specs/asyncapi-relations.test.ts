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
 */

import { asyncApiNamedAt } from '@openheaders/ui/workbench/components/specs/asyncapi-relations';
import { readSpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { describe, expect, it } from 'vitest';
import { NOTE_TOPICS } from '../../__fixtures__/asyncapi-note-topics';

function namedAt(text: string, ...at: string[]) {
  const groups = buildSpecOutlineGroups(text, 'asyncapi');
  if (groups === null) throw new Error('the text has no outline');
  const { document } = readSpecCardSource(text, 'asyncapi', groups);
  if (document?.format !== 'asyncapi') throw new Error('the text has no reader');
  return asyncApiNamedAt(document.reading, at);
}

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
