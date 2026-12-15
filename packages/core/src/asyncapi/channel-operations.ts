/**
 * The operations a channel writes itself, in a text whose channels do
 * (`AsyncApiRule.inChannels`): where each is written, what it goes by,
 * and where it writes the messages it is of.
 *
 * A channel writes an operation under the word for its direction:
 * `publish` for what a client sends to the channel, `subscribe` for
 * what arrives from it. The operation goes by the `operationId` it
 * says, and by its word and its channel where it says none.
 *
 * A channel writes one operation under each word at most, so it has
 * room for the words it does not write yet, the one for what a client
 * sends first.
 *
 * Such an operation writes its message itself, under `message`: one,
 * or a list of them under `oneOf`. A message goes by the name it says,
 * by the reusable message it names where it is a reference, and by its
 * channel where it is neither.
 *
 * Said in keys and names, for the reader of a text's syntax and the
 * reader of what the text says alike.
 */

import type { AsyncApiRule } from './rule';
import type { AsyncApiOperationAction } from './types';

/** The word a channel writes an operation under. */
export type AsyncApiChannelOperationKey = 'publish' | 'subscribe';

export interface AsyncApiChannelOperation {
  readonly key: AsyncApiChannelOperationKey;
  /** The direction the word says. */
  readonly action: AsyncApiOperationAction;
}

const WORDS: readonly AsyncApiChannelOperation[] = [
  { key: 'publish', action: 'send' },
  { key: 'subscribe', action: 'receive' },
];

/** The key such an operation says the name it goes by under. */
export const ASYNCAPI_OPERATION_ID = 'operationId';
/** The key such an operation writes its message under. */
export const ASYNCAPI_OPERATION_MESSAGE = 'message';
/** The key a message that is one of several lists them under. */
export const ASYNCAPI_MESSAGE_CHOICE = 'oneOf';

/** The operation a channel writes under a key, by a text's rule; null for a key that is no operation's. */
export function asyncApiChannelOperation(rule: AsyncApiRule, key: string): AsyncApiChannelOperation | null {
  return rule.inChannels ? (WORDS.find((word) => word.key === key) ?? null) : null;
}

/** The operations a channel writes itself, in the order it writes them; `written` is the channel's own keys. */
export function asyncApiChannelOperations(rule: AsyncApiRule, written: readonly string[]): AsyncApiChannelOperation[] {
  return written.flatMap((key) => asyncApiChannelOperation(rule, key) ?? []);
}

/**
 * The operation a channel has room for, by a text's rule: the first of
 * the words it does not write yet; `written` is the channel's own keys.
 * Null for a channel that writes both, and in a text whose channels
 * write none.
 */
export function asyncApiChannelOperationRoom(
  rule: AsyncApiRule,
  written: readonly string[],
): AsyncApiChannelOperation | null {
  if (!rule.inChannels) return null;
  return WORDS.find((word) => !written.includes(word.key)) ?? null;
}

/** The keys of a channel its operations are written under, by a text's rule. */
export function asyncApiChannelOperationKeys(rule: AsyncApiRule): readonly string[] {
  return rule.inChannels ? WORDS.map((word) => word.key) : [];
}

/** The name an operation a channel writes goes by; `said` is its `operationId`, null where it says none. */
export function asyncApiChannelOperationName(
  key: AsyncApiChannelOperationKey,
  channel: string,
  said: string | null,
): string {
  return said ?? `${key}:${channel}`;
}

/**
 * The names that lead from such an operation to each message it is of;
 * `listed` is how many its message lists under `oneOf`, null where it
 * writes one message.
 */
export function asyncApiOperationMessageSteps(listed: number | null): string[][] {
  if (listed === null) return [[ASYNCAPI_OPERATION_MESSAGE]];
  return Array.from({ length: listed }, (_, index) => [
    ASYNCAPI_OPERATION_MESSAGE,
    ASYNCAPI_MESSAGE_CHOICE,
    String(index),
  ]);
}

/**
 * The name a message such an operation writes goes by; `named` is the
 * name it says or the reusable message it names, null where it does
 * neither; `index` is its place among the `count` its operation is of.
 */
export function asyncApiOperationMessageName(
  channel: string,
  named: string | null,
  index: number,
  count: number,
): string {
  return named ?? `${channel}.message${count > 1 ? `[${index}]` : ''}`;
}
