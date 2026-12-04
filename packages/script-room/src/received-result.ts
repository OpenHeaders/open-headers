/**
 * What a run hands back out of the room, read as a stranger's text.
 *
 * The runner that writes a result shares its engine with the script it
 * ran, so nothing a result says is taken on trust. The text is refused
 * past the length a run may hand back before any of it is read; it is
 * then read through one schema — a value of another shape is no result
 * — and what it carries is bounded before a host holds it: so many
 * assertions, so many console lines, so long a name or a sentence, and
 * no control character a surface that prints it would act on. What is
 * past the most of a list is counted and not kept, and how many of the
 * test results among it had not passed is counted too: the count is the
 * reader's to say (`./left-out`).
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
import type { LeftOut, MostKept } from './left-out';
import type { RoomLimits } from './limits';
import type { RoomResult } from './protocol';
import {
  FiniteSchema,
  MessagePropertiesSchema,
  PayloadFormatSchema,
  QosSchema,
  RowsSchema,
  TextSchema,
  whereItStopped,
} from './stranger-shapes';
import { plainText } from './stranger-text';

/** The most assertions and console lines one result brings to a host; the rest are counted, not kept. */
export const MAX_ASSERTIONS = 1000;
export const MAX_CONSOLE_LINES = 1000;
export const MOST_KEPT: MostKept = { assertions: MAX_ASSERTIONS, consoleLines: MAX_CONSOLE_LINES };
/** The most arguments one console line keeps, and the longest one. */
export const MAX_CONSOLE_ARGS = 32;
export const MAX_CONSOLE_ARG_LENGTH = 10_000;
export const MAX_NAME_LENGTH = 200;
export const MAX_MESSAGE_LENGTH = 2000;
export const MAX_STACK_LENGTH = 4000;

const ElapsedSchema = v.pipe(v.number(), v.finite(), v.minValue(0));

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
  assertions: v.array(
    v.object({
      name: TextSchema,
      passed: v.boolean(),
      message: v.optional(TextSchema),
      durationMs: v.optional(ElapsedSchema),
    }),
  ),
  consoleLog: v.array(
    v.object({
      level: v.picklist(['log', 'warn', 'error', 'info', 'debug']),
      args: v.array(TextSchema),
      timeMs: ElapsedSchema,
    }),
  ),
});

export type ReceivedRoomResult =
  | {
      ok: true;
      result: RoomResult;
      /** Assertions and console lines past the most a host holds, counted and not kept. */
      leftOut: LeftOut;
    }
  | { ok: false; error: string };

function refused(error: string): ReceivedRoomResult {
  return { ok: false, error };
}

/** What a result past the length a run may hand back is refused with, wherever it was measured. */
export function resultTooLong(mostChars: number): string {
  return `the script's result is longer than a run may hand back (${mostChars} characters)`;
}

/** One list of a raw result, cut to the most a host holds before any of it is read. */
function cutList(data: object, key: 'assertions' | 'consoleLog', most: number): { data: object; leftOut: unknown[] } {
  const list: unknown = Reflect.get(data, key);
  if (!Array.isArray(list) || list.length <= most) return { data, leftOut: [] };
  return { data: { ...data, [key]: list.slice(0, most) }, leftOut: list.slice(most) };
}

/** Whether a test result that was not kept, and so was read by no schema, says it passed. Anything else did not. */
function saysItPassed(assertion: unknown): boolean {
  return typeof assertion === 'object' && assertion !== null && Reflect.get(assertion, 'passed') === true;
}

/** The text one run handed back, read as its result. */
export function readRoomResult(text: string, limits: Pick<RoomLimits, 'resultChars'>): ReceivedRoomResult {
  if (text.length > limits.resultChars) return refused(resultTooLong(limits.resultChars));
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return refused("the script's result cannot be read");
  }
  if (typeof raw !== 'object' || raw === null) return refused("the script's result is not a result (at its top)");

  const assertions = cutList(raw, 'assertions', MAX_ASSERTIONS);
  const consoleLines = cutList(assertions.data, 'consoleLog', MAX_CONSOLE_LINES);
  const read = v.safeParse(ResultSchema, consoleLines.data);
  if (!read.success) return refused(`the script's result is not a result (${whereItStopped(read.issues[0])})`);

  const { error, mutation, sessionMutation } = read.output;
  const result: RoomResult = {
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
    assertions: read.output.assertions.map((assertion) => ({
      name: plainText(assertion.name, MAX_NAME_LENGTH),
      passed: assertion.passed,
      ...(assertion.message === undefined ? {} : { message: plainText(assertion.message, MAX_MESSAGE_LENGTH) }),
      ...(assertion.durationMs === undefined ? {} : { durationMs: assertion.durationMs }),
    })),
    consoleLog: read.output.consoleLog.map((line) => ({
      level: line.level,
      args: line.args.slice(0, MAX_CONSOLE_ARGS).map((arg) => plainText(arg, MAX_CONSOLE_ARG_LENGTH)),
      timeMs: line.timeMs,
    })),
  };
  return {
    ok: true,
    result,
    leftOut: {
      assertions: assertions.leftOut.length,
      failedAssertions: assertions.leftOut.filter((assertion) => !saysItPassed(assertion)).length,
      consoleLines: consoleLines.leftOut.length,
    },
  };
}
