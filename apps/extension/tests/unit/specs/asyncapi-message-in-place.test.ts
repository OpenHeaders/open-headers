/**
 * A message a channel or an operation of an AsyncAPI text writes in
 * place, as its holder's card says it: the content type it says a mark
 * beside its name, all a message says under that name, and what it can
 * say and does not yet, written as the message's own last lines — in a
 * text of either form, and for one of a list of messages.
 */

import {
  buildSpecCardOf,
  readSpecCardSource,
  type SpecCardField,
  type SpecCardSection,
  type SpecCardSource,
} from '@openheaders/ui/workbench/components/specs/spec-card';
import { planSpecField } from '@openheaders/ui/workbench/components/specs/spec-part-edits';
import { specFieldsAt } from '@openheaders/ui/workbench/components/specs/spec-part-fields';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { specValueKind } from '@openheaders/ui/workbench/components/specs/spec-value-kinds';
import { describe, expect, it } from 'vitest';
import { NOTE_TOPICS } from '../../__fixtures__/asyncapi-note-topics';
import { NOTE_TOPICS_26 } from '../../__fixtures__/asyncapi-note-topics-26';

const CREATE_NOTE = ['channels', 'noteCommands', 'messages', 'createNote'];
const PING = ['channels', 'noteCommands', 'messages', 'ping'];
const PRESENCE = ['channels', 'notes/presence', 'publish', 'message'];
const STATUS = ['channels', 'notes/presence', 'subscribe', 'message', 'oneOf', '1'];
const CLOUD_EVENTS = 'application/cloudevents+json';

function rewritten(text: string, from: string, to: string): string {
  const next = text.replace(from, to);
  if (next === text) throw new Error(`the text writes no ${from}`);
  return next;
}

/** The 3.x fixture with a content type said by the message its channel writes in place. */
const TYPED = rewritten(
  NOTE_TOPICS,
  '        summary: The fields a new note carries\n',
  `        summary: The fields a new note carries\n        contentType: ${CLOUD_EVENTS}\n`,
);

function sourceOf(text: string): SpecCardSource {
  const groups = buildSpecOutlineGroups(text, 'asyncapi');
  if (groups === null) throw new Error('the text does not parse');
  return readSpecCardSource(text, 'asyncapi', groups);
}

/** The section a card says a message under, by the name the message goes by. */
function messageOf(text: string, outlineKey: string, name: string): SpecCardSection {
  const sections = buildSpecCardOf(sourceOf(text), outlineKey)?.sections ?? [];
  const section = sections.find(({ heading }) => heading?.kind === 'text' && heading.text === name);
  if (section === undefined) throw new Error(`${outlineKey} says no message ${name}`);
  return section;
}

/** The fields a message written in place has among its own facts: what it says, and what it does not say yet. */
function ownFacts(section: SpecCardSection): SpecCardField[] {
  if (section.kind !== 'parts') throw new Error('the message is not said whole');
  return section.sections.flatMap((said) => (said.kind === 'fields' && said.keywords === true ? said.fields : []));
}

/** What a message written in place says of itself under the document's keywords, each a field. */
const factsOf = (section: SpecCardSection): SpecCardField[] =>
  ownFacts(section).filter((field) => field.lacks === undefined);

/** The keywords of what it can say on a line of its facts and does not yet, in the order they stand there. */
const unsaidOf = (section: SpecCardSection): string[] =>
  ownFacts(section).flatMap((field) => field.lacks?.keyword ?? []);

/** The headings of what a message written in place says by sections of its own. */
function saidBy(section: SpecCardSection): string[] {
  if (section.kind !== 'parts') throw new Error('the message is not said whole');
  return section.sections.flatMap(({ heading, lacks }) =>
    heading?.kind === 'label' && lacks === undefined ? [heading.label] : [],
  );
}

/** The keywords of the sections that are always there and hold nothing yet. */
function lackedBy(section: SpecCardSection): string[] {
  if (section.kind !== 'parts') throw new Error('the message is not said whole');
  return section.sections.flatMap(({ lacks }) => lacks?.keyword ?? []);
}

const keywords = (text: string, at: readonly string[]) =>
  specFieldsAt(sourceOf(text), at).map((field) => field.keyword);

function withField(text: string, path: readonly string[], keyword: string): string {
  const plan = planSpecField(text, 'asyncapi', 'yaml', { path, keyword });
  if (plan === null) throw new Error(`no plan for ${keyword}`);
  return text.slice(0, plan.offset) + plan.text + text.slice(plan.offset);
}

