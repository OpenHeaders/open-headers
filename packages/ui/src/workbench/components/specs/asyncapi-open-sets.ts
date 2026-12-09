/**
 * AsyncAPI's open sets — the places of an AsyncAPI 3 document whose
 * value is one of a set the format leaves open, and the members of each
 * that are known. Any other text is one of the set too: the members
 * are what a person is likeliest to mean, never all a place takes. The
 * sets the format closes are `asyncapi-fields`'.
 *
 * A server says its protocol. The format names protocols in its own
 * sentence on a server's protocol and as the keys its binding objects
 * are written under; `mqtts` is how the app's MQTT starter writes the
 * one the format calls `secure-mqtt`. A message, a trait of one and the
 * document's head say a content type, and the format names one.
 *
 * What the text itself says at the other places of a set is known too:
 * a house protocol, or a content type the format never named, said once
 * is one a person means to write again.
 *
 * The members stand in one order, a text before every longer one that
 * starts with it, so the member a typed text spells out comes before
 * the ones it only begins.
 */

import type { AsyncApiReading } from './asyncapi-reading';
import { isRecord, type Json, own, text } from './spec-doc-values';

type OpenSet = 'protocol' | 'contentType';

const NAMED: Readonly<Record<OpenSet, readonly string[]>> = {
  protocol: [
    // The format's sentence on a server's protocol.
    'amqp',
    'amqps',
    'http',
    'https',
    'ibmmq',
    'jms',
    'kafka',
    'kafka-secure',
    'anypointmq',
    'mqtt',
    'secure-mqtt',
    'solace',
    'stomp',
    'stomps',
    'ws',
    'wss',
    'mercure',
    'googlepubsub',
    // The keys of its binding objects that the sentence lacks.
    'amqp1',
    'nats',
    'sns',
    'sqs',
    'redis',
    'pulsar',
    'ros2',
    // The MQTT starter's own.
    'mqtts',
  ],
  contentType: ['application/json'],
};

const REUSABLE = 'components';

/** The set the value written at a place is one of; null for any other place. */
function setAt(at: readonly string[]): OpenSet | null {
  if (at.length === 1) return at[0] === 'defaultContentType' ? 'contentType' : null;
  const reusable = at[0] === REUSABLE;
  const [section, , keyword, innerName, innerKeyword, ...deeper] = reusable ? at.slice(1) : at;
  if (deeper.length > 0) return null;
  if (innerName === undefined) {
    if (section === 'servers') return keyword === 'protocol' ? 'protocol' : null;
    const message = reusable && (section === 'messages' || section === 'messageTraits');
    return message && keyword === 'contentType' ? 'contentType' : null;
  }
  // A channel's own message.
  return section === 'channels' && keyword === 'messages' && innerKeyword === 'contentType' ? 'contentType' : null;
}

function entries(value: unknown): unknown[] {
  return isRecord(value) ? Object.values(value) : [];
}

/** What the parts say under a keyword, each as the text reads it. */
function saidUnder(parts: readonly unknown[], keyword: string): string[] {
  return parts.flatMap((part) => text(own(part, keyword)) ?? []);
}

/** What the text says at every place of a set, in the order it writes them. */
function saidOf(root: Json, set: OpenSet): string[] {
  const reusable = own(root, REUSABLE);
  if (set === 'protocol') {
    return saidUnder([...entries(root.servers), ...entries(own(reusable, 'servers'))], 'protocol');
  }
  const channels = [...entries(root.channels), ...entries(own(reusable, 'channels'))];
  const messages = [
    ...channels.flatMap((channel) => entries(own(channel, 'messages'))),
    ...entries(own(reusable, 'messages')),
    ...entries(own(reusable, 'messageTraits')),
  ];
  return [...saidUnder([root], 'defaultContentType'), ...saidUnder(messages, 'contentType')];
}

/**
 * The known members of the open set the value written at a place is one
 * of — the ones the format names and the ones the text says; null for a
 * place of no such set.
 */
export function asyncApiKnownAt(reading: AsyncApiReading, at: readonly string[]): readonly string[] | null {
  const set = setAt(at);
  if (set === null) return null;
  return [...new Set([...NAMED[set], ...saidOf(reading.root, set)])].sort();
}
