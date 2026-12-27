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
 * a 2.x text takes each part its own way (`asyncapi-older-form-writes`
 * holds the whole of it). A reusable part of each of the seventeen
 * other kinds lands under its own section of `components`, a binding of
 * the protocol the last server speaks. A tag of the document's own is
 * an item of the list a text of its version keeps them in.
 */

import { ASYNCAPI_NAMED_COMPONENT_KINDS, type AsyncApiNamedComponentKind } from '@openheaders/core/asyncapi';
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
      "  newOperation:\n    action: send\n    channel:\n      $ref: '#/channels/presence'\n    summary: New operation\n    description: Operation description\n",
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
        "operations:\n  newOperation:\n    action: send\n    channel:\n      $ref: '#/channels/newChannel'\n    summary: New operation\n    description: Operation description\n",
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

  it('a 2.x text, which writes its servers, channels and operations another way, takes each its own way', () => {
    const older = `asyncapi: '2.6.0'\ninfo:\n  title: Older\n  version: 1.0.0\nchannels:\n  notes/events:\n    subscribe:\n      message:\n        payload:\n          type: object\n`;
    expect(buildAsyncApiOutline(older)).not.toBeNull();
    expect(TARGETS.map((target) => selected(older, target))).toEqual([
      'newServer',
      'new/channel',
      'newOperation',
      'NewSchema',
      'NewMessage',
    ]);
    expect(planSpecInsertion(older, { kind: 'asyncServer' })?.text).toBe(
      'servers:\n  newServer:\n    url: api.openheaders.com\n    protocol: ws\n    description: Server description\n',
    );
    expect(planSpecInsertion(older, { kind: 'asyncChannel' })?.text).toBe(
      '  new/channel:\n    description: Channel description\n',
    );
  });

  it('a text that does not parse, or a section written in flow style, takes nothing', () => {
    expect(planSpecInsertion('asyncapi: [3.0.0', { kind: 'asyncServer' })).toBeNull();
    expect(planSpecInsertion(`${BARE}servers: {}\n`, { kind: 'asyncServer' })).toBeNull();
  });
});

