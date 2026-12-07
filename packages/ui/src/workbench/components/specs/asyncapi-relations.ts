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
 */

import type { AsyncApiReading } from './asyncapi-reading';
import { isLocalRef, own, pointerOf, pointerSegments, text, valueAt } from './spec-doc-values';
import type { SpecValuePart } from './spec-value-shapes';

const REUSABLE = 'components';

/**
 * Whether a place is the reference by which an operation or a reply
 * says its channel, and whether what says it is written among the
 * reusable parts; null for any other place.
 */
function channelNamer(at: readonly string[]): { reusable: boolean } | null {
  if (at[at.length - 1] !== '$ref' || at[at.length - 2] !== 'channel') return null;
  const reusable = at[0] === REUSABLE;
  const holder = at.slice(reusable ? 1 : 0, -2);
  const [section, , inner] = holder;
  const operation = section === 'operations' && (holder.length === 2 || (holder.length === 3 && inner === 'reply'));
  const reply = reusable && section === 'replies' && holder.length === 2;
  return operation || reply ? { reusable } : null;
}

/**
 * The parts the reference written at a place can name, the one it names
 * marked; null for a place that is no such reference.
 */
export function asyncApiNamedAt(reading: AsyncApiReading, at: readonly string[]): readonly SpecValuePart[] | null {
  const namer = channelNamer(at);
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
