/**
 * The lists of names of an AsyncAPI text's cards — which of what an
 * open row's card lists says where the text writes it, and what a tick
 * does to the text.
 *
 * Pins the contract: every list a card says a place for — on a section
 * of names or on a field of them — is one the format knows a list of
 * names for (`asyncapi-relations`), and the door answers it wherever a
 * name stands there to tick (`spec-value-lists`). Every part of a list
 * the door answers has a plan: listed, the list then names it and every
 * other mark stands; taken back out, the text is the one before. The
 * card says the list's place after either, so the ticks stay drawn. Run
 * through the real engine, the built-in rules draw from every text so
 * written what the text drew before.
 *
 * A message an operation still lists of the channel it was on is said
 * by the door as none of its parts, ruled out; the rules and the reader
 * say nothing of it, before its tick takes it out or after. Nor do they
 * of a reply that lists no message, or one of a channel it is not on.
 */

import { readSpecProblems } from '@openheaders/core/spec-problems';
import { lintSpecText } from '@openheaders/spec-rules/engine/lint';
import { ASYNCAPI_COMPONENT_KINDS } from '@openheaders/ui/workbench/components/specs/asyncapi-part-keys';
import { asyncApiListedAt } from '@openheaders/ui/workbench/components/specs/asyncapi-relations';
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

/** The fixture with a reusable trait of a message, a reusable operation that says a reply, and a reusable reply. */
const REUSABLE = NOTE_TOPICS.replace(
  '  operationTraits:\n',
  [
    '  messageTraits:',
    '    traced:',
    '      contentType: application/json',
    '  operations:',
    '    shared:',
    '      action: send',
    '      channel:',
    "        $ref: '#/channels/noteCommands'",
    '      reply:',
    '        channel:',
    "          $ref: '#/channels/noteReplies'",
    '  replies:',
    '    back:',
    '      channel:',
    "        $ref: '#/channels/noteCommands'",
    '  operationTraits:',
    '',
  ].join('\n'),
);

const TEXTS: ReadonlyArray<[string, string]> = [
  ['the MQTT starter', ASYNCAPI_30_MQTT_SCAFFOLD],
  ['the WebSocket starter', ASYNCAPI_30_WEBSOCKET_SCAFFOLD],
  ['the fixture', NOTE_TOPICS],
  ['the fixture with reusable parts that list', REUSABLE],
];

function sourceOf(text: string) {
  const groups = buildSpecOutlineGroups(text, 'asyncapi');
  if (groups === null) throw new Error('the text has no outline');
  return readSpecCardSource(text, 'asyncapi', groups);
}

function readingOf(text: string) {
  const { document } = sourceOf(text);
  if (document?.format !== 'asyncapi') throw new Error('the text has no reader');
  return document.reading;
}

/** The outline keys of every part the page has a row for. */
function rowKeys(text: string): string[] {
  const reading = readingOf(text);
  return [
    ...reading.servers,
    ...reading.channels,
    ...reading.operations,
    ...ASYNCAPI_COMPONENT_KINDS.flatMap((kind) => reading.componentsOf(kind)),
  ].map((part) => part.outlineKey);
}

/** Where each list a row's card says a place for is written: on a section of names, or on a field of them. */
function places(text: string, key: string): string[][] {
  const card = buildSpecRowCard(sourceOf(text), key);
  return (card?.sections ?? []).flatMap((section) => {
    if (section.kind === 'links') return section.listAt !== undefined ? [[...section.listAt]] : [];
    if (section.kind !== 'fields') return [];
    return section.fields.flatMap((field) => (field.listAt !== undefined ? [[...field.listAt]] : []));
  });
}

const everyPlace = (text: string): string[][] => rowKeys(text).flatMap((key) => places(text, key));

/** The places of a row's card where a name stands to tick: the ones the door answers. */
const tickable = (text: string, key: string): string[][] =>
  places(text, key).filter((at) => specValueList(sourceOf(text), at) !== null);

const everyTickable = (text: string): string[][] => rowKeys(text).flatMap((key) => tickable(text, key));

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
  it.each(TEXTS)(
    'is, in %s, a place the format knows a list of names for, which the door answers where a name stands to tick',
    (_name, text) => {
      const reading = readingOf(text);
      const all = everyPlace(text);
      expect(everyTickable(text).length).toBeGreaterThan(3);
      for (const at of all) {
        const known = asyncApiListedAt(reading, at);
        if (known === null) throw new Error(`the format knows no list of names at ${at.join('/')}`);
        const names = known.parts.length + known.strays.length;
        expect(specValueList(sourceOf(text), at) !== null, at.join('/')).toBe(names > 0);
      }
    },
  );

  it('is under a channel’s `servers`, an operation’s `traits` and `messages`, its reply’s `messages` and a message’s `traits`', () => {
    const drawn = [
      ['channels', 'noteEvents', 'servers'],
      ['channels', 'noteCommands', 'servers'],
      ['channels', 'noteReplies', 'servers'],
      ['operations', 'onNoteEvent', 'traits'],
      ['operations', 'onNoteEvent', 'messages'],
      ['operations', 'sendCreateNote', 'traits'],
      ['operations', 'sendCreateNote', 'messages'],
      ['operations', 'sendCreateNote', 'reply', 'messages'],
    ];
    expect(everyTickable(NOTE_TOPICS)).toEqual(drawn);
    // The fixture holds no trait of a message: its message's card says the place, and no name stands there.
    expect(everyPlace(NOTE_TOPICS)).toEqual([...drawn, ['components', 'messages', 'NoteEvent', 'traits']]);
  });

  it('is, among the reusable parts, under an operation’s lists and its reply’s, a reply’s `messages` and a message’s `traits`', () => {
    const reusable = everyTickable(REUSABLE)
      .filter((at) => at[0] === 'components')
      .map((at) => at.join('/'));
    expect(reusable.sort()).toEqual([
      'components/messages/NoteEvent/traits',
      'components/operations/shared/messages',
      'components/operations/shared/reply/messages',
      'components/operations/shared/traits',
      'components/replies/back/messages',
    ]);
  });
});

