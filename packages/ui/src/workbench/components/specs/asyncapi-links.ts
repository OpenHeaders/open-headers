/**
 * A part of an AsyncAPI document as a name that leads to it — said
 * once, for the card that names a part and the page that lists one.
 *
 * An operation's direction and the channel it is on go by where the
 * text writes its operations (`asyncapi-reading`): one a channel writes
 * itself says its direction by the word it is written under and is on
 * that channel; one of a section of its own says its direction itself
 * and names its channel by a reference. One a channel writes can be
 * written under the other word while its channel writes none there.
 */

import {
  type AsyncApiOperationAction,
  asyncApiChannelOperationRoom,
  asyncApiOperationWrittenAt,
} from '@openheaders/core/asyncapi';
import type { AsyncApiPart, AsyncApiReading } from './asyncapi-reading';
import type { SpecCardLink } from './spec-card-shapes';
import { isLocalRef, isRecord, own, pointerSegments, refOf, text, valueAt } from './spec-doc-values';

/** The channel of the document's own an operation is on; undefined where it names none the text holds. */
export function channelOf(reading: AsyncApiReading, operation: AsyncApiPart): AsyncApiPart | undefined {
  if (operation.under !== undefined) return operation.under;
  const ref = refOf(own(reading.read(operation).value, 'channel'));
  return ref !== undefined && isLocalRef(ref) ? reading.partAt(pointerSegments(ref)) : undefined;
}

/** The operations that are on a channel. */
export function operationsOn(reading: AsyncApiReading, channel: AsyncApiPart): AsyncApiPart[] {
  return reading.operations.filter((operation) => channelOf(reading, operation) === channel);
}

/** Where a channel is reached: the address it says, or the one it is written under. */
export function addressOf(reading: AsyncApiReading, channel: AsyncApiPart): string | undefined {
  if (!reading.rule.inChannels) return text(own(reading.read(channel).value, 'address'));
  // A reusable channel is written under a name: it says no address until a document's own names it.
  return channel.path[0] === 'channels' ? channel.name : undefined;
}

function saidAction(value: unknown): AsyncApiOperationAction | undefined {
  const action = own(value, 'action');
  return action === 'send' || action === 'receive' ? action : undefined;
}

/** An operation's direction: the one its word says, or the one it says itself. */
export function actionOf(reading: AsyncApiReading, operation: AsyncApiPart): AsyncApiOperationAction | undefined {
  return operation.written?.action ?? saidAction(reading.read(operation).value);
}

/**
 * The word the operation written at a place can be written under in
 * place of its own: the one its channel has room for. Null for a place
 * that holds no operation a channel writes, and where its channel
 * writes one under each word.
 */
export function turnAt(reading: AsyncApiReading, at: readonly string[]): string | null {
  if (asyncApiOperationWrittenAt(reading.rule, at) === null) return null;
  const channel = valueAt(reading.root, at.slice(0, -1));
  return isRecord(channel) ? (asyncApiChannelOperationRoom(reading.rule, Object.keys(channel))?.key ?? null) : null;
}

export function operationLink(reading: AsyncApiReading, part: AsyncApiPart, detail: string | undefined): SpecCardLink {
  const action = actionOf(reading, part);
  return {
    label: part.name,
    outlineKey: part.outlineKey,
    ...(action !== undefined ? { action } : {}),
    ...(detail !== undefined ? { detail } : {}),
  };
}
