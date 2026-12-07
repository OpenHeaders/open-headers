/**
 * What a plain value of a spec's text can be written as, asked by where
 * the value is written.
 *
 * Pins the contract: the text says what it writes at a place — true or
 * false is one of those two, a number takes a number — and where it
 * writes a string the format says whether the place takes one of a set:
 * an operation's direction, a security scheme's type, and where a key
 * is carried by the type of the scheme that asks for it — or names one
 * of the text's own parts: the channel an operation is on. Any other
 * place takes a text: a set the format leaves open, which comes with
 * its known members (`asyncapi-open-sets`), a keyword of no set, a
 * place that is no field of a part, and every place of a text no
 * reader reads. A number refuses a text the syntax reads as anything
 * else; no other kind refuses a text here.
 */

import { readSpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import {
  type SpecValueKind,
  specValueKind,
  specValueRefuses,
} from '@openheaders/ui/workbench/components/specs/spec-value-kinds';
import { describe, expect, it } from 'vitest';
import { NOTE_TOPICS } from '../../__fixtures__/asyncapi-note-topics';

const TEXT: SpecValueKind = { kind: 'text' };
const NUMBER: SpecValueKind = { kind: 'number' };

function kindAt(text: string, ...at: string[]): SpecValueKind {
  const groups = buildSpecOutlineGroups(text, 'asyncapi');
  if (groups === null) throw new Error('the text has no outline');
  return specValueKind(readSpecCardSource(text, 'asyncapi', groups), at);
}

function swapped(was: string, next: string): string {
  const text = NOTE_TOPICS.replace(was, next);
  if (text === NOTE_TOPICS) throw new Error(`the fixture does not say ${was}`);
  return text;
}

const SCHEME = ['components', 'securitySchemes', 'clientCertificate'];

describe('what a plain value can be written as', () => {
  it('is one of a set where the format takes no other: an operation’s direction, a security scheme’s type', () => {
    expect(kindAt(NOTE_TOPICS, 'operations', 'onNoteEvent', 'action')).toEqual({
      kind: 'oneOf',
      values: ['send', 'receive'],
    });
    expect(kindAt(NOTE_TOPICS, ...SCHEME, 'type')).toEqual({
      kind: 'oneOf',
      values: [
        'userPassword',
        'apiKey',
        'X509',
        'symmetricEncryption',
        'asymmetricEncryption',
        'httpApiKey',
        'http',
        'oauth2',
        'openIdConnect',
        'plain',
        'scramSha256',
        'scramSha512',
        'gssapi',
      ],
    });
  });

  it('is a set by the type of the scheme for where its key is carried, and a text where the type asks for none', () => {
    const carried = (type: string) => swapped('      type: X509\n', `      type: ${type}\n      in: user\n`);
    expect(kindAt(carried('apiKey'), ...SCHEME, 'in')).toEqual({ kind: 'oneOf', values: ['user', 'password'] });
    expect(kindAt(carried('httpApiKey'), ...SCHEME, 'in')).toEqual({
      kind: 'oneOf',
      values: ['query', 'header', 'cookie'],
    });
    expect(kindAt(carried('X509'), ...SCHEME, 'in')).toEqual(TEXT);
    expect(kindAt(carried('made-up'), ...SCHEME, 'in')).toEqual(TEXT);
  });

  it('is one of the text’s own parts where the place is the reference that names one: the channel an operation is on', () => {
    expect(kindAt(NOTE_TOPICS, 'operations', 'sendCreateNote', 'channel', '$ref')).toEqual({
      kind: 'part',
      parts: [
        { written: '#/channels/noteEvents', name: 'noteEvents', said: false, detail: 'notes/{noteId}/events' },
        { written: '#/channels/noteCommands', name: 'noteCommands', said: true, detail: 'notes/commands' },
        { written: '#/channels/noteReplies', name: 'noteReplies', said: false, detail: 'notes/replies' },
      ],
    });
    // A text that holds no channel has none to name: still no text to type for a reference.
    const lone =
      "asyncapi: 3.0.0\ninfo:\n  title: Lone\n  version: 1.0.0\noperations:\n  send:\n    action: send\n    channel:\n      $ref: '#/channels/notes'\n";
    expect(kindAt(lone, 'operations', 'send', 'channel', '$ref')).toEqual({ kind: 'part', parts: [] });
    // A reference that names no part by its place is a text like any other.
    expect(kindAt(NOTE_TOPICS, 'servers', 'development', '$ref')).toEqual(TEXT);
    // One written in flow style is no value a page writes alone, so the door is asked of nothing there.
    const flow = swapped(
      "    channel:\n      $ref: '#/channels/noteCommands'\n",
      "    channel: { $ref: '#/channels/noteCommands' }\n",
    );
    expect(kindAt(flow, 'operations', 'sendCreateNote', 'channel', '$ref')).toEqual(TEXT);
  });

  it('is a text with its known members for a set the format leaves open: a protocol, a content type', () => {
    const protocol = kindAt(NOTE_TOPICS, 'servers', 'production', 'protocol');
    if (protocol.kind !== 'text') throw new Error('a protocol is a text');
    expect(protocol.known).toHaveLength(26);
    expect(protocol.known).toEqual(expect.arrayContaining(['mqtt', 'mqtts', 'ws', 'wss', 'kafka']));
    const types = ['application/cloudevents+json', 'application/json'];
    expect(kindAt(NOTE_TOPICS, 'components', 'messages', 'NoteEvent', 'contentType')).toEqual({
      kind: 'text',
      known: types,
    });
    expect(kindAt(NOTE_TOPICS, 'defaultContentType')).toEqual({ kind: 'text', known: types });
    // Any text is one of an open set: none is refused.
    expect(specValueRefuses(protocol, 'x-house 2 # mine')).toBe(false);
  });

  it('takes the text’s word over an open set’s too: a protocol written as a number is a number', () => {
    expect(kindAt(swapped('    protocol: mqtts\n', '    protocol: 5\n'), 'servers', 'production', 'protocol')).toEqual(
      NUMBER,
    );
  });

  it('is a text with no members for a keyword of no set', () => {
    expect(kindAt(NOTE_TOPICS, 'servers', 'production', 'protocolVersion')).toEqual(TEXT);
    expect(kindAt(NOTE_TOPICS, 'servers', 'production', 'host')).toEqual(TEXT);
    expect(kindAt(NOTE_TOPICS, 'operations', 'onNoteEvent', 'summary')).toEqual(TEXT);
    expect(kindAt(NOTE_TOPICS, 'info', 'title')).toEqual(TEXT);
  });

  it('is a set under its keyword in a part of its kind alone', () => {
    // `type` is a security scheme's set; a server's own `action` and a tag's `type` are of none.
    const text = swapped('    protocol: mqtts\n', '    protocol: mqtts\n    action: send\n    type: apiKey\n');
    expect(kindAt(text, 'servers', 'production', 'action')).toEqual(TEXT);
    expect(kindAt(text, 'servers', 'production', 'type')).toEqual(TEXT);
    // Deeper than a part's own fields, a keyword is no field of the part.
    expect(kindAt(NOTE_TOPICS, 'components', 'schemas', 'Note', 'properties', 'id', 'type')).toEqual(TEXT);
  });

  it('follows what the text writes: true or false is one of those two, a number takes a number', () => {
    const text = swapped(
      '    protocol: mqtts\n',
      '    protocol: mqtts\n    x-on: False\n    x-count: 3\n    x-quoted: "3"\n',
    );
    expect(kindAt(text, 'servers', 'production', 'x-on')).toEqual({ kind: 'oneOf', values: ['true', 'false'] });
    expect(kindAt(text, 'servers', 'production', 'x-count')).toEqual(NUMBER);
    expect(kindAt(text, 'servers', 'production', 'x-quoted')).toEqual(TEXT);
    expect(kindAt(text, 'servers', 'production', 'bindings', 'mqtt', 'keepAlive')).toEqual(NUMBER);
    expect(kindAt(swapped('version: 2.0.0', 'version: 2.0'), 'info', 'version')).toEqual(NUMBER);
  });

  it('takes the text’s word over the format’s where a set’s place is written as another kind', () => {
    // A press must write something: one of a set of strings could not be written over a number.
    expect(kindAt(swapped('      type: X509', '      type: 509'), ...SCHEME, 'type')).toEqual(NUMBER);
    expect(kindAt(swapped('      type: X509', '      type: true'), ...SCHEME, 'type')).toEqual({
      kind: 'oneOf',
      values: ['true', 'false'],
    });
  });

  it('is a text where the text writes no plain value, and in a text no reader reads', () => {
    expect(kindAt(NOTE_TOPICS, 'operations', 'onNoteEvent', 'channel')).toEqual(TEXT);
    expect(kindAt(NOTE_TOPICS, 'operations', 'nowhere', 'action')).toEqual(TEXT);
    const groups = buildSpecOutlineGroups(NOTE_TOPICS, 'asyncapi') ?? [];
    const outlineOnly = { format: 'asyncapi' as const, groups, document: null };
    expect(specValueKind(outlineOnly, ['operations', 'onNoteEvent', 'action'])).toEqual(TEXT);
    const old = 'asyncapi: 2.6.0\ninfo:\n  title: Old\n  version: 1.0.0\nchannels: {}\n';
    expect(kindAt(old, 'info', 'title')).toEqual(TEXT);
  });
});

describe('a text typed for a value of a kind', () => {
  it('is refused for a number where the syntax reads it as anything else', () => {
    for (const typed of ['4', '-4', '0.5', '1e3']) expect(specValueRefuses(NUMBER, typed), typed).toBe(false);
    for (const typed of ['four', '4 5', '1.0.0', '4 # four', 'true', "'4'"]) {
      expect(specValueRefuses(NUMBER, typed), typed).toBe(true);
    }
  });

  it('is refused for no other kind: a text takes any, and a set is picked from', () => {
    expect(specValueRefuses(TEXT, '4 # four')).toBe(false);
    expect(specValueRefuses({ kind: 'oneOf', values: ['send', 'receive'] }, 'publish')).toBe(false);
  });
});
