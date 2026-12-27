/**
 * AsyncAPI's relations — the places of an AsyncAPI document that say
 * nothing but which other part of it is meant, and the parts each can
 * name. What a part's fields are first written with, and the sets the
 * format itself closes, are `asyncapi-fields`'.
 *
 * An operation says the channel it is on, and its reply may say one
 * too, each as a reference. One written in the document's own sections
 * names a channel of the document's own; one written among the reusable
 * parts — an operation there, its reply, a reusable reply — names any
 * channel the text holds. A part is named by a pointer to where it is
 * written.
 *
 * A list names several, each item a reference. An operation lists
 * messages, and so does a reply: the format takes those of the channel
 * each is on and no other, so a reply that says no channel can name
 * none. A channel lists the servers it is on — one of the document's
 * own the document's own servers and no other, a reusable one any
 * server the text holds, and one in another file too. An operation and
 * a message list the traits they take: the reusable traits of their
 * kind, and one in another file too. A reference a list holds that
 * names none of the parts it can is said as the text writes it, with
 * whether the format rules it out. An item that is no reference names
 * no part and is not said.
 *
 * A text whose channels write their operations themselves
 * (`asyncapi-rule`) says less by a reference: an operation is on the
 * channel that writes it and of the messages it writes, and has no
 * reply. Its operation and the message such an operation writes list
 * traits as any text does. Its channel lists the servers it is on by
 * their names (`@openheaders/core/asyncapi`): a list of words, each the
 * name of one of the document's own servers, and a word that is none of
 * them is said as written, ruled out.
 */

import {
  ASYNCAPI_CHANNEL_SERVERS,
  ASYNCAPI_MESSAGE_CHOICE,
  ASYNCAPI_OPERATION_MESSAGE,
  type AsyncApiRule,
  asyncApiChannelOperation,
  asyncApiNamesServers,
} from '@openheaders/core/asyncapi';
import type { AsyncApiPart, AsyncApiReading } from './asyncapi-reading';
import { isLocalRef, list, own, pointerOf, pointerSegments, refOf, text, valueAt } from './spec-doc-values';
import type { SpecListPart, SpecValueList, SpecValuePart } from './spec-value-shapes';

const REUSABLE = 'components';

/** What names other parts: an operation, a reply, a channel, a message. */
type Sayer = 'operation' | 'reply' | 'channel' | 'message';

function sayerOf(
  reusable: boolean,
  section: string,
  inner: string | undefined,
  innerName: string | undefined,
): Sayer | null {
  if (inner === undefined) {
    if (section === 'operations') return 'operation';
    if (section === 'channels') return 'channel';
    if (reusable && section === 'replies') return 'reply';
    return reusable && section === 'messages' ? 'message' : null;
  }
  if (innerName === undefined) return section === 'operations' && inner === 'reply' ? 'reply' : null;
  return section === 'channels' && inner === 'messages' ? 'message' : null;
}

/**
 * What is written at a place, where it is one that names other parts,
 * and whether it is written among the reusable parts: an operation, the
 * reply it writes in place or a reusable reply, a channel, a reusable
 * message or a channel's own; null for any other place.
 */
function sayerAt(rule: AsyncApiRule, at: readonly string[]): { sayer: Sayer; reusable: boolean } | null {
  const reusable = at[0] === REUSABLE;
  const inside = reusable ? at.slice(1) : at;
  const [section, name, inner, innerName, ...deeper] = inside;
  if (name === undefined) return null;
  if (rule.inChannels) {
    const sayer = sayerWritten(rule, reusable, section, inside.slice(2));
    return sayer === null ? null : { sayer, reusable };
  }
  if (deeper.length > 0) return null;
  const sayer = sayerOf(reusable, section, inner, innerName);
  return sayer === null ? null : { sayer, reusable };
}

/**
 * The same in a text whose channels write their operations themselves:
 * a channel, the operation it writes under a word, the message such an
 * operation writes — its one, or one of a list — and a reusable
 * message. `inner` is the names that lead on from the section's entry.
 */
function sayerWritten(rule: AsyncApiRule, reusable: boolean, section: string, inner: readonly string[]): Sayer | null {
  const [key, ...steps] = inner;
  if (key === undefined) {
    if (section === 'channels') return 'channel';
    return reusable && section === 'messages' ? 'message' : null;
  }
  if (section !== 'channels' || asyncApiChannelOperation(rule, key) === null) return null;
  if (steps.length === 0) return 'operation';
  const [message, choice, index, ...deeper] = steps;
  if (message !== ASYNCAPI_OPERATION_MESSAGE || deeper.length > 0) return null;
  const one = choice === undefined;
  return one || (choice === ASYNCAPI_MESSAGE_CHOICE && index !== undefined && /^\d+$/.test(index)) ? 'message' : null;
}

/**
 * Whether a place is the reference by which an operation or a reply
 * says its channel, and whether what says it is written among the
 * reusable parts; null for any other place.
 */