describe('a message a channel of a 3.x text writes in place', () => {
  it('says its content type as a mark beside its name, and first among its facts where it is written', () => {
    const said = messageOf(TYPED, 'channel:noteCommands', 'createNote');
    expect(said).toMatchObject({
      kind: 'parts',
      chips: [CLOUD_EVENTS],
      headingKey: 'channel:noteCommands:message:createNote',
      describes: { path: CREATE_NOTE, keyword: 'description' },
    });
    expect(said).not.toHaveProperty('moreAt');
    expect(factsOf(said)).toMatchObject([
      { name: 'contentType', type: [{ text: CLOUD_EVENTS, at: [...CREATE_NOTE, 'contentType'] }] },
      { name: 'summary', type: [{ text: 'The fields a new note carries', at: [...CREATE_NOTE, 'summary'] }] },
    ]);
    expect(saidBy(said)).toEqual(['payload', 'example']);
    // What it does not say yet stands in the place it would: among its facts, or under a heading that is always there.
    expect(unsaidOf(said)).toEqual(['name', 'title', 'correlationId']);
    expect(lackedBy(said)).toEqual(['headers', 'tags', 'externalDocs', 'bindings']);
    // One that says none has no mark; the document's default is the head's to say.
    expect(messageOf(NOTE_TOPICS, 'channel:noteCommands', 'createNote')).toMatchObject({ kind: 'parts', chips: [] });
  });

  it('takes the content types the text says for its own, as a reusable message’s does', () => {
    expect(specValueKind(sourceOf(TYPED), [...CREATE_NOTE, 'contentType'])).toEqual({
      kind: 'text',
      known: [CLOUD_EVENTS, 'application/json'],
    });
  });

  it('is said whole in the card of an operation that lists it too, with no place: it is its channel’s to change', () => {
    const said = messageOf(TYPED, 'asyncOperation:sendCreateNote', 'createNote');
    expect(said).toMatchObject({ kind: 'parts', chips: [CLOUD_EVENTS] });
    expect(said).not.toHaveProperty('describes');
    expect([unsaidOf(said), lackedBy(said)]).toEqual([[], []]);
    expect(factsOf(said).map((field) => [field.name, field.type[0]?.at])).toEqual([
      ['contentType', undefined],
      ['summary', undefined],
    ]);
  });

  it('keeps its short form where it stands for a reusable message, whose content type is its mark', () => {
    const said = messageOf(NOTE_TOPICS, 'channel:noteEvents', 'noteEvent');
    expect(said).toMatchObject({
      kind: 'fields',
      chips: [CLOUD_EVENTS],
      ref: { text: 'NoteEvent', outlineKey: 'message:NoteEvent' },
    });
    expect(said.moreAt).toBeUndefined();
    expect(keywords(NOTE_TOPICS, ['channels', 'noteEvents', 'messages', 'noteEvent'])).toEqual([]);
  });

  it('is listed with what a message says and it does not, in the order a message’s object lists them', () => {
    expect(keywords(NOTE_TOPICS, CREATE_NOTE)).toEqual([
      'headers',
      'correlationId',
      'contentType',
      'name',
      'title',
      'description',
      'tags',
      'externalDocs',
      'bindings',
    ]);
    expect(keywords(TYPED, CREATE_NOTE)).not.toContain('contentType');
    // The map that holds the messages is none itself.
    expect(keywords(NOTE_TOPICS, CREATE_NOTE.slice(0, -1))).toEqual([]);
  });

  it('takes a field as its own last lines, which its card then says', () => {
    const typed = withField(NOTE_TOPICS, PING, 'contentType');
    expect(typed).toContain(
      "          $ref: 'shared.yaml#/Ping'\n        contentType: application/json\n  noteReplies:",
    );
    expect(messageOf(typed, 'channel:noteCommands', 'ping')).toMatchObject({ chips: ['application/json'] });
    // The name it says of itself is first the key it is written under.
    expect(withField(NOTE_TOPICS, PING, 'name')).toContain("          $ref: 'shared.yaml#/Ping'\n        name: ping\n");
    const headed = withField(NOTE_TOPICS, PING, 'headers');
    expect(saidBy(messageOf(headed, 'channel:noteCommands', 'ping'))).toEqual(['headerParameters', 'payload']);
  });
});

describe('a message an operation of a 2.x text writes itself', () => {
  it('is said whole in its operation’s card and in its channel’s, each where it is written', () => {
    for (const outlineKey of ['asyncOperation:sendStatus', 'channel:notes/presence']) {
      const said = messageOf(NOTE_TOPICS_26, outlineKey, 'presence');
      expect(said, outlineKey).toMatchObject({
        kind: 'parts',
        chips: [],
        describes: { path: PRESENCE, keyword: 'description' },
      });
      expect(factsOf(said).map((field) => field.name)).toEqual(['name', 'summary', 'schemaFormat']);
      // The id its version brought leads what it does not say yet.
      expect(unsaidOf(said)).toEqual(['messageId', 'title', 'contentType', 'correlationId']);
      expect(lackedBy(said)).toEqual(['headers', 'tags', 'externalDocs', 'bindings']);
    }
    // One of a list of messages is written as the list's item.
    expect(messageOf(NOTE_TOPICS_26, 'channel:notes/presence', 'status')).toMatchObject({
      describes: { path: STATUS, keyword: 'description' },
    });
  });

  it('is listed with what a message of its text’s version says, an id from the version that brought one', () => {
    const lacks = [
      'headers',
      'correlationId',
      'contentType',
      'title',
      'description',
      'tags',
      'externalDocs',
      'bindings',
    ];
    expect(keywords(NOTE_TOPICS_26, PRESENCE)).toEqual(['messageId', ...lacks]);
    const older = rewritten(NOTE_TOPICS_26, 'asyncapi: 2.6.0', 'asyncapi: 2.3.0');
    expect(keywords(older, PRESENCE)).toEqual(lacks);
  });

  it('takes a field as its last lines: under its operation, and as an item of a list', () => {
    const typed = withField(NOTE_TOPICS_26, PRESENCE, 'contentType');
    expect(typed).toContain('              type: boolean\n        contentType: application/json\ncomponents:');
    expect(messageOf(typed, 'asyncOperation:sendStatus', 'presence')).toMatchObject({ chips: ['application/json'] });
    const listed = withField(NOTE_TOPICS_26, STATUS, 'contentType');
    expect(listed).toContain(
      '                  type: boolean\n            contentType: application/json\n    publish:',
    );
    expect(messageOf(listed, 'channel:notes/presence', 'status')).toMatchObject({ chips: ['application/json'] });
  });

  it('is first named as a new message where it says no name: it is written under no key of its own', () => {
    const unnamed = rewritten(NOTE_TOPICS_26, '        name: presence\n', '');
    expect(keywords(unnamed, PRESENCE)).toContain('name');
    expect(withField(unnamed, PRESENCE, 'name')).toContain('              type: boolean\n        name: newMessage\n');
  });
});
