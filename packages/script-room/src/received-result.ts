/**
 * What a run hands back out of the room at its end, read as a
 * stranger's text: whether it succeeded, what it failed on, and what it
 * changed. Its console lines and its test results are not in it. Each
 * was said as it was made and is kept on the host's side
 * (`./run-keeper`), and a list a text carries all the same is a key
 * this reading does not name.
 *
 * The runner that writes a result shares its engine with the script it
 * ran, so nothing a result says is taken on trust. The text is refused
 * past the length a run may hand back before any of it is read; it is
 * then read through one schema — a value of another shape is no result
 * — and what it carries is bounded before a host holds it: so long a
 * name or a sentence, and no control character a surface that prints it
 * would act on.
 *
 * The schema reads SHAPE, not meaning: a mutation's method is a text
 * here, and whether it is a method a host will send stays the rule of
 * whoever applies the mutation, as it is today. A key the schema does
 * not name never reaches the host.
 *
 * Reading never throws. A text that is no result answers one sentence
 * that says where it stopped reading, built from the schema's own key
 * names and never from the text's values.
 */

import { RequestBodySchema } from '@openheaders/core/schemas';
import * as v from 'valibot';
import type { RoomLimits } from './limits';
import { MAX_MESSAGE_LENGTH, MAX_NAME_LENGTH, MAX_STACK_LENGTH } from './most-kept';
import type { RoomHandedBack } from './protocol';
import {
  AT_ITS_TOP,
  FiniteSchema,
  MessagePropertiesSchema,
  PayloadFormatSchema,
  QosSchema,
  RowsSchema,
  TextSchema,
  whereItStopped,
} from './stranger-shapes';
import { plainText } from './stranger-text';

const RequestMutationSchema = v.object({
  method: v.optional(TextSchema),
  url: v.optional(TextSchema),
  headers: v.optional(RowsSchema),
  params: v.optional(RowsSchema),
  body: v.optional(RequestBodySchema),
});

const WillSchema = v.object({
  topic: TextSchema,
  payloadBase64: TextSchema,
  qos: QosSchema,
  retain: v.boolean(),
});

const SubscriptionSchema = v.object({
  topicFilter: TextSchema,
  qos: QosSchema,
  noLocal: v.optional(v.boolean()),
  retainAsPublished: v.optional(v.boolean()),
  retainHandling: v.optional(v.picklist([0, 1, 2])),
  subscriptionId: v.optional(FiniteSchema),
  userProperties: v.optional(RowsSchema),
});

const SessionMutationSchema = v.variant('kind', [
  v.object({
    kind: v.literal('ws-connect'),
    url: v.optional(TextSchema),
    headers: v.optional(RowsSchema),
    params: v.optional(RowsSchema),
    subprotocols: v.optional(v.array(TextSchema)),
  }),
  v.object({
    kind: v.literal('ws-send'),
    text: v.optional(TextSchema),
    eventName: v.optional(TextSchema),
    drop: v.optional(v.literal(true)),
  }),
  v.object({
    kind: v.literal('mqtt-connect'),
    clientId: v.optional(TextSchema),
    username: v.optional(TextSchema),
    password: v.optional(TextSchema),
    will: v.optional(v.nullable(WillSchema)),
    subscriptions: v.optional(v.array(SubscriptionSchema)),
    userProperties: v.optional(RowsSchema),
  }),
  v.object({
    kind: v.literal('mqtt-publish'),
    topic: v.optional(TextSchema),
    payload: v.optional(TextSchema),
    format: v.optional(PayloadFormatSchema),
    qos: v.optional(QosSchema),
    retain: v.optional(v.boolean()),
    properties: v.optional(MessagePropertiesSchema),
    drop: v.optional(v.literal(true)),
  }),
  v.object({
    kind: v.literal('grpc-invoke'),
    metadata: v.optional(RowsSchema),
    messageText: v.optional(TextSchema),
  }),
]);

const ResultSchema = v.object({
  succeeded: v.boolean(),
  error: v.optional(v.object({ name: TextSchema, message: TextSchema, stack: v.optional(TextSchema) })),
  mutation: v.optional(RequestMutationSchema),
  sessionMutation: v.optional(SessionMutationSchema),
});

export type ReceivedRoomResult = { ok: true; result: RoomHandedBack } | { ok: false; error: string };

function refused(error: string): ReceivedRoomResult {
  return { ok: false, error };
}

/** What a result past the length a run may hand back is refused with, wherever it was measured. */
export function resultTooLong(mostChars: number): string {
  return `the script's result is longer than a run may hand back (${mostChars} characters)`;
}

/** What a text, or a saying, that cannot be read at all is refused with. */
export const RESULT_CANNOT_BE_READ = "the script's result cannot be read";

/** What a value of another shape is refused with, wherever it was read: `where` is where the reading stopped. */
export function notAResult(where: string): string {
  return `the script's result is not a result (${where})`;
}

/** The text one run handed back at its end, read as its result without the two lists. */
export function readRoomResult(text: string, limits: Pick<RoomLimits, 'resultChars'>): ReceivedRoomResult {
  if (text.length > limits.resultChars) return refused(resultTooLong(limits.resultChars));
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return refused(RESULT_CANNOT_BE_READ);
  }
  if (typeof raw !== 'object' || raw === null) return refused(notAResult(AT_ITS_TOP));

  const read = v.safeParse(ResultSchema, raw);
  if (!read.success) return refused(notAResult(whereItStopped(read.issues[0])));

  const { error, mutation, sessionMutation } = read.output;
  const result: RoomHandedBack = {
    // A result that carries an error did not succeed, whatever it says.
    succeeded: read.output.succeeded && error === undefined,
    ...(error === undefined
      ? {}
      : {
          error: {
            name: plainText(error.name, MAX_NAME_LENGTH),
            message: plainText(error.message, MAX_MESSAGE_LENGTH),
            ...(error.stack === undefined ? {} : { stack: plainText(error.stack, MAX_STACK_LENGTH) }),
          },
        }),
    ...(mutation === undefined ? {} : { mutation }),
    ...(sessionMutation === undefined ? {} : { sessionMutation }),
  };
  return { ok: true, result };
}