function channelNamer(rule: AsyncApiRule, at: readonly string[]): { reusable: boolean } | null {
  // An operation its channel writes is on that channel, and names none.
  if (rule.inChannels || at[at.length - 1] !== '$ref' || at[at.length - 2] !== 'channel') return null;
  const said = sayerAt(rule, at.slice(0, -2));
  return said !== null && (said.sayer === 'operation' || said.sayer === 'reply') ? { reusable: said.reusable } : null;
}

/**
 * The parts the reference written at a place can name, the one it names
 * marked; null for a place that is no such reference.
 */
export function asyncApiNamedAt(reading: AsyncApiReading, at: readonly string[]): readonly SpecValuePart[] | null {
  const namer = channelNamer(reading.rule, at);
  if (namer === null) return null;
  const written = text(valueAt(reading.root, at));
  const named = written !== undefined && isLocalRef(written) ? reading.partAt(pointerSegments(written)) : undefined;
  const channels = namer.reusable ? [...reading.channels, ...reading.componentsOf('channels')] : reading.channels;
  return channels.map((channel) => {
    const address = text(own(reading.read(channel).value, 'address'));
    return {
      written: pointerOf(channel.path),
      name: channel.name,
      said: channel === named,
      ...(address !== undefined ? { detail: address } : {}),
    };
  });
}

/** A part a list can name, before the list says whether it does. */
interface Listable {
  path: readonly string[];
  name: string;
  outlineKey?: string;
}

function listable({ path, name, outlineKey }: AsyncApiPart): Listable {
  return { path, name, outlineKey };
}

/**
 * The parts the list written at a place can name, and whether the
 * format takes no other there; null for a place that is no such list.
 */
function listables(reading: AsyncApiReading, at: readonly string[]): { parts: Listable[]; alone: boolean } | null {
  const holder = at.slice(0, -1);
  const said = sayerAt(reading.rule, holder);
  if (said === null) return null;
  const { sayer, reusable } = said;
  const keyword = at[at.length - 1];
  // An operation its channel writes is of the messages it writes itself, and lists none.
  if (keyword === 'messages' && !reading.rule.inChannels && (sayer === 'operation' || sayer === 'reply')) {
    const channel = reading.follow(own(valueAt(reading.root, holder), 'channel'), [...holder, 'channel']);
    const parts = reading.messagesOf(channel).map((message): Listable => {
      const outlineKey = reading.partAt(message.path)?.outlineKey;
      return { ...message, ...(outlineKey !== undefined ? { outlineKey } : {}) };
    });
    return { parts, alone: true };
  }
  if (keyword === 'servers' && sayer === 'channel') {
    const servers = reusable ? [...reading.servers, ...reading.componentsOf('servers')] : reading.servers;
    return { parts: servers.map(listable), alone: !reusable };
  }
  if (keyword === 'traits' && (sayer === 'operation' || sayer === 'message')) {
    const traits = reading.componentsOf(sayer === 'operation' ? 'operationTraits' : 'messageTraits');
    return { parts: traits.map(listable), alone: false };
  }
  return null;
}

/** Whether a place is a list that names parts by their names, each item a word: the servers a channel is on. */
export function asyncApiNamesAt(rule: AsyncApiRule, at: readonly string[]): boolean {
  return at[at.length - 1] === ASYNCAPI_CHANNEL_SERVERS && asyncApiNamesServers(rule, at.slice(0, -1));
}

/**
 * What a list of names holds and can hold: the document's own servers,
 * each written as its name, the ones the list names marked; then the
 * words it holds that are the name of none, which the format rules out.
 */
function namedAt(reading: AsyncApiReading, at: readonly string[]): SpecValueList {
  const listed = list(valueAt(reading.root, at)).flatMap((entry) => (typeof entry === 'string' ? [entry] : []));
  const parts = reading.servers.map(
    ({ name, outlineKey }): SpecListPart => ({ written: name, name, outlineKey, said: listed.includes(name) }),
  );
  const strays = listed
    .filter((name) => !reading.servers.some((server) => server.name === name))
    .map((written) => ({ written, ruledOut: true }));
  return { parts, strays };
}

/**
 * What the list written at a place holds and can hold: the parts it can
 * name, the ones it names marked, then what else it lists; null for a
 * place that is no list of names.
 */
export function asyncApiListedAt(reading: AsyncApiReading, at: readonly string[]): SpecValueList | null {
  if (asyncApiNamesAt(reading.rule, at)) return namedAt(reading, at);
  const can = listables(reading, at);
  if (can === null) return null;
  const listed = list(valueAt(reading.root, at)).flatMap((entry) => refOf(entry) ?? []);
  const places = can.parts.map((part) => pointerOf(part.path));
  const placeOf = (ref: string) => (isLocalRef(ref) ? places.indexOf(pointerOf(pointerSegments(ref))) : -1);
  const parts = can.parts.map(
    ({ name, outlineKey }, index): SpecListPart => ({
      written: places[index],
      name,
      ...(outlineKey !== undefined ? { outlineKey } : {}),
      said: listed.some((ref) => placeOf(ref) === index),
    }),
  );
  const strays = listed
    .filter((ref) => placeOf(ref) === -1)
    .map((written) => ({ written, ruledOut: can.alone || isLocalRef(written) }));
  return { parts, strays };
}
