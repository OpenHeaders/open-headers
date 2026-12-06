/**
 * An AsyncAPI 3 text read as a page — the head with no list of its own,
 * the sections the text holds with their counts, a row's folded facts
 * by the kind of its part, and no page for a text no reader reads.
 */

import type { SpecFormat } from '@openheaders/core/types';
import { readSpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import { buildSpecPage, type SpecPage, type SpecPageRow } from '@openheaders/ui/workbench/components/specs/spec-page';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { describe, expect, it } from 'vitest';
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

  it('keeps the head’s own facts and tags, and leaves the servers and operations to the sections', () => {
    const headings = page().head.sections.map((section) =>
      section.heading === null ? null : section.heading.kind === 'group' ? section.heading.outlineKey : section.heading,
    );
    expect(headings).toEqual([null, 'tags']);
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
    ]);
  });

  it('lists a top section’s parts as rows and Components as a group for each kind the text holds', () => {
    const [servers, , , components] = page().sections;
    expect(servers.rows.map((row) => row.outlineKey)).toEqual(['server:production', 'server:development']);
    expect(servers.groups).toEqual([]);
    expect(components.rows).toEqual([]);
    expect(components.groups.map((group) => [group.outlineKey, group.rows.map((row) => row.name)])).toEqual([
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

  it('leaves out a section the text holds no part of', () => {
    const read = pageOf(
      'asyncapi: 3.0.0\ninfo:\n  title: Bare\n  version: 1.0.0\nchannels:\n  only:\n    address: only\n',
    );
    expect(read?.sections.map((section) => section.outlineKey)).toEqual(['channels']);
  });
});

describe('what an Add writes at a head of an AsyncAPI page', () => {
  it('is the section’s own part at a top section’s head, and nothing at the head of Components', () => {
    expect(page().sections.map(({ outlineKey, insert }) => [outlineKey, insert])).toEqual([
      ['servers', { kind: 'asyncServer' }],
      ['channels', { kind: 'asyncChannel' }],
      ['operations', { kind: 'asyncOperation' }],
      ['components', undefined],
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
    ]);
  });
});

describe('what an AsyncAPI text lacks', () => {
  it('is every kind of reusable part it holds none of, in the kinds’ own order, each with the Add that writes its first', () => {
    expect(page().lacks.map(({ outlineKey, insert }) => [outlineKey, insert])).toEqual([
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

  it('leads with a top section it holds none of, and holds every kind exactly once between its sections and its lacks', () => {
    const read = pageOf(
      'asyncapi: 3.0.0\ninfo:\n  title: Bare\n  version: 1.0.0\nchannels:\n  only:\n    address: only\n',
    );
    expect(read?.lacks.slice(0, 4)).toEqual([
      { outlineKey: 'servers', text: 'servers', insert: { kind: 'asyncServer' } },
      { outlineKey: 'operations', text: 'operations', insert: { kind: 'asyncOperation' } },
      { outlineKey: 'components:schemas', text: 'schemas', insert: { kind: 'asyncSchema' } },
      { outlineKey: 'components:messages', text: 'messages', insert: { kind: 'asyncMessage' } },
    ]);
    expect(read?.lacks).toHaveLength(21);
    const { sections, lacks } = page();
    const listed = [
      ...sections.flatMap((section) => (section.groups.length > 0 ? section.groups : [section])),
      ...lacks,
    ].map((kind) => kind.outlineKey);
    expect(listed).toHaveLength(22);
    expect(new Set(listed).size).toBe(22);
  });
});

describe('a row of an AsyncAPI page', () => {
  it('says a server’s host with its pathname and its protocol', () => {
    expect(rowOf('server:production')).toEqual({
      outlineKey: 'server:production',
      name: 'production',
      place: '{region}.mqtt.openheaders.io:8883/v2',
      chip: 'MQTTS',
      relations: [],
    });
  });

  it('reads a part written as a reference through it, and names the part it stands for', () => {
    expect(rowOf('server:development')).toEqual({
      outlineKey: 'server:development',
      name: 'development',
      place: 'localhost:1883',
      chip: 'MQTT',
      ref: { text: 'local', outlineKey: 'component:servers:local' },
      relations: [],
    });
  });

  it('says a channel’s address and the operations on it, each under its direction', () => {
    expect(rowOf('channel:noteEvents')).toEqual({
      outlineKey: 'channel:noteEvents',
      name: 'noteEvents',
      place: 'notes/{noteId}/events',
      relations: [{ label: 'onNoteEvent', outlineKey: 'asyncOperation:onNoteEvent', action: 'receive' }],
    });
    // A reply's channel is no operation on it.
    expect(rowOf('channel:noteReplies').relations).toEqual([]);
  });

  it('says an operation’s direction, its channel’s address, its summary and the messages it lists', () => {
    expect(rowOf('asyncOperation:onNoteEvent')).toEqual({
      outlineKey: 'asyncOperation:onNoteEvent',
      name: 'onNoteEvent',
      action: 'receive',
      place: 'notes/{noteId}/events',
      summary: 'A note changed',
      relations: [],
    });
    expect(rowOf('asyncOperation:sendCreateNote').relations).toEqual([
      { label: 'createNote', outlineKey: 'channel:noteCommands:message:createNote' },
    ]);
  });

  it('marks any other part with the type it says, and with nothing where it says none', () => {
    expect(rowOf('component:securitySchemes:userPassword').chip).toBe('userPassword');
    expect(rowOf('schema:Note').chip).toBe('object');
    expect(rowOf('message:NoteEvent')).toEqual({ outlineKey: 'message:NoteEvent', name: 'NoteEvent', relations: [] });
  });
});

describe('a text with no page', () => {
  it('is a 2.x AsyncAPI text', () => {
    expect(pageOf('asyncapi: 2.6.0\ninfo:\n  title: Old\n  version: 1.0.0\nchannels: {}\n')).toBeNull();
  });

  it('is a text of another format', () => {
    expect(pageOf('openapi: 3.1.0\ninfo:\n  title: Notes\n  version: 1.0.0\npaths: {}\n', 'openapi-3.1')).toBeNull();
  });
});
