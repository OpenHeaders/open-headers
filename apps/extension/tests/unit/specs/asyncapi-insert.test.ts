/**
 * AsyncAPI's scaffolded parts — what an outline row's Add writes into
 * an AsyncAPI 3 text.
 *
 * Pins the contract: a server, a channel and an operation land as named
 * entries of their maps (in AsyncAPI 3 `servers` is a map, not a list),
 * a schema and a message under `components`; a new part takes after the
 * entry it lands under (a server's protocol, an address written as a
 * URL path or as a topic) and an operation points at the last channel;
 * a blank line between two sections stays where it was; names mint a
 * number on repeat; every applied plan leaves the text with no problem;
 * a 2.x text takes nothing.
 */

import { readSpecProblems } from '@openheaders/core/spec-problems';
import { buildAsyncApiOutline } from '@openheaders/ui/workbench/components/specs/asyncapi-outline';
import {
  planSpecInsertion,
  type SpecInsertTarget,
} from '@openheaders/ui/workbench/components/specs/spec-outline-insert';
import {
  ASYNCAPI_30_MQTT_SCAFFOLD,
  ASYNCAPI_30_WEBSOCKET_SCAFFOLD,
} from '@openheaders/ui/workbench/components/specs/spec-scaffold';
import { describe, expect, it } from 'vitest';

const TARGETS: SpecInsertTarget[] = [
  { kind: 'asyncServer' },
  { kind: 'asyncChannel' },
  { kind: 'asyncOperation' },
  { kind: 'asyncSchema' },
  { kind: 'asyncMessage' },
];

const BARE = 'asyncapi: 3.0.0\ninfo:\n  title: Bare\n  version: 1.0.0\n';

function apply(content: string, target: SpecInsertTarget): string {
  const plan = planSpecInsertion(content, target);
  expect(plan).not.toBeNull();
  if (plan === null) return content;
  return content.slice(0, plan.offset) + plan.text + content.slice(plan.offset);
}

const selected = (content: string, target: SpecInsertTarget): string | null => {
  const plan = planSpecInsertion(content, target);
  if (plan === null) return null;
  const next = content.slice(0, plan.offset) + plan.text + content.slice(plan.offset);
  return next.slice(plan.selectionStart, plan.selectionEnd);
};

const labels = (content: string, group: number): string[] =>
  (buildAsyncApiOutline(content)?.[group].children ?? []).map((node) => node.label);

const componentLabels = (content: string, subgroup: number): string[] =>
  (buildAsyncApiOutline(content)?.[3].children[subgroup].children ?? []).map((node) => node.label);

