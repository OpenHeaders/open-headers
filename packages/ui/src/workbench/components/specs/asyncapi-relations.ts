/**
 * AsyncAPI's relations — the places of an AsyncAPI 3 document that say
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
 * A text a page writes nothing into (`asyncapi-rule`) is asked nothing
 * here: its places name their parts its own way.
 */

import type { AsyncApiPart, AsyncApiReading } from './asyncapi-reading';
import { asyncApiPageWrites } from './asyncapi-rule';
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
function sayerAt(at: readonly string[]): { sayer: Sayer; reusable: boolean } | null {
  const reusable = at[0] === REUSABLE;
  const [section, name, inner, innerName, ...deeper] = reusable ? at.slice(1) : at;
  if (name === undefined || deeper.length > 0) return null;
  const sayer = sayerOf(reusable, section, inner, innerName);
  return sayer === null ? null : { sayer, reusable };
}

/**
 * Whether a place is the reference by which an operation or a reply
 * says its channel, and whether what says it is written among the
 * reusable parts; null for any other place.
 */
function channelNamer(at: readonly string[]): { reusable: boolean } | null {
  if (at[at.length - 1] !== '$ref' || at[at.length - 2] !== 'channel') return null;
  const said = sayerAt(at.slice(0, -2));
  return said !== null && (said.sayer === 'operation' || said.sayer === 'reply') ? { reusable: said.reusable } : null;
}

/**
 * The parts the reference written at a place can name, the one it names
 * marked; null for a place that is no such reference.
 */
export function asyncApiNamedAt(reading: AsyncApiReading, at: readonly string[]): readonly SpecValuePart[] | null {
  const namer = asyncApiPageWrites(reading.rule) ? channelNamer(at) : null;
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
  const said = sayerAt(holder);
  if (said === null) return null;
  const { sayer, reusable } = said;
  const keyword = at[at.length - 1];
  if (keyword === 'messages' && (sayer === 'operation' || sayer === 'reply')) {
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

/**
 * What the list written at a place holds and can hold: the parts it can
 * name, the ones it names marked, then what else it lists; null for a
 * place that is no list of names.
 */
export function asyncApiListedAt(reading: AsyncApiReading, at: readonly string[]): SpecValueList | null {
  const can = asyncApiPageWrites(reading.rule) ? listables(reading, at) : null;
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
