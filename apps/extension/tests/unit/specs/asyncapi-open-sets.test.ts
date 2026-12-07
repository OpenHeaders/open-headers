/**
 * The open sets of an AsyncAPI text — the places whose value is one of
 * a set the format leaves open, and the members of each that are known.
 *
 * Pins the contract: a server's protocol is one of the protocols, where
 * the document writes the server and among the reusable parts; the
 * head's default content type, a reusable message's, a message trait's
 * and a channel's own message's are one of the content types; no other
 * place is of a set. The known members are the ones the format names —
 * its sentence on a protocol, the keys of its binding objects, the one
 * content type it writes — with what the text itself says at the other
 * places of the set, each once, in an order that puts a text before
 * every longer one that starts with it. What the starters write is
 * among them whatever the text says.
 */

import { asyncApiKnownAt } from '@openheaders/ui/workbench/components/specs/asyncapi-open-sets';
import { readSpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import {
  ASYNCAPI_30_MQTT_SCAFFOLD,
  ASYNCAPI_30_WEBSOCKET_SCAFFOLD,
} from '@openheaders/ui/workbench/components/specs/spec-scaffold';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { describe, expect, it } from 'vitest';
import { NOTE_TOPICS } from '../../__fixtures__/asyncapi-note-topics';

function knownAt(text: string, ...at: string[]): readonly string[] | null {
  const groups = buildSpecOutlineGroups(text, 'asyncapi');
  if (groups === null) throw new Error('the text has no outline');
  const { document } = readSpecCardSource(text, 'asyncapi', groups);
  if (document?.format !== 'asyncapi') throw new Error('the text has no reader');
  return asyncApiKnownAt(document.reading, at);
}

/** The protocols the format names, with the MQTT starter's own, in the order the members stand in. */
const PROTOCOLS = [
  'amqp',
  'amqp1',
  'amqps',
  'anypointmq',
  'googlepubsub',
  'http',
  'https',
  'ibmmq',
  'jms',
  'kafka',
  'kafka-secure',
  'mercure',
  'mqtt',
  'mqtts',
  'nats',
  'pulsar',
  'redis',
  'ros2',
  'secure-mqtt',
  'sns',
  'solace',
  'sqs',
  'stomp',
  'stomps',
  'ws',
  'wss',
];

/** A text that says a protocol and a content type at every place of each set, none twice. */
const PLACES = [
  'asyncapi: 3.0.0',
  'defaultContentType: application/json',
  'info:',
  '  title: Places',
  '  version: 1.0.0',
  'servers:',
  '  main:',
  '    host: a.openheaders.io',
  '    protocol: wss',
  '    protocolVersion: x-version',
  '  house:',
  '    host: b.openheaders.io',
  '    protocol: x-house',
  'channels:',
  '  notes:',
  '    address: notes',
  '    messages:',
  '      changed:',
  '        contentType: application/avro',
  'components:',
  '  servers:',
  '    local:',
  '      host: localhost:8080',
  '      protocol: ws-local',
  '  channels:',
  '    spare:',
  '      address: spare',
  '      messages:',
  '        kept:',
  '          contentType: text/plain',
  '  messages:',
  '    Note:',
  '      contentType: application/cloudevents+json',
  '  messageTraits:',
  '    binary:',
  '      contentType: application/octet-stream',
  '',
].join('\n');

const BARE = 'asyncapi: 3.0.0\ninfo:\n  title: Bare\n  version: 1.0.0\n';

describe('the known members of an open set, by where a value is written', () => {
  it('are the protocols for a server’s protocol, the document’s own and a reusable one', () => {
    expect(knownAt(NOTE_TOPICS, 'servers', 'production', 'protocol')).toEqual(PROTOCOLS);
    expect(knownAt(NOTE_TOPICS, 'components', 'servers', 'local', 'protocol')).toEqual(PROTOCOLS);
  });

  it('are the content types for the head’s default, a reusable message, a trait of one and a channel’s own message', () => {
    const types = [
      'application/avro',
      'application/cloudevents+json',
      'application/json',
      'application/octet-stream',
      'text/plain',
    ];
    expect(knownAt(PLACES, 'defaultContentType')).toEqual(types);
    expect(knownAt(PLACES, 'components', 'messages', 'Note', 'contentType')).toEqual(types);
    expect(knownAt(PLACES, 'components', 'messageTraits', 'binary', 'contentType')).toEqual(types);
    expect(knownAt(PLACES, 'channels', 'notes', 'messages', 'changed', 'contentType')).toEqual(types);
    expect(knownAt(PLACES, 'components', 'channels', 'spare', 'messages', 'kept', 'contentType')).toEqual(types);
  });

  it('are none for any other place', () => {
    const none: string[][] = [
      ['servers', 'main', 'host'],
      ['servers', 'main', 'protocolVersion'],
      ['servers', 'main'],
      ['servers'],
      ['protocol'],
      ['info', 'defaultContentType'],
      // A keyword of a set under a part of another kind.
      ['channels', 'notes', 'protocol'],
      ['channels', 'notes', 'contentType'],
      ['operations', 'send', 'contentType'],
      ['components', 'schemas', 'Note', 'contentType'],
      ['components', 'servers', 'local', 'contentType'],
      ['components', 'messages', 'Note', 'protocol'],
      // The sections of reusable parts are under `components` alone.
      ['messages', 'Note', 'contentType'],
      ['messageTraits', 'binary', 'contentType'],
      // Deeper than the part's own fields.
      ['servers', 'main', 'bindings', 'protocol'],
      ['servers', 'main', 'bindings', 'ws', 'protocol'],
      ['channels', 'notes', 'messages', 'changed', 'payload', 'contentType'],
      ['channels', 'notes', 'messages', 'changed', 'contentType', '0'],
      ['channels', 'notes', 'servers', 'changed', 'contentType'],
      ['channels', 'notes', 'messages', 'changed'],
      // A channel alone holds messages of its own.
      ['operations', 'send', 'messages', '0', 'contentType'],
    ];
    for (const at of none) expect(knownAt(PLACES, ...at), at.join('/')).toBeNull();
  });
});

describe('the members of an open set that are known', () => {
  it('are the ones the format names, where the text says no other', () => {
    const text = `${BARE}servers:\n  only:\n    host: a.openheaders.io\n    protocol: ws\n`;
    expect(knownAt(text, 'servers', 'only', 'protocol')).toEqual(PROTOCOLS);
    expect(knownAt(BARE, 'defaultContentType')).toEqual(['application/json']);
  });

  it('hold what the text says at every place of the set, each once', () => {
    const protocols = knownAt(PLACES, 'servers', 'main', 'protocol');
    // The document's own servers and the reusable ones; a protocol's version is no protocol.
    expect(protocols).toEqual([...PROTOCOLS.slice(0, -1), 'ws-local', 'wss', 'x-house']);
    expect(protocols).not.toContain('x-version');
    // The same members whichever place asks.
    expect(knownAt(PLACES, 'components', 'servers', 'local', 'protocol')).toEqual(protocols);
    // Said twice, listed once: the fixture's default is the format's own.
    expect(knownAt(NOTE_TOPICS, 'defaultContentType')).toEqual(['application/cloudevents+json', 'application/json']);
    // A default the format never named is known where a message says its own.
    const house = PLACES.replace('defaultContentType: application/json', 'defaultContentType: text/x-house');
    expect(knownAt(house, 'components', 'messages', 'Note', 'contentType')).toContain('text/x-house');
  });

  it('hold nothing for a part that says its value another way, or through a reference', () => {
    const text = [
      BARE,
      'servers:',
      '  near:',
      "    $ref: '#/components/servers/local'",
      '  odd:',
      '    host: a.openheaders.io',
      '    protocol:',
      '      name: x-mapped',
      'components:',
      '  servers:',
      '    local:',
      '      host: localhost:8080',
      '      protocol: x-local',
      '',
    ].join('\n');
    const protocols = knownAt(text, 'components', 'servers', 'local', 'protocol') ?? [];
    expect(protocols.filter((member) => !PROTOCOLS.includes(member))).toEqual(['x-local']);
  });

  it('stand a text before every longer one that starts with it', () => {
    for (const known of [knownAt(PLACES, 'servers', 'main', 'protocol'), knownAt(PLACES, 'defaultContentType')]) {
      if (known === null) throw new Error('the place is of no set');
      // What a typed text spells out is the first member that starts with it.
      for (const member of known) expect(known.find((other) => other.startsWith(member))).toBe(member);
    }
    // A house protocol that begins a known one stands before it.
    const text = `${BARE}servers:\n  only:\n    host: a.openheaders.io\n    protocol: kafka-s\n`;
    const known = knownAt(text, 'servers', 'only', 'protocol') ?? [];
    expect(known.slice(known.indexOf('kafka'), known.indexOf('kafka') + 3)).toEqual([
      'kafka',
      'kafka-s',
      'kafka-secure',
    ]);
  });

  it('hold what the starters write, whatever the text says', () => {
    const written = (keyword: string) =>
      [ASYNCAPI_30_MQTT_SCAFFOLD, ASYNCAPI_30_WEBSOCKET_SCAFFOLD].flatMap((starter) =>
        [...starter.matchAll(new RegExp(`^\\s*${keyword}: (\\S+)$`, 'gm'))].map((found) => found[1]),
      );
    const text = `${BARE}servers:\n  only:\n    host: a.openheaders.io\n    protocol: x-house\n`;
    const protocols = written('protocol');
    expect(new Set(protocols)).toEqual(new Set(['wss', 'ws', 'mqtts', 'mqtt']));
    for (const protocol of protocols) expect(knownAt(text, 'servers', 'only', 'protocol')).toContain(protocol);
    // A field More fields writes for a message says the format's one content type.
    expect(knownAt(text, 'defaultContentType')).toContain('application/json');
  });
});