describe('an Add on an AsyncAPI 3 text', () => {
  it('a server lands under the last one as a named entry with its protocol, the blank line before Channels kept', () => {
    const plan = planSpecInsertion(ASYNCAPI_30_WEBSOCKET_SCAFFOLD, { kind: 'asyncServer' });
    expect(plan?.text).toBe(
      '  newServer:\n    host: api.openheaders.com\n    protocol: ws\n    description: Server description\n',
    );
    const next = apply(ASYNCAPI_30_WEBSOCKET_SCAFFOLD, { kind: 'asyncServer' });
    expect(next).toContain('    description: Local playground\n  newServer:\n');
    expect(next).toContain('    description: Server description\n\nchannels:\n');
    expect(labels(next, 0)).toEqual(['production', 'development', 'newServer']);
    expect(selected(ASYNCAPI_30_WEBSOCKET_SCAFFOLD, { kind: 'asyncServer' })).toBe('newServer');

    const mqtt = apply(ASYNCAPI_30_MQTT_SCAFFOLD, { kind: 'asyncServer' });
    expect(buildAsyncApiOutline(mqtt)?.[0].children.at(-1)?.protocol).toBe('mqtt');
  });

  it('a server with none before it is a WebSocket one; a protocol that YAML would read as no text is quoted', () => {
    expect(
      apply(BARE, { kind: 'asyncServer' }).endsWith(
        'servers:\n  newServer:\n    host: api.openheaders.com\n    protocol: ws\n    description: Server description\n',
      ),
    ).toBe(true);
    const odd = `${BARE}servers:\n  first:\n    host: a.openheaders.io\n    protocol: 'null'\n`;
    expect(apply(odd, { kind: 'asyncServer' })).toContain(
      "  newServer:\n    host: api.openheaders.com\n    protocol: 'null'\n",
    );
  });

  it('a channel carries one message and writes its address as the last channel does: a URL path or a topic', () => {
    const ws = apply(ASYNCAPI_30_WEBSOCKET_SCAFFOLD, { kind: 'asyncChannel' });
    expect(ws).toContain(
      '  newChannel:\n    address: /new-channel\n    messages:\n      newMessage:\n        payload:\n          type: object\n\noperations:\n',
    );
    expect(labels(ws, 1)).toEqual(['/notes/events', '/notes/presence', '/new-channel']);
    expect(buildAsyncApiOutline(ws)?.[1].children[2].children.map((node) => node.label)).toEqual(['newMessage']);
    expect(selected(ASYNCAPI_30_WEBSOCKET_SCAFFOLD, { kind: 'asyncChannel' })).toBe('newChannel');

    const mqtt = apply(ASYNCAPI_30_MQTT_SCAFFOLD, { kind: 'asyncChannel' });
    expect(labels(mqtt, 1).at(-1)).toBe('new/channel');
    expect(labels(apply(BARE, { kind: 'asyncChannel' }), 1)).toEqual(['new/channel']);
  });

  it('an operation sends on the last channel — the one just added', () => {
    const plan = planSpecInsertion(ASYNCAPI_30_WEBSOCKET_SCAFFOLD, { kind: 'asyncOperation' });
    expect(plan?.text).toBe(
      "  newOperation:\n    action: send\n    channel:\n      $ref: '#/channels/presence'\n    summary: New operation\n",
    );
    const withChannel = apply(ASYNCAPI_30_WEBSOCKET_SCAFFOLD, { kind: 'asyncChannel' });
    const next = apply(withChannel, { kind: 'asyncOperation' });
    expect(next).toContain("      $ref: '#/channels/newChannel'\n");
    const operation = buildAsyncApiOutline(next)?.[2].children.at(-1);
    expect([operation?.label, operation?.action]).toEqual(['newOperation', 'send']);
    expect(readSpecProblems(next, 'asyncapi')).toEqual([]);
    expect(selected(withChannel, { kind: 'asyncOperation' })).toBe('newOperation');
  });

  it('an operation’s reference writes out a channel key’s `/` and `~`, and resolves', () => {
    const slashed = `${BARE}channels:\n  notes/by~tag:\n    address: notes/tagged\n`;
    const next = apply(slashed, { kind: 'asyncOperation' });
    expect(next).toContain("      $ref: '#/channels/notes~1by~0tag'\n");
    expect(readSpecProblems(next, 'asyncapi')).toEqual([]);
  });

  it('an operation with no channel to point at names the one an Add would write, and the text says it is missing', () => {
    const next = apply(BARE, { kind: 'asyncOperation' });
    expect(
      next.endsWith(
        "operations:\n  newOperation:\n    action: send\n    channel:\n      $ref: '#/channels/newChannel'\n    summary: New operation\n",
      ),
    ).toBe(true);
    expect(readSpecProblems(next, 'asyncapi').map((problem) => problem.severity)).toEqual(['warning']);
    expect(readSpecProblems(apply(next, { kind: 'asyncChannel' }), 'asyncapi')).toEqual([]);
  });

  it('a schema and a message land in their Components section; a missing section is written at the text’s end', () => {
    const schema = apply(ASYNCAPI_30_WEBSOCKET_SCAFFOLD, { kind: 'asyncSchema' });
    expect(schema.endsWith('    NewSchema:\n      type: object\n')).toBe(true);
    expect(componentLabels(schema, 0)).toEqual(['NoteEvent', 'Note', 'NewSchema']);

    const message = apply(ASYNCAPI_30_WEBSOCKET_SCAFFOLD, { kind: 'asyncMessage' });
    expect(message).toContain('    NewMessage:\n      payload:\n        type: object\n  schemas:\n');
    expect(componentLabels(message, 1)).toEqual(['Subscribe', 'NoteEvent', 'NewMessage']);

    const bare = apply(BARE, { kind: 'asyncMessage' });
    expect(bare.endsWith('components:\n  messages:\n    NewMessage:\n      payload:\n        type: object\n')).toBe(
      true,
    );
    const both = apply(bare, { kind: 'asyncSchema' });
    expect(both.endsWith('  schemas:\n    NewSchema:\n      type: object\n')).toBe(true);
    expect(componentLabels(both, 0)).toEqual(['NewSchema']);
    expect(componentLabels(both, 1)).toEqual(['NewMessage']);
  });

  it('a second Add of the same part takes a number', () => {
    let doc = ASYNCAPI_30_WEBSOCKET_SCAFFOLD;
    for (const target of [...TARGETS, ...TARGETS]) doc = apply(doc, target);
    expect(labels(doc, 0).slice(-2)).toEqual(['newServer', 'newServer2']);
    expect(labels(doc, 2).slice(-2)).toEqual(['newOperation', 'newOperation2']);
    expect(componentLabels(doc, 0).slice(-2)).toEqual(['NewSchema', 'NewSchema2']);
    expect(componentLabels(doc, 1).slice(-2)).toEqual(['NewMessage', 'NewMessage2']);
    const channels = buildAsyncApiOutline(doc)?.[1].children.map((node) => node.key) ?? [];
    expect(channels.slice(-2)).toEqual(['channel:newChannel', 'channel:newChannel2']);
  });

  it('every part added to each starter, and to a text with no section, leaves no problem', () => {
    for (const start of [ASYNCAPI_30_WEBSOCKET_SCAFFOLD, ASYNCAPI_30_MQTT_SCAFFOLD, BARE]) {
      let doc = start;
      // A channel first, so the operation of the bare text has one to point at.
      for (const target of [TARGETS[1], TARGETS[0], ...TARGETS.slice(2)]) {
        doc = apply(doc, target);
        expect(readSpecProblems(doc, 'asyncapi')).toEqual([]);
      }
    }
  });

  it('a 2.x text, which writes its servers, channels and operations another way, takes nothing', () => {
    const older = `asyncapi: '2.6.0'\ninfo:\n  title: Older\n  version: 1.0.0\nchannels:\n  notes/events:\n    subscribe:\n      message:\n        payload:\n          type: object\n`;
    expect(buildAsyncApiOutline(older)).not.toBeNull();
    expect(TARGETS.map((target) => planSpecInsertion(older, target))).toEqual(TARGETS.map(() => null));
  });

  it('a text that does not parse, or a section written in flow style, takes nothing', () => {
    expect(planSpecInsertion('asyncapi: [3.0.0', { kind: 'asyncServer' })).toBeNull();
    expect(planSpecInsertion(`${BARE}servers: {}\n`, { kind: 'asyncServer' })).toBeNull();
  });
});
