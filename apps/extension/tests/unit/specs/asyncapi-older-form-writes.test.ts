/**
 * What a page gives an AsyncAPI 2.x text — a part more, a field more, a
 * name for a part it has just written, a part taken out — each the way
 * a 2.x text writes it: a server says one URL; a channel is written
 * under an address; an operation is written inside a channel, under the
 * word that channel does not write yet, in the last channel with room
 * for one, and goes by the id it says; a part lists the keywords its
 * own version has. A value written in place is not here: a page writes
 * none into such a text.
 */

import { readSpecProblems } from '@openheaders/core/spec-problems';
import { buildAsyncApiOutline } from '@openheaders/ui/workbench/components/specs/asyncapi-outline';
import { readSpecCardSource, type SpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import type { SpecOutlineNode } from '@openheaders/ui/workbench/components/specs/spec-outline';
import {
  planSpecInsertion,
  type SpecInsertTarget,
} from '@openheaders/ui/workbench/components/specs/spec-outline-insert';
import { buildSpecPage } from '@openheaders/ui/workbench/components/specs/spec-page';
import {
  planSpecField,
  planSpecRemoval,
  planSpecRename,
} from '@openheaders/ui/workbench/components/specs/spec-part-edits';
import { specPartFields } from '@openheaders/ui/workbench/components/specs/spec-part-fields';
import {
  ASYNCAPI_26_MQTT_SCAFFOLD,
  ASYNCAPI_26_WEBSOCKET_SCAFFOLD,
} from '@openheaders/ui/workbench/components/specs/spec-scaffold-asyncapi-26';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { describe, expect, it } from 'vitest';
import { NOTE_TOPICS_26 } from '../../__fixtures__/asyncapi-note-topics-26';

const OPERATION: SpecInsertTarget = { kind: 'asyncOperation' };

function sourceOf(text: string): SpecCardSource {
  const groups = buildSpecOutlineGroups(text, 'asyncapi');
  if (groups === null) throw new Error('the text does not parse');
  return readSpecCardSource(text, 'asyncapi', groups);
}

/** A text with what an Add wrote, the lines written, what ends up selected, and where the part written starts. */
function added(content: string, target: SpecInsertTarget) {
  const plan = planSpecInsertion(content, target);
  if (plan === null) throw new Error(`the text takes no ${target.kind}`);
  const text = content.slice(0, plan.offset) + plan.text + content.slice(plan.offset);
  return { text, lines: plan.text, selected: text.slice(plan.selectionStart, plan.selectionEnd), part: plan.part };
}

const keywords = (text: string, outlineKey: string) =>
  specPartFields(sourceOf(text), outlineKey).map((field) => field.keyword);

function fieldLines(text: string, path: string[], keyword: string): string | null {
  return planSpecField(text, 'asyncapi', 'yaml', { path, keyword })?.text ?? null;
}

function outlineOf(text: string): SpecOutlineNode[] {
  const groups = buildAsyncApiOutline(text);
  if (groups === null) throw new Error('the text has no outline');
  return groups;
}

function offsetOf(groups: readonly SpecOutlineNode[], outlineKey: string): number {
  for (const node of groups) {
    if (node.key === outlineKey && node.offset !== null) return node.offset;
    const inner = node.children.length > 0 ? offsetOf(node.children, outlineKey) : -1;
    if (inner !== -1) return inner;
  }
  return -1;
}

const operations = (text: string) => outlineOf(text)[2].children.map((node) => node.label);

describe('an Add on a 2.x text', () => {
  it('a server says one URL, with the last server’s protocol', () => {
    const { lines, selected, text } = added(NOTE_TOPICS_26, { kind: 'asyncServer' });
    expect(lines).toBe(
      '  newServer:\n    url: api.openheaders.com\n    protocol: mqtt\n    description: Server description\n',
    );
    expect(selected).toBe('newServer');
    expect(text).toContain('    protocol: mqtt\n  newServer:\n');
  });

  it('a channel is written under an address, in the form the last one writes its own, and says a description', () => {
    const topic = added(NOTE_TOPICS_26, { kind: 'asyncChannel' });
    expect(topic.lines).toBe('  new/channel:\n    description: Channel description\n');
    expect(topic.selected).toBe('new/channel');
    expect(added(topic.text, { kind: 'asyncChannel' }).selected).toBe('new/channel2');
    expect(added(ASYNCAPI_26_WEBSOCKET_SCAFFOLD, { kind: 'asyncChannel' }).selected).toBe('/new-channel');
    expect(outlineOf(topic.text)[1].children.at(-1)).toMatchObject({
      key: 'channel:new/channel',
      label: 'new/channel',
    });
  });

  it('an operation lands in the last channel with room for one, under the word that channel lacks; then in the one before; and no channel takes one once each writes both', () => {
    // notes/presence writes both words: the last channel with room is notes/commands, which writes `publish`.
    const first = added(NOTE_TOPICS_26, OPERATION);
    expect(first.lines).toBe(
      '    subscribe:\n      operationId: newOperation\n      summary: New operation\n      description: Operation description\n      message:\n        payload:\n          type: object\n',
    );
    expect(first.selected).toBe('newOperation');
    // The part starts at its word, though what is selected is the id it goes by.
    expect(first.part).toBe(first.text.indexOf('    subscribe:\n      operationId: newOperation') + 4);
    expect(first.text).toContain(
      "        $ref: '#/components/messages/CreateNote'\n    subscribe:\n      operationId: newOperation\n",
    );
    expect(operations(first.text)).toEqual([
      'onNoteEvent',
      'sendCreateNote',
      'newOperation',
      'subscribe:notes/presence',
      'sendStatus',
    ]);

    const second = added(first.text, OPERATION);
    expect(second.lines.startsWith('    publish:\n      operationId: newOperation2\n')).toBe(true);
    expect(second.text).toContain(
      "        $ref: '#/components/messages/NoteEvent'\n    publish:\n      operationId: newOperation2\n",
    );

    expect(planSpecInsertion(second.text, OPERATION)).toBeNull();
    expect(outlineOf(first.text)[2].insert).toEqual(OPERATION);
    expect(outlineOf(second.text)[2].insert).toBeUndefined();
    const page = buildSpecPage(sourceOf(second.text));
    expect(page?.sections.map((section) => [section.text, section.insert?.kind])[2]).toEqual(['operations', undefined]);
  });

  it('an operation lands in a channel that says nothing yet, and in none where the text holds no channel', () => {
    const bare = 'asyncapi: 2.6.0\ninfo:\n  title: Bare\n  version: 1.0.0\n';
    expect(planSpecInsertion(bare, OPERATION)).toBeNull();
    const channel = added(`${bare}channels:\n  notes/events:\n`, OPERATION);
    expect(channel.text).toContain('  notes/events:\n    publish:\n      operationId: newOperation\n');
  });

  it('a reusable part lands under the kinds a 2.x text keeps: a server with a URL, a channel under a name', () => {
    const component = (section: 'servers' | 'channels' | 'parameters'): SpecInsertTarget => ({
      kind: 'asyncComponent',
      section,
    });
    expect(added(NOTE_TOPICS_26, component('servers')).lines).toBe(
      '  servers:\n    newServer:\n      url: api.openheaders.com\n      protocol: mqtt\n      description: Server description\n',
    );
    expect(added(NOTE_TOPICS_26, component('channels')).lines).toBe(
      '  channels:\n    newChannel:\n      description: Channel description\n',
    );
    expect(added(NOTE_TOPICS_26, component('parameters')).selected).toBe('newParameter');
    expect(planSpecInsertion(NOTE_TOPICS_26, { kind: 'asyncComponent', section: 'replies' })).toBeNull();
  });

  it('every part added to each 2.6 starter leaves no problem', () => {
    const targets: SpecInsertTarget[] = [
      { kind: 'asyncChannel' },
      OPERATION,
      { kind: 'asyncServer' },
      { kind: 'asyncSchema' },
      { kind: 'asyncMessage' },
    ];
    for (const start of [ASYNCAPI_26_WEBSOCKET_SCAFFOLD, ASYNCAPI_26_MQTT_SCAFFOLD]) {
      let text = start;
      for (const target of targets) {
        text = added(text, target).text;
        expect(readSpecProblems(text, 'asyncapi')).toEqual([]);
      }
      // The operation went into the channel just added.
      expect(text).toMatch(/\n {2}\/?new[/-]channel:\n {4}description: Channel description\n {4}publish:\n/);
    }
  });
});

describe('what a part of a 2.x text can also say', () => {
  it('lists each part’s own keywords, and a channel the operation it has room for', () => {
    expect(keywords(NOTE_TOPICS_26, 'server:development')).toEqual([
      'protocolVersion',
      'description',
      'variables',
      'tags',
      'bindings',
    ]);
    expect(keywords(NOTE_TOPICS_26, 'channel:notes/{noteId}/events')).toEqual(['publish', 'bindings']);
    expect(keywords(NOTE_TOPICS_26, 'channel:notes/commands')).toEqual(['subscribe', 'parameters', 'bindings']);
    expect(keywords(NOTE_TOPICS_26, 'channel:notes/presence')).toEqual(['description', 'parameters', 'bindings']);
    expect(keywords(NOTE_TOPICS_26, 'asyncOperation:sendCreateNote')).toEqual(['tags', 'externalDocs']);
    expect(keywords(NOTE_TOPICS_26, 'asyncOperation:subscribe:notes/presence')).toEqual([
      'operationId',
      'summary',
      'description',
      'tags',
      'externalDocs',
      'bindings',
    ]);
    expect(keywords(NOTE_TOPICS_26, 'message:NoteEvent')).toEqual([
      'messageId',
      'headers',
      'correlationId',
      'contentType',
      'title',
      'description',
      'tags',
      'externalDocs',
      'bindings',
    ]);
    expect(keywords(NOTE_TOPICS_26, 'component:securitySchemes:tokens')).toEqual(['description', 'flows']);
  });

  it('lists a keyword a later 2.x version brought from that version on', () => {
    const at = (version: string) => NOTE_TOPICS_26.replace('asyncapi: 2.6.0', `asyncapi: ${version}`);
    expect(keywords(at('2.4.0'), 'server:development')).not.toContain('tags');
    expect(keywords(at('2.5.0'), 'server:development')).toContain('tags');
    expect(keywords(at('2.3.0'), 'message:NoteEvent')).not.toContain('messageId');
    expect(keywords(at('2.4.0'), 'message:NoteEvent')).toContain('messageId');
  });

  it('writes a channel’s operation as an Add does, and an operation’s id apart from every other', () => {
    expect(fieldLines(NOTE_TOPICS_26, ['channels', 'notes/{noteId}/events'], 'publish')).toBe(
      '    publish:\n      operationId: newOperation\n      summary: New operation\n      description: Operation description\n      message:\n        payload:\n          type: object\n',
    );
    expect(fieldLines(NOTE_TOPICS_26, ['channels', 'notes/commands'], 'publish')).toBeNull();
    expect(fieldLines(NOTE_TOPICS_26, ['channels', 'notes/presence', 'subscribe'], 'operationId')).toBe(
      '      operationId: newOperation\n',
    );
    expect(fieldLines(NOTE_TOPICS_26, ['components', 'messages', 'NoteEvent'], 'messageId')).toBe(
      '      messageId: NoteEvent\n',
    );
    // A flow of such a text says its scopes itself.
    expect(fieldLines(NOTE_TOPICS_26, ['components', 'securitySchemes', 'tokens'], 'flows')).toBe(
      '      flows:\n        clientCredentials:\n          tokenUrl: https://openheaders.com/oauth/token\n          scopes:\n            read: Read access\n',
    );
    // A keyword of the newest form alone is none of such a text's.
    expect(fieldLines(NOTE_TOPICS_26, ['servers', 'development'], 'host')).toBeNull();
    expect(fieldLines(NOTE_TOPICS_26, ['channels', 'notes/commands'], 'address')).toBeNull();
  });
});

describe('a part of a 2.x text named anew and taken out', () => {
  it('an operation’s name is the id it says: the id is written over, its word left', () => {
    const plan = planSpecRename(
      NOTE_TOPICS_26,
      'asyncapi',
      'yaml',
      offsetOf(outlineOf(NOTE_TOPICS_26), 'asyncOperation:sendCreateNote'),
      'askForNote',
    );
    expect(plan?.stretches.map(({ offset, end, text }) => [NOTE_TOPICS_26.slice(offset, end), text])).toEqual([
      ['sendCreateNote', 'askForNote'],
    ]);
    expect(plan?.caret.from).toBe(NOTE_TOPICS_26.indexOf('sendCreateNote'));
    expect(plan?.caret.to).toBe(plan?.caret.from);
    // One that says no id takes no name here.
    expect(
      planSpecRename(
        NOTE_TOPICS_26,
        'asyncapi',
        'yaml',
        offsetOf(outlineOf(NOTE_TOPICS_26), 'asyncOperation:subscribe:notes/presence'),
        'onPresence',
      ),
    ).toBeNull();
  });

  it('an operation goes with its own lines, its channel staying; a channel goes with the operations it writes', () => {
    const gone = (outlineKey: string) => {
      const plan = planSpecRemoval(NOTE_TOPICS_26, 'asyncapi', 'yaml', outlineOf(NOTE_TOPICS_26), outlineKey);
      if (plan === null) throw new Error(`${outlineKey} is not taken out`);
      return NOTE_TOPICS_26.slice(0, plan.offset) + plan.text + NOTE_TOPICS_26.slice(plan.end);
    };
    const withoutOperation = gone('asyncOperation:sendCreateNote');
    expect(operations(withoutOperation)).toEqual(['onNoteEvent', 'subscribe:notes/presence', 'sendStatus']);
    expect(withoutOperation).toContain(
      '  notes/commands:\n    description: What a client asks the service to do.\n  notes/presence:\n',
    );
    const withoutChannel = gone('channel:notes/commands');
    expect(operations(withoutChannel)).toEqual(['onNoteEvent', 'subscribe:notes/presence', 'sendStatus']);
    expect(withoutChannel).not.toContain('notes/commands');
  });
});
