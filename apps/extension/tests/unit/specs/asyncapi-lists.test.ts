/**
 * The lists of names of an AsyncAPI text's cards — which of what an
 * open row's card lists says where the text writes it, and what a tick
 * does to the text.
 *
 * Pins the contract: every list a card says a place for is one the
 * door answers with a part to tick (`spec-value-lists`), and every part
 * of it has a plan: listed, the list then names it and every other
 * mark stands; taken back out, the text is the one before. The card
 * says the list's place after either, so the ticks stay drawn. Run
 * through the real engine, the built-in rules draw from every text so
 * written what the text drew before.
 *
 * A message an operation still lists of the channel it was on is said
 * by the door as none of its parts, ruled out; the rules and the reader
 * say nothing of it, before its tick takes it out or after.
 */

import { readSpecProblems } from '@openheaders/core/spec-problems';
import { lintSpecText } from '@openheaders/spec-rules/engine/lint';
import { ASYNCAPI_COMPONENT_KINDS } from '@openheaders/ui/workbench/components/specs/asyncapi-part-keys';
import { readSpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import { buildSpecRowCard } from '@openheaders/ui/workbench/components/specs/spec-page';
import { planSpecListed } from '@openheaders/ui/workbench/components/specs/spec-part-edits';
import {
  ASYNCAPI_30_MQTT_SCAFFOLD,
  ASYNCAPI_30_WEBSOCKET_SCAFFOLD,
} from '@openheaders/ui/workbench/components/specs/spec-scaffold';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { type SpecValueList, specValueList } from '@openheaders/ui/workbench/components/specs/spec-value-lists';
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

/** Where each list a row's card says a place for is written. */
function places(text: string, key: string): string[][] {
  const card = buildSpecRowCard(sourceOf(text), key);
  return (card?.sections ?? []).flatMap((section) =>
    section.kind === 'links' && section.listAt !== undefined ? [[...section.listAt]] : [],
  );
}

const everyPlace = (text: string): string[][] => rowKeys(text).flatMap((key) => places(text, key));

function listAt(text: string, at: readonly string[]): SpecValueList {
  const list = specValueList(sourceOf(text), at);
  if (list === null) throw new Error(`the door answers no list at ${at.join('/')}`);
  return list;
}

/** The text with a part listed at a place, or listed no longer. */
function ticked(text: string, at: readonly string[], written: string, listed: boolean): string {
  const asked = planSpecListed(text, 'asyncapi', 'yaml', { path: at, written, listed });
  if (asked === null) throw new Error(`no plan for ${written} at ${at.join('/')}`);
  const { plan } = asked;
  return text.slice(0, plan.offset) + plan.text + text.slice(asked.kind === 'add' ? plan.offset : asked.plan.end);
}

const marks = (list: SpecValueList): boolean[] => list.parts.map((part) => part.said);

const findings = async (text: string): Promise<string[]> =>
  (await lintSpecText(text, 'asyncapi', null)).findings.map(
    (finding) => `${finding.grade} ${finding.rule}: ${finding.message}`,
  );

describe('where a card says a list of names is written', () => {
  it.each(TEXTS)('is, in %s, a place the door answers with a part to tick', (_name, text) => {
    const all = everyPlace(text);
    expect(all.length).toBeGreaterThan(3);
    for (const at of all) expect(listAt(text, at).parts.length, at.join('/')).toBeGreaterThan(0);
  });

  it('is under an operation’s `messages` and a channel’s `servers`, of the part itself', () => {
    expect(everyPlace(NOTE_TOPICS)).toEqual([
      ['channels', 'noteEvents', 'servers'],
      ['channels', 'noteCommands', 'servers'],
      ['channels', 'noteReplies', 'servers'],
      ['operations', 'onNoteEvent', 'messages'],
      ['operations', 'sendCreateNote', 'messages'],
    ]);
  });
});

describe('a tick of a list of names', () => {
  it.each(TEXTS)(
    'has a plan for every part of every list of %s: the mark alone follows, and the place stands',
    (_name, text) => {
      let ticks = 0;
      for (const key of rowKeys(text)) {
        for (const at of places(text, key)) {
          const before = listAt(text, at);
          before.parts.forEach((part, index) => {
            const next = ticked(text, at, part.written, !part.said);
            const after = listAt(next, at);
            const said = `${at.join('/')} ${part.name}`;
            expect(marks(after), said).toEqual(marks(before).map((mark, other) => (other === index ? !mark : mark)));
            expect(after.strays, said).toEqual(before.strays);
            expect(places(next, key), said).toContainEqual(at);
            // A part listed is taken back out as it was written in.
            if (!part.said) expect(ticked(next, at, after.parts[index].written, false), said).toBe(text);
            ticks++;
          });
        }
      }
      expect(ticks).toBeGreaterThan(5);
    },
  );

  it.each(TEXTS)(
    'draws from the built-in rules what %s drew before, for every part listed and every part taken out',
    async (_name, text) => {
      const before = await findings(text);
      const problems = readSpecProblems(text, 'asyncapi');
      for (const at of everyPlace(text)) {
        for (const part of listAt(text, at).parts) {
          const next = ticked(text, at, part.written, !part.said);
          const said = `${at.join('/')} ${part.name}`;
          expect(await findings(next), said).toEqual(before);
          expect(readSpecProblems(next, 'asyncapi'), said).toEqual(problems);
        }
      }
    },
    60_000,
  );
});

describe('a list’s last name taken out, and its first written', () => {
  const EVENTS = ['channels', 'noteEvents', 'servers'];

  it('takes the list’s key with it: the card then says every one, and the place stands for the next tick', () => {
    const none = ticked(NOTE_TOPICS, EVENTS, '#/servers/production', false);
    expect(none).toBe(NOTE_TOPICS.replace("    servers:\n      - $ref: '#/servers/production'\n", ''));
    expect(marks(listAt(none, EVENTS))).toEqual([false, false]);
    const servers = buildSpecRowCard(sourceOf(none), 'channel:noteEvents')?.sections.find(
      (section) => section.kind === 'links' && section.listAt !== undefined,
    );
    expect(servers).toMatchObject({ links: [], note: 'everyServer', listAt: EVENTS });
  });

  it('writes a channel that said its servers alone as an empty one, which the rules read as they read it before', async () => {
    const alone = NOTE_TOPICS.replace(
      'operations:\n',
      "  quiet:\n    servers:\n      - $ref: '#/servers/production'\noperations:\n",
    );
    expect(alone).not.toBe(NOTE_TOPICS);
    const at = ['channels', 'quiet', 'servers'];
    const empty = ticked(alone, at, '#/servers/production', false);
    expect(empty).toBe(
      alone.replace("  quiet:\n    servers:\n      - $ref: '#/servers/production'\n", '  quiet: {}\n'),
    );
    expect(await findings(empty)).toEqual(await findings(alone));
    expect(readSpecProblems(empty, 'asyncapi')).toEqual(readSpecProblems(alone, 'asyncapi'));
    // Written so, the channel is in flow style: a page ticks nothing of it until its text is written out.
    expect(specValueList(sourceOf(empty), at)).toBeNull();
  }, 30_000);
});

describe('a message an operation still lists of the channel it was on', () => {
  const MESSAGES = ['operations', 'sendCreateNote', 'messages'];
  const CREATE = '#/channels/noteCommands/messages/createNote';
  const MOVED = NOTE_TOPICS.replace(
    "    channel:\n      $ref: '#/channels/noteCommands'\n",
    "    channel:\n      $ref: '#/channels/noteEvents'\n",
  );

  it('is said by the door as none of the list’s parts, ruled out, and by neither the rules nor the reader', async () => {
    expect(MOVED).not.toBe(NOTE_TOPICS);
    expect(listAt(MOVED, MESSAGES)).toEqual({
      parts: [
        {
          written: '#/channels/noteEvents/messages/noteEvent',
          name: 'noteEvent',
          outlineKey: 'channel:noteEvents:message:noteEvent',
          said: false,
        },
      ],
      strays: [{ written: CREATE, ruledOut: true }],
    });
    expect(await findings(MOVED)).toEqual(await findings(NOTE_TOPICS));
    expect(readSpecProblems(MOVED, 'asyncapi')).toEqual(readSpecProblems(NOTE_TOPICS, 'asyncapi'));
  }, 30_000);

  it('is taken out by its tick: the list’s key goes with it, and the operation takes every message of its channel', async () => {
    const mended = ticked(MOVED, MESSAGES, CREATE, false);
    expect(mended).toBe(MOVED.replace(`    messages:\n      - $ref: '${CREATE}'\n`, ''));
    expect(listAt(mended, MESSAGES)).toMatchObject({ strays: [] });
    const card = buildSpecRowCard(sourceOf(mended), 'asyncOperation:sendCreateNote');
    expect(card?.sections.some((section) => section.note === 'everyMessage')).toBe(true);
    expect(await findings(mended)).toEqual(await findings(MOVED));
  }, 30_000);
});
