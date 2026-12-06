/**
 * The plain values of an AsyncAPI text's cards — which of what a card
 * draws says where the text writes it, and what writing one anew does
 * to the text.
 *
 * Pins the contract: a field a card draws under its own keyword says
 * where it is written when the part writes it itself as a string on one
 * line; a value read through a reference, a number, true or false, a
 * block text and anything of a part in flow style say no place. Every
 * value that says one has a plan: the stretch alone is written, the
 * card then draws the text typed at the same place, and the reader
 * finds what it found before. A title or a summary typed with what YAML
 * would read as something else draws from the built-in rules what the
 * text drew before, run through the real engine.
 */

import { readSpecProblems } from '@openheaders/core/spec-problems';
import { lintSpecText } from '@openheaders/spec-rules/engine/lint';
import { ASYNCAPI_COMPONENT_KINDS } from '@openheaders/ui/workbench/components/specs/asyncapi-part-keys';
import { buildSpecCardOf, readSpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import { planSpecValue } from '@openheaders/ui/workbench/components/specs/spec-part-edits';
import {
  ASYNCAPI_30_MQTT_SCAFFOLD,
  ASYNCAPI_30_WEBSOCKET_SCAFFOLD,
} from '@openheaders/ui/workbench/components/specs/spec-scaffold';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { describe, expect, it } from 'vitest';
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

/** Every run of every field the card of a row draws, with the place it says, if any. */
function drawn(text: string, key: string): Drawn[] {
  const card = buildSpecCardOf(sourceOf(text), key);
  if (card === null) throw new Error(`the text has no row ${key}`);
  return card.sections.flatMap((section) =>
    section.kind !== 'fields'
      ? []
      : section.fields.flatMap((field) =>
          field.type.map((run) => ({
            key,
            keyword: field.name,
            text: run.text,
            ...(run.at !== undefined ? { at: run.at } : {}),
          })),
        ),
  );
}

type Value = Drawn & { at: readonly string[] };

/** The values the rows of a text draw as a press. */
const values = (text: string): Value[] =>
  rowKeys(text)
    .flatMap((key) => drawn(text, key))
    .filter((run): run is Value => run.at !== undefined);

function write(text: string, value: Value, typed: string): string {
  const plan = planSpecValue(text, 'asyncapi', 'yaml', { path: value.at, text: typed });
  if (plan === null) throw new Error(`no plan for ${value.key} ${value.keyword}`);
  const next = text.slice(0, plan.offset) + plan.text + text.slice(plan.end);
  // The stretch alone: what stands before it and after it is the text's own.
  expect(next.slice(0, plan.offset)).toBe(text.slice(0, plan.offset));
  expect(next.slice(plan.offset + plan.text.length)).toBe(text.slice(plan.end));
  return next;
}

const BARE = 'asyncapi: 3.0.0\ninfo:\n  title: Bare\n  version: 1.0.0\n';

/** Texts YAML would read as a number, true, a mapping, a comment or a list's item were they written plain. */
const TYPED = ['5.1', 'true', 'Yes: no # really', "it's - so"];

describe('where a card says a plain value is written', () => {
  it('says it for a field under its own keyword that the part writes as a string on one line', () => {
    expect(values(NOTE_TOPICS).map(({ key, keyword, text, at }) => [key, keyword, text, at.join('/')])).toEqual([
      ['server:production', 'protocolVersion', '5.0', 'servers/production/protocolVersion'],
      ['asyncOperation:onNoteEvent', 'summary', 'A note changed', 'operations/onNoteEvent/summary'],
      ['message:NoteEvent', 'title', 'Note event', 'components/messages/NoteEvent/title'],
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
    expect(drawn(text, 'server:near')).toEqual([{ key: 'server:near', keyword: 'title', text: 'Local broker' }]);
    expect(drawn(text, 'component:servers:local')).toEqual([
      {
        key: 'component:servers:local',
        keyword: 'title',
        text: 'Local broker',
        at: ['components', 'servers', 'local', 'title'],
      },
    ]);
  });

  it('says none for a number, true or false, a block text and a value over lines', () => {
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
      ['title', 'One line', true],
      ['summary', 'Folded text', false],
      ['x-long', 'over lines', false],
      ['x-count', '3', false],
      ['x-on', 'true', false],
      ['x-quoted', '3', true],
    ]);
  });

  it('says none in a part written in flow style, nor in a text written in JSON', () => {
    const flow = `${BARE}servers:\n  only: {host: a.openheaders.io, protocol: ws, title: Flow}\n`;
    expect(drawn(flow, 'server:only')).toEqual([{ key: 'server:only', keyword: 'title', text: 'Flow' }]);
    const json = JSON.stringify({
      asyncapi: '3.0.0',
      info: { title: 'Bare', version: '1.0.0' },
      servers: { only: { host: 'a.openheaders.io', protocol: 'ws', title: 'Json' } },
    });
    expect(drawn(json, 'server:only')).toEqual([{ key: 'server:only', keyword: 'title', text: 'Json' }]);
  });
});

describe('a plain value of a card written anew', () => {
  it.each(TEXTS)('writes every value %s draws as a press, and the card then draws the text typed', (_name, text) => {
    const all = values(text);
    expect(all.length).toBeGreaterThan(2);
    const problems = readSpecProblems(text, 'asyncapi');
    for (const value of all) {
      const typed = `${value.text} 2`;
      const next = write(text, value, typed);
      const said = `${value.key} ${value.keyword}`;
      // The same card, the same fields, the one value saying the text typed at the place it said.
      expect(drawn(next, value.key), said).toEqual(
        drawn(text, value.key).map((run) => (run.keyword === value.keyword ? { ...run, text: typed } : run)),
      );
      expect(values(next).length, said).toBe(all.length);
      expect(readSpecProblems(next, 'asyncapi'), said).toEqual(problems);
    }
  });

  it('keeps a text that reads as something else a string, in every value', () => {
    for (const [, text] of TEXTS) {
      for (const value of values(text)) {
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

describe('a title or a summary written anew, and the built-in rules', () => {
  const findings = async (text: string): Promise<string[]> =>
    (await lintSpecText(text, 'asyncapi', null)).findings.map(
      (finding) => `${finding.grade} ${finding.rule}: ${finding.message}`,
    );
  const FREE: ReadonlySet<string> = new Set(['title', 'summary', 'protocolVersion']);

  it.each(TEXTS)('draws from them what %s drew before, whatever the text typed reads as', async (_name, text) => {
    const before = await findings(text);
    const free = values(text).filter((value) => FREE.has(value.keyword));
    expect(free.length).toBeGreaterThan(0);
    for (const value of free) {
      for (const typed of TYPED) {
        if (typed === value.text) continue;
        expect(await findings(write(text, value, typed)), `${value.key} ${value.keyword} ${typed}`).toEqual(before);
      }
    }
  });
});
