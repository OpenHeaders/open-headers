/**
 * AsyncAPI outline derivation — the structure pane's groups for an
 * asyncapi spec (WebSocket epic Phase A).
 *
 * Pins the contract: Servers / Channels / Operations / Components
 * groups derive from the census in vendor anatomy (channels nest their
 * messages, Components holds Schemas and Messages subgroups), server
 * rows carry a protocol chip, operation rows a send/receive action,
 * offsets point at the declarations, and a non-parsing buffer returns
 * null so the pane keeps the last good tree.
 */

import { buildAsyncApiOutline } from '@openheaders/ui/workbench/components/specs/asyncapi-outline';
import {
  ASYNCAPI_30_MQTT_SCAFFOLD,
  ASYNCAPI_30_WEBSOCKET_SCAFFOLD,
} from '@openheaders/ui/workbench/components/specs/spec-scaffold';
import { describe, expect, it } from 'vitest';

describe('buildAsyncApiOutline', () => {
  it('derives the five groups from the scaffold in vendor anatomy order, the document’s own tags last', () => {
    const groups = buildAsyncApiOutline(ASYNCAPI_30_WEBSOCKET_SCAFFOLD);
    expect(groups).not.toBeNull();
    if (groups === null) return;
    expect(groups.map((g) => g.key)).toEqual(['servers', 'channels', 'operations', 'components', 'tags']);
    expect(groups[4].children.map((n) => [n.key, n.label, n.kind])).toEqual([['tag:notes', 'notes', 'tag']]);
    expect(groups[0].children.map((n) => n.label)).toEqual(['production', 'development']);
    expect(groups[1].children.map((n) => n.label)).toEqual(['/notes/events', '/notes/presence']);
    expect(groups[2].children.map((n) => n.label)).toEqual(['sendSubscribe', 'onNoteEvent', 'sendPing']);
    expect(groups[3].children.map((n) => n.key)).toEqual(['components:schemas', 'components:messages']);
    expect(groups[3].children[0].children.map((n) => n.label)).toEqual(['NoteEvent', 'Note']);
    expect(groups[3].children[1].children.map((n) => n.label)).toEqual(['Subscribe', 'NoteEvent']);
  });

  it('derives the same groups from the MQTT scaffold — topics for channels, a broker for servers', () => {
    const groups = buildAsyncApiOutline(ASYNCAPI_30_MQTT_SCAFFOLD);
    expect(groups).not.toBeNull();
    if (groups === null) return;
    expect(groups.map((g) => g.key)).toEqual(['servers', 'channels', 'operations', 'components', 'tags']);
    expect(groups[0].children.map((n) => [n.label, n.protocol])).toEqual([
      ['production', 'mqtts'],
      ['development', 'mqtt'],
    ]);
    expect(groups[1].children.map((n) => n.label)).toEqual(['notes/events', 'notes/commands', 'notes/presence']);
    expect(groups[2].children.map((n) => [n.label, n.action])).toEqual([
      ['onNoteEvent', 'receive'],
      ['sendCreateNote', 'send'],
      ['sendStatus', 'send'],
    ]);
    expect(groups[3].children[0].children.map((n) => n.label)).toEqual(['NoteEvent', 'Note']);
    expect(groups[3].children[1].children.map((n) => n.label)).toEqual(['NoteEvent', 'CreateNote']);
  });

  it('server rows carry protocol chips, operation rows their action', () => {
    const groups = buildAsyncApiOutline(ASYNCAPI_30_WEBSOCKET_SCAFFOLD);
    if (groups === null) return;
    expect(groups[0].children.map((n) => [n.kind, n.protocol])).toEqual([
      ['server', 'wss'],
      ['server', 'ws'],
    ]);
    expect(groups[2].children.map((n) => [n.kind, n.action])).toEqual([
      ['operation', 'send'],
      ['operation', 'receive'],
      ['operation', 'send'],
    ]);
  });

  it('channels nest their messages under the channel row', () => {
    const groups = buildAsyncApiOutline(ASYNCAPI_30_WEBSOCKET_SCAFFOLD);
    const events = groups?.[1].children[0];
    expect(events?.kind).toBe('channel');
    expect(events?.children.map((n) => [n.label, n.kind])).toEqual([
      ['subscribe', 'message'],
      ['noteEvent', 'message'],
    ]);
  });

  it('carries declaration offsets that point at each node', () => {
    const groups = buildAsyncApiOutline(ASYNCAPI_30_WEBSOCKET_SCAFFOLD);
    if (groups === null) return;
    expect(groups[0].children[0].offset).toBe(ASYNCAPI_30_WEBSOCKET_SCAFFOLD.indexOf('production:'));
    expect(groups[1].children[0].offset).toBe(ASYNCAPI_30_WEBSOCKET_SCAFFOLD.indexOf('noteEvents:'));
    expect(groups[2].children[1].offset).toBe(ASYNCAPI_30_WEBSOCKET_SCAFFOLD.indexOf('onNoteEvent:'));
    expect(groups[3].children[0].children[0].offset).toBe(
      ASYNCAPI_30_WEBSOCKET_SCAFFOLD.indexOf('NoteEvent:', ASYNCAPI_30_WEBSOCKET_SCAFFOLD.indexOf('schemas:')),
    );
  });

  it('groups are present but empty when their sections are absent', () => {
    const groups = buildAsyncApiOutline('asyncapi: 3.0.0\ninfo:\n  title: Empty\n');
    expect(groups).not.toBeNull();
    if (groups === null) return;
    expect(groups.map((g) => g.children.length)).toEqual([0, 0, 0, 2, 0]);
    expect(groups[3].children.map((n) => n.children.length)).toEqual([0, 0]);
    expect(groups[0].offset).toBeNull();
  });

  it('Components lists a group for every other kind of reusable part the text holds, each part where it is declared', () => {
    const text = `asyncapi: 3.0.0
info:
  title: Kinds
components:
  tags:
    notes:
      name: notes
  securitySchemes:
    userPassword:
      type: userPassword
    clientCertificate:
      type: X509
  schemas:
    Note:
      type: object
`;
    const components = buildAsyncApiOutline(text)?.[3];
    // Schemas and Messages always, then the kinds in their own order, whatever the text's; each takes its own part.
    expect(components?.children.map((group) => [group.key, group.kind, group.insert])).toEqual([
      ['components:schemas', 'group', { kind: 'asyncSchema' }],
      ['components:messages', 'group', { kind: 'asyncMessage' }],
      ['components:securitySchemes', 'group', { kind: 'asyncComponent', section: 'securitySchemes' }],
      ['components:tags', 'group', { kind: 'asyncComponent', section: 'tags' }],
    ]);
    const schemes = components?.children[2];
    expect(schemes?.children.map((part) => [part.key, part.label, part.kind])).toEqual([
      ['component:securitySchemes:userPassword', 'userPassword', 'component'],
      ['component:securitySchemes:clientCertificate', 'clientCertificate', 'component'],
    ]);
    const scheme = schemes?.children[0];
    expect(scheme?.offset).toBe(text.indexOf('userPassword:'));
    expect(text.slice(scheme?.offset ?? 0, scheme?.end)).toBe('userPassword:\n      type: userPassword\n');
    // A group stands where its section is declared, so a caret on it is on no part of it.
    expect(schemes?.offset).toBe(text.indexOf('securitySchemes:'));
    expect(components?.offset).toBe(text.indexOf('components:'));
    // A kind the text holds no part of has no place.
    expect(components?.children[1].offset).toBeNull();
  });

  it('a top group stands where its section is declared; a 2.x document’s operations, written under its channels, at the first of them', () => {
    const groups = buildAsyncApiOutline(ASYNCAPI_30_WEBSOCKET_SCAFFOLD);
    expect(groups?.map((group) => group.offset)).toEqual([
      ...['servers:', 'channels:', 'operations:', 'components:'].map(
        (section) => ASYNCAPI_30_WEBSOCKET_SCAFFOLD.indexOf(`\n${section}`) + 1,
      ),
      // The document's own tags stand where their list is declared: beside its info's facts.
      ASYNCAPI_30_WEBSOCKET_SCAFFOLD.indexOf('\n  tags:') + 3,
    ]);
    const older =
      'asyncapi: 2.6.0\ninfo:\n  title: Older\nchannels:\n  notes/events:\n    subscribe:\n      operationId: onNote\n';
    const [, channels, operations] = buildAsyncApiOutline(older) ?? [];
    expect(channels.offset).toBe(older.indexOf('channels:'));
    expect(operations.children).toHaveLength(1);
    expect(operations.offset).toBe(operations.children[0].offset);
  });

  it('a group of an AsyncAPI 3 document says what it takes, Components nothing; a 2.x document’s Operations takes one while a channel has room for it', () => {
    const takes = (content: string) => {
      const groups = buildAsyncApiOutline(content) ?? [];
      return [...groups, ...groups[3].children].map((group) => [group.key, group.insert?.kind]);
    };
    expect(takes('asyncapi: 3.0.0\ninfo:\n  title: Empty\n')).toEqual([
      ['servers', 'asyncServer'],
      ['channels', 'asyncChannel'],
      ['operations', 'asyncOperation'],
      ['components', undefined],
      ['tags', 'asyncTag'],
      ['components:schemas', 'asyncSchema'],
      ['components:messages', 'asyncMessage'],
    ]);
    // A 2.x document's operations are its channels' own: with no channel, none has room for one.
    expect(takes('asyncapi: 2.6.0\ninfo:\n  title: Older\n')).toEqual([
      ['servers', 'asyncServer'],
      ['channels', 'asyncChannel'],
      ['operations', undefined],
      ['components', undefined],
      ['tags', 'asyncTag'],
      ['components:schemas', 'asyncSchema'],
      ['components:messages', 'asyncMessage'],
    ]);
    const roomy =
      'asyncapi: 2.6.0\ninfo:\n  title: Older\nchannels:\n  notes/events:\n    subscribe:\n      operationId: onNote\n';
    expect(takes(roomy)[2]).toEqual(['operations', 'asyncOperation']);
    expect(takes(`${roomy}    publish:\n      operationId: sendNote\n`)[2]).toEqual(['operations', undefined]);
    // A part under a group takes none: a channel's messages are written by hand.
    const channel = buildAsyncApiOutline(ASYNCAPI_30_WEBSOCKET_SCAFFOLD)?.[1].children[0];
    expect(channel?.insert).toBeUndefined();
  });

  it('Tags lists the document’s own tags where a text of its version keeps them, each by the name it says', () => {
    const newer = `asyncapi: 3.0.0
info:
  title: Tagged
  tags:
    - $ref: '#/components/tags/notes'
    - name: presence
    - description: Says no name
components:
  tags:
    notes:
      name: notes
`;
    const tags = buildAsyncApiOutline(newer)?.[4];
    expect(tags?.children.map((tag) => [tag.key, tag.label, tag.kind])).toEqual([
      // One written as a reference goes by the name its reusable tag says.
      ['tag:notes', 'notes', 'tag'],
      ['tag:presence', 'presence', 'tag'],
      ['tag:2', 'tags[2]', 'tag'],
    ]);
    expect(tags?.offset).toBe(newer.indexOf('tags:'));
    const presence = tags?.children[1];
    // A tag starts where its item does, after the list's own mark.
    expect(newer.slice(presence?.offset ?? 0, presence?.end)).toBe('name: presence\n');
    // A 3.x text keeps none at its root, and a 2.x text none beside its info's facts.
    const stray = 'asyncapi: 3.0.0\ninfo:\n  title: Tagged\ntags:\n  - name: notes\n';
    expect(buildAsyncApiOutline(stray)?.[4].children).toEqual([]);
    const older = 'asyncapi: 2.6.0\ninfo:\n  title: Tagged\n  tags:\n    - name: inside\ntags:\n  - name: notes\n';
    const held = buildAsyncApiOutline(older)?.[4];
    expect(held?.children.map((tag) => tag.key)).toEqual(['tag:notes']);
    expect(held?.offset).toBe(older.indexOf('\ntags:') + 1);
  });

  it('returns null when the buffer does not parse as AsyncAPI', () => {
    expect(buildAsyncApiOutline('asyncapi: [3.0.0\n')).toBeNull();
    expect(buildAsyncApiOutline('openapi: 3.1.0\n')).toBeNull();
  });
});