describe('an Add of a reusable part of every other kind', () => {
  const component = (section: AsyncApiNamedComponentKind): SpecInsertTarget => ({ kind: 'asyncComponent', section });
  const NAMES: Record<AsyncApiNamedComponentKind, string> = {
    securitySchemes: 'newSecurityScheme',
    servers: 'newServer',
    serverVariables: 'newServerVariable',
    channels: 'newChannel',
    operations: 'newOperation',
    replies: 'newReply',
    replyAddresses: 'newReplyAddress',
    parameters: 'newParameter',
    correlationIds: 'newCorrelationId',
    operationTraits: 'newOperationTrait',
    messageTraits: 'newMessageTrait',
    tags: 'newTag',
    externalDocs: 'newExternalDocs',
    serverBindings: 'newServerBinding',
    channelBindings: 'newChannelBinding',
    operationBindings: 'newOperationBinding',
    messageBindings: 'newMessageBinding',
  };
  /** The names a kind's group lists, by the kind's section of `components`. */
  const held = (content: string, section: AsyncApiNamedComponentKind): string[] =>
    (
      buildAsyncApiOutline(content)?.[3].children.find((group) => group.key === `components:${section}`)?.children ?? []
    ).map((node) => node.label);

  it('has a part for each of the seventeen kinds, and no kind without one', () => {
    expect(Object.keys(NAMES)).toEqual([...ASYNCAPI_NAMED_COMPONENT_KINDS]);
  });

  it('lands each under its own section of Components, its name selected, and leaves no problem', () => {
    for (const start of [ASYNCAPI_30_MQTT_SCAFFOLD, BARE]) {
      let doc = start;
      for (const section of ASYNCAPI_NAMED_COMPONENT_KINDS) {
        expect(selected(doc, component(section))).toBe(NAMES[section]);
        doc = apply(doc, component(section));
        expect(held(doc, section)).toEqual([NAMES[section]]);
        expect(readSpecProblems(doc, 'asyncapi')).toEqual([]);
      }
      // Every kind is held now, and nothing an Add wrote stands outside `components`.
      expect(buildAsyncApiOutline(doc)?.[3].children).toHaveLength(19);
      expect(labels(doc, 0)).toEqual(labels(start, 0));
      expect(labels(doc, 1)).toEqual(labels(start, 1));
      expect(labels(doc, 2)).toEqual(labels(start, 2));
    }
  });

  it('writes a kind’s section under Components where the text has none, and under the last entry where it has', () => {
    const first = apply(BARE, component('replies'));
    expect(
      first.endsWith(
        'components:\n  replies:\n    newReply:\n      address:\n        location: $message.header#/replyTo\n',
      ),
    ).toBe(true);
    const second = apply(first, component('replies'));
    expect(second.endsWith('    newReply2:\n      address:\n        location: $message.header#/replyTo\n')).toBe(true);
    expect(held(second, 'replies')).toEqual(['newReply', 'newReply2']);
    const tag = apply(second, component('tags'));
    expect(tag.endsWith('  tags:\n    newTag:\n      name: newTag\n      description: Tag description\n')).toBe(true);
  });

  it('a reusable server, channel and operation take after the document’s own, as the document’s do', () => {
    const server = planSpecInsertion(ASYNCAPI_30_MQTT_SCAFFOLD, component('servers'));
    expect(server?.text).toContain('      protocol: mqtt\n');
    const channel = planSpecInsertion(ASYNCAPI_30_WEBSOCKET_SCAFFOLD, component('channels'));
    expect(channel?.text).toContain('      address: /new-channel\n');
    const operation = planSpecInsertion(ASYNCAPI_30_WEBSOCKET_SCAFFOLD, component('operations'));
    expect(operation?.text).toContain("        $ref: '#/channels/presence'\n");
    // A reusable part's name is its own section's: the document's server of the same name does not take it.
    const named = apply(ASYNCAPI_30_MQTT_SCAFFOLD, { kind: 'asyncServer' });
    expect(selected(named, component('servers'))).toBe('newServer');
  });

  it('a binding is of the protocol the last server speaks, under the key its bindings go by, with nothing set', () => {
    const bound = (content: string) => planSpecInsertion(content, component('serverBindings'))?.text;
    const serving = (protocol: string) =>
      `${BARE}servers:\n  only:\n    host: a.openheaders.io\n    protocol: ${protocol}\n`;
    // No version is written: the built-in rules take a protocol's own numbers alone.
    expect(bound(serving('mqtts'))).toBe('components:\n  serverBindings:\n    newServerBinding:\n      mqtt: {}\n');
    expect(bound(serving('wss'))).toContain('      ws: {}\n');
    expect(bound(serving('kafka'))).toContain('      kafka: {}\n');
    expect(bound(BARE)).toContain('      ws: {}\n');
  });

  it('a 2.x text takes the kinds its version keeps a section for, and none of the others', () => {
    const older = `asyncapi: '2.6.0'\ninfo:\n  title: Older\n  version: 1.0.0\nchannels: {}\n`;
    const since3: AsyncApiNamedComponentKind[] = ['operations', 'replies', 'replyAddresses', 'tags', 'externalDocs'];
    expect(
      ASYNCAPI_NAMED_COMPONENT_KINDS.filter((section) => planSpecInsertion(older, component(section)) !== null),
    ).toEqual(ASYNCAPI_NAMED_COMPONENT_KINDS.filter((section) => !since3.includes(section)));
  });
});

describe('a tag of the document’s own', () => {
  const TAG: SpecInsertTarget = { kind: 'asyncTag' };

  it('lands as the last item of the list a text of its version keeps them in, the list’s key with it where it writes none', () => {
    const tagged = apply(BARE, TAG);
    expect(tagged).toBe(`${BARE}  tags:\n    - name: newTag\n      description: Tag description\n`);
    expect(selected(BARE, TAG)).toBe('newTag');
    // The plan says where the tag starts, which is not where its name does: the page marks the row of that part.
    const plan = planSpecInsertion(BARE, TAG);
    expect(tagged.slice(plan?.part, plan?.selectionStart)).toBe('name: ');
    expect(buildAsyncApiOutline(tagged)?.[4].children[0].offset).toBe(plan?.part);
    // A second says a name apart from the first's, and stands after it.
    expect(apply(tagged, TAG)).toBe(`${tagged}    - name: newTag2\n      description: Tag description\n`);
    expect(labels(apply(tagged, TAG), 4)).toEqual(['newTag', 'newTag2']);
    expect(readSpecProblems(apply(tagged, TAG), 'asyncapi')).toEqual([]);
    // A 2.x text keeps its tags at its root.
    const older = 'asyncapi: 2.6.0\ninfo:\n  title: Bare\n  version: 1.0.0\nchannels: {}\n';
    expect(apply(older, TAG)).toBe(`${older}tags:\n  - name: newTag\n    description: Tag description\n`);
    expect(labels(apply(older, TAG), 4)).toEqual(['newTag']);
  });

  it('lands among the scaffold’s own, before the blank line that follows them', () => {
    const next = apply(ASYNCAPI_30_WEBSOCKET_SCAFFOLD, TAG);
    expect(next).toContain(
      '    - name: notes\n      description: Notes and their changes\n    - name: newTag\n      description: Tag description\n\nservers:\n',
    );
    expect(readSpecProblems(next, 'asyncapi')).toEqual([]);
  });
});