describe('a tick of a list of names', () => {
  it.each(TEXTS)(
    'has a plan for every part of every list of %s: the mark alone follows, and the place stands',
    (_name, text) => {
      let ticks = 0;
      for (const key of rowKeys(text)) {
        for (const at of tickable(text, key)) {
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
      for (const at of everyTickable(text)) {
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

describe('a reply’s messages and a part’s traits, ticked', () => {
  const REPLY = ['operations', 'sendCreateNote', 'reply', 'messages'];
  const CREATED = '#/channels/noteReplies/messages/noteCreated';
  const DELIVERED = '#/components/operationTraits/delivered';
  const LISTED = `      messages:\n        - $ref: '${CREATED}'\n`;

  it('writes a reply’s list as the reply’s last lines, and takes it back out with its last name', () => {
    const none = NOTE_TOPICS.replace(LISTED, '');
    expect(none).not.toBe(NOTE_TOPICS);
    expect(marks(listAt(none, REPLY))).toEqual([false]);
    expect(ticked(none, REPLY, CREATED, true)).toBe(NOTE_TOPICS);
    expect(ticked(NOTE_TOPICS, REPLY, CREATED, false)).toBe(none);
  });

  it('writes a reply that said its messages alone as an empty one, which the rules read as they read it before', async () => {
    const alone = NOTE_TOPICS.replace(
      "      address:\n        location: $message.header#/replyTo\n      channel:\n        $ref: '#/channels/noteReplies'\n",
      '',
    );
    expect(alone).not.toBe(NOTE_TOPICS);
    // It says no channel, so the one name it lists is none it can: its tick takes it out.
    expect(listAt(alone, REPLY)).toEqual({ parts: [], strays: [{ written: CREATED, ruledOut: true }] });
    const empty = ticked(alone, REPLY, CREATED, false);
    expect(empty).toBe(alone.replace(`    reply:\n${LISTED}`, '    reply: {}\n'));
    expect(await findings(empty)).toEqual(await findings(alone));
    expect(readSpecProblems(empty, 'asyncapi')).toEqual(readSpecProblems(alone, 'asyncapi'));
    expect(specValueList(sourceOf(empty), REPLY)).toBeNull();
  }, 30_000);

  it('draws nothing from the rules or the reader for a reply that lists none, or one of a channel it is not on', async () => {
    const before = await findings(NOTE_TOPICS);
    const problems = readSpecProblems(NOTE_TOPICS, 'asyncapi');
    const elsewhere = NOTE_TOPICS.replace(
      `        - $ref: '${CREATED}'\n`,
      "        - $ref: '#/channels/noteCommands/messages/createNote'\n",
    );
    expect(listAt(elsewhere, REPLY).strays).toEqual([
      { written: '#/channels/noteCommands/messages/createNote', ruledOut: true },
    ]);
    for (const text of [NOTE_TOPICS.replace(LISTED, ''), elsewhere]) {
      expect(await findings(text)).toEqual(before);
      expect(readSpecProblems(text, 'asyncapi')).toEqual(problems);
    }
  }, 30_000);

  it('writes an operation’s first trait as its last lines, and takes the list’s key with its last', () => {
    const SEND = ['operations', 'sendCreateNote', 'traits'];
    const first = ticked(NOTE_TOPICS, SEND, DELIVERED, true);
    expect(first).toBe(
      NOTE_TOPICS.replace(
        `${LISTED}components:\n`,
        `${LISTED}    traits:\n      - $ref: '${DELIVERED}'\ncomponents:\n`,
      ),
    );
    expect(first).not.toBe(NOTE_TOPICS);
    const RECEIVE = ['operations', 'onNoteEvent', 'traits'];
    expect(ticked(NOTE_TOPICS, RECEIVE, DELIVERED, false)).toBe(
      NOTE_TOPICS.replace(`    traits:\n      - $ref: '${DELIVERED}'\n`, ''),
    );
  });

  it('takes out the item that is the reference, and leaves a trait written in place before it', () => {
    const RECEIVE = ['operations', 'onNoteEvent', 'traits'];
    const inPlace = NOTE_TOPICS.replace(
      `      - $ref: '${DELIVERED}'\n`,
      `      - description: Kept for a day\n      - $ref: '${DELIVERED}'\n`,
    );
    expect(inPlace).not.toBe(NOTE_TOPICS);
    expect(ticked(inPlace, RECEIVE, DELIVERED, false)).toBe(inPlace.replace(`      - $ref: '${DELIVERED}'\n`, ''));
  });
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
