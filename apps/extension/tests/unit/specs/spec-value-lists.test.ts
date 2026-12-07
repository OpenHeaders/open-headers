/**
 * What a list of names of a spec's text holds and can hold, asked by
 * where the list is written.
 *
 * Pins the contract: the text says whether it writes there a list a
 * page can change by itself — one in block style, or none yet under a
 * part in block style — and the format then says which parts the list
 * can name. No list where the text writes it in flow style, in a text
 * written in JSON, at a place the format knows no list of names for,
 * and in a text no reader reads.
 */

import { readSpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import { convertSpecText } from '@openheaders/ui/workbench/components/specs/spec-syntax-convert';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { specValueList } from '@openheaders/ui/workbench/components/specs/spec-value-lists';
import { describe, expect, it } from 'vitest';
import { NOTE_TOPICS } from '../../__fixtures__/asyncapi-note-topics';

function listAt(text: string, ...at: string[]) {
  const groups = buildSpecOutlineGroups(text, 'asyncapi');
  if (groups === null) throw new Error('the text has no outline');
  return specValueList(readSpecCardSource(text, 'asyncapi', groups), at);
}

function swapped(was: string, next: string): string {
  const text = NOTE_TOPICS.replace(was, next);
  if (text === NOTE_TOPICS) throw new Error(`the fixture does not say ${was}`);
  return text;
}

const SEND = ['operations', 'sendCreateNote', 'messages'];

describe('what a list of names holds and can hold', () => {
  it('is the parts its format says it can name, where the text writes it in block style', () => {
    expect(listAt(NOTE_TOPICS, ...SEND)?.parts.map((part) => [part.name, part.said])).toEqual([
      ['createNote', true],
      ['ping', false],
    ]);
    expect(
      listAt(NOTE_TOPICS, 'channels', 'noteEvents', 'servers')?.parts.map((part) => [part.name, part.said]),
    ).toEqual([
      ['production', true],
      ['development', false],
    ]);
  });

  it('is them, none named, where the part writes no such list yet', () => {
    expect(listAt(NOTE_TOPICS, 'operations', 'onNoteEvent', 'messages')).toEqual({
      parts: [
        {
          written: '#/channels/noteEvents/messages/noteEvent',
          name: 'noteEvent',
          outlineKey: 'channel:noteEvents:message:noteEvent',
          said: false,
        },
      ],
      strays: [],
    });
    expect(listAt(NOTE_TOPICS, 'channels', 'noteCommands', 'servers')?.parts.map((part) => part.said)).toEqual([
      false,
      false,
    ]);
  });

  it('is none where the text writes the list in flow style: a page would have to write it anew', () => {
    const flow = swapped(
      "    messages:\n      - $ref: '#/channels/noteCommands/messages/createNote'\n",
      "    messages: [{ $ref: '#/channels/noteCommands/messages/createNote' }]\n",
    );
    expect(listAt(flow, ...SEND)).toBeNull();
    expect(
      listAt(
        swapped("    servers:\n      - $ref: '#/servers/production'\n", '    servers: []\n'),
        'channels',
        'noteEvents',
        'servers',
      ),
    ).toBeNull();
  });

  it('is none in a text written in JSON', () => {
    const json = convertSpecText(NOTE_TOPICS, 'json', { tabSize: 2, insertSpaces: true });
    if (!json.ok) throw new Error('the fixture is not written as JSON');
    expect(json.text).toContain('"messages": [');
    expect(listAt(json.text, ...SEND)).toBeNull();
  });

  it('is none at a place the format knows no list of names for, though the text writes a list there', () => {
    expect(listAt(NOTE_TOPICS, 'servers', 'production', 'security')).toBeNull();
    expect(listAt(NOTE_TOPICS, 'info', 'tags')).toBeNull();
  });

  it('is none in a text no reader reads', () => {
    const groups = buildSpecOutlineGroups(NOTE_TOPICS, 'asyncapi') ?? [];
    expect(specValueList({ format: 'asyncapi', groups, document: null }, SEND)).toBeNull();
    const old = 'asyncapi: 2.6.0\ninfo:\n  title: Old\n  version: 1.0.0\nchannels: {}\n';
    expect(listAt(old, 'channels', 'notes', 'servers')).toBeNull();
  });
});
