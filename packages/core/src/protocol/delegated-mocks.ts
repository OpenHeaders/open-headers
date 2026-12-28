/**
 * The DELEGATED mock family (the mocks plan — handed over at Start, one
 * runner, two ways in). A surface whose engine runs no mocks reads the
 * mock from its own copy of the workspace, resolves the values its
 * references name, and hands both to a place that runs it. The place
 * holds no workspace: everything it knows of one arrived in a frame,
 * and a frame's `workspaceId` is the gate's subject and the running
 * mock's key, never something the place reads.
 *
 * One type a call, so a read never waits behind a Start that waits on
 * a bind (a wire matches a reply to its request by type, in order).
 * The place answers each frame with the facts the context channels
 * answer (`./channels/mock.ts`), and tells its peers what changed with
 * the two frames below. Additive to the wire — the protocol integer
 * stays where it is.
 */

import * as v from 'valibot';
import { MockSchema } from '../schemas/mock';
import type { JsonValue } from '../types/common';
import type { Mock } from '../types/mock';
import { MAX_PORT } from '../utils/port';
import type {
  MockBindRefusalWire,
  MockCallDetailWire,
  MockCallRowWire,
  MockCallsChangedWire,
  MockCallViewWire,
  MockListStateWire,
  MockLogEventWire,
  MockSameness,
  RunningMockWire,
} from './channels/mock';

/** Start a mock from the handed mock and values, or start it again. */
export const DELEGATE_MOCK_START_CHANNEL = 'delegateMockStart';
/** Hand a running mock the mock and its values, whole. */
export const DELEGATE_MOCK_UPDATE_CHANNEL = 'delegateMockUpdate';
/** Hand a running mock the values alone. */
export const DELEGATE_MOCK_REFRESH_CHANNEL = 'delegateMockRefresh';
/** Hold the running mock against the handed mock and values. */
export const DELEGATE_MOCK_COMPARE_CHANNEL = 'delegateMockCompare';
/** Put a running mock's store back to its seed rows. */
export const DELEGATE_MOCK_CLEAR_CHANNEL = 'delegateMockClear';
/** Stop a mock. */
export const DELEGATE_MOCK_STOP_CHANNEL = 'delegateMockStop';
/** The mocks of one workspace that run at the place. */
export const DELEGATE_MOCK_LIST_CHANNEL = 'delegateMockList';
/** The calls a mock took after a number. */
export const DELEGATE_MOCK_CALLS_CHANNEL = 'delegateMockCalls';
/** One call opened. */
export const DELEGATE_MOCK_CALL_DETAIL_CHANNEL = 'delegateMockCallDetail';
/** A running mock's store. */
export const DELEGATE_MOCK_STATE_CHANNEL = 'delegateMockState';

/** The frames that start, change or stop a mock. */
export const DELEGATED_MOCK_WRITE_CHANNELS = [
  DELEGATE_MOCK_START_CHANNEL,
  DELEGATE_MOCK_UPDATE_CHANNEL,
  DELEGATE_MOCK_REFRESH_CHANNEL,
  DELEGATE_MOCK_COMPARE_CHANNEL,
  DELEGATE_MOCK_CLEAR_CHANNEL,
  DELEGATE_MOCK_STOP_CHANNEL,
] as const;

/** The frames that read what a place runs. */
export const DELEGATED_MOCK_READ_CHANNELS = [
  DELEGATE_MOCK_LIST_CHANNEL,
  DELEGATE_MOCK_CALLS_CHANNEL,
  DELEGATE_MOCK_CALL_DETAIL_CHANNEL,
  DELEGATE_MOCK_STATE_CHANNEL,
] as const;

export type DelegatedMockChannel =
  | (typeof DELEGATED_MOCK_WRITE_CHANNELS)[number]
  | (typeof DELEGATED_MOCK_READ_CHANNELS)[number];

const DELEGATED_MOCK_CHANNELS: ReadonlySet<string> = new Set([
  ...DELEGATED_MOCK_WRITE_CHANNELS,
  ...DELEGATED_MOCK_READ_CHANNELS,
]);

export function isDelegatedMockChannel(type: unknown): type is DelegatedMockChannel {
  return typeof type === 'string' && DELEGATED_MOCK_CHANNELS.has(type);
}

/** Refusal for a frame that names no workspace — the gate needs one. */
export const DELEGATED_MOCK_WORKSPACE_REQUIRED_MESSAGE = 'A delegated mock call must name its workspace.';

/** What runs at the place changed. Carries nothing: a peer reads the list again. */
export const DELEGATED_MOCKS_CHANGED_FRAME = 'delegatedMocksChanged';
/** A mock at the place took calls — the payload is a `MockCallsChangedWire`. */
export const DELEGATED_MOCK_CALLS_CHANGED_FRAME = 'delegatedMockCallsChanged';

/** The values a mock's references resolve to, by each reference's own text. */
export type DelegatedMockValues = Record<string, string>;

interface HandedMock {
  workspaceId: string;
  /** The mock as stored: every text holds its references unresolved. */
  mock: Mock;
  values: DelegatedMockValues;
}

interface RunningMockTarget {
  workspaceId: string;
  mockUid: string;
}

export type DelegatedMockFrame =
  /**
   * `port` starts it on another port this once; `0` lets the system
   * pick. `otherDevices` asks the place to answer the devices on its
   * network too.
   */
  | ({ type: typeof DELEGATE_MOCK_START_CHANNEL; port?: number; otherDevices?: boolean } & HandedMock)
  | ({ type: typeof DELEGATE_MOCK_UPDATE_CHANNEL } & HandedMock)
  | ({ type: typeof DELEGATE_MOCK_REFRESH_CHANNEL; values: DelegatedMockValues } & RunningMockTarget)
  | ({ type: typeof DELEGATE_MOCK_COMPARE_CHANNEL } & HandedMock)
  | ({ type: typeof DELEGATE_MOCK_CLEAR_CHANNEL } & RunningMockTarget)
  | ({ type: typeof DELEGATE_MOCK_STOP_CHANNEL } & RunningMockTarget)
  | { type: typeof DELEGATE_MOCK_LIST_CHANNEL; workspaceId: string }
  | ({ type: typeof DELEGATE_MOCK_CALLS_CHANNEL; afterSeq?: number } & RunningMockTarget)
  | ({ type: typeof DELEGATE_MOCK_CALL_DETAIL_CHANNEL; seq: number; view: MockCallViewWire } & RunningMockTarget)
  | ({ type: typeof DELEGATE_MOCK_STATE_CHANNEL } & RunningMockTarget);

const IdSchema = v.pipe(v.string(), v.minLength(1));
const ValuesSchema = v.record(v.string(), v.string());
const CountSchema = v.pipe(v.number(), v.integer(), v.minValue(0));

const handed = { workspaceId: IdSchema, mock: MockSchema, values: ValuesSchema };
const running = { workspaceId: IdSchema, mockUid: IdSchema };

const DelegatedMockFrameSchema = v.variant('type', [
  v.object({
    type: v.literal(DELEGATE_MOCK_START_CHANNEL),
    ...handed,
    port: v.optional(v.pipe(CountSchema, v.maxValue(MAX_PORT))),
    otherDevices: v.optional(v.boolean()),
  }),
  v.object({ type: v.literal(DELEGATE_MOCK_UPDATE_CHANNEL), ...handed }),
  v.object({ type: v.literal(DELEGATE_MOCK_REFRESH_CHANNEL), ...running, values: ValuesSchema }),
  v.object({ type: v.literal(DELEGATE_MOCK_COMPARE_CHANNEL), ...handed }),
  v.object({ type: v.literal(DELEGATE_MOCK_CLEAR_CHANNEL), ...running }),
  v.object({ type: v.literal(DELEGATE_MOCK_STOP_CHANNEL), ...running }),
  v.object({ type: v.literal(DELEGATE_MOCK_LIST_CHANNEL), workspaceId: IdSchema }),
  v.object({ type: v.literal(DELEGATE_MOCK_CALLS_CHANNEL), ...running, afterSeq: v.optional(CountSchema) }),
  v.object({
    type: v.literal(DELEGATE_MOCK_CALL_DETAIL_CHANNEL),
    ...running,
    seq: CountSchema,
    view: v.picklist(['masked', 'raw']),
  }),
  v.object({ type: v.literal(DELEGATE_MOCK_STATE_CHANNEL), ...running }),
]);

export type DelegatedMockFrameParse = { ok: true; frame: DelegatedMockFrame } | { ok: false; error: string };

/**
 * Hold an inbound frame — a peer's input — to its shape, the handed
 * mock to the mock's own schema. The first issue's path names what was
 * wrong.
 */
export function parseDelegatedMockFrame(message: Record<string, unknown>): DelegatedMockFrameParse {
  const parsed = v.safeParse(DelegatedMockFrameSchema, message);
  if (parsed.success) return { ok: true, frame: parsed.output };
  const issue = parsed.issues[0];
  const path = v.getDotPath(issue);
  return { ok: false, error: `Malformed delegated mock frame${path !== null ? ` at ${path}` : ''}: ${issue.message}` };
}

interface NotRunningAnswer {
  success: false;
  reason: 'not-running';
}

type DelegatedMockRiderAnswer = { success: true } | NotRunningAnswer;

/** What the place answers each frame with: its door's facts. */
export interface DelegatedMockAnswers {
  [DELEGATE_MOCK_START_CHANNEL]:
    | { success: true; port: number; addresses: string[]; address?: string }
    | { success: false; reason: 'bind-refused'; refusal: MockBindRefusalWire };
  [DELEGATE_MOCK_UPDATE_CHANNEL]: DelegatedMockRiderAnswer;
  [DELEGATE_MOCK_REFRESH_CHANNEL]: DelegatedMockRiderAnswer;
  [DELEGATE_MOCK_COMPARE_CHANNEL]: { success: true; mock: MockSameness; values: MockSameness } | NotRunningAnswer;
  [DELEGATE_MOCK_CLEAR_CHANNEL]: DelegatedMockRiderAnswer;
  [DELEGATE_MOCK_STOP_CHANNEL]: DelegatedMockRiderAnswer;
  [DELEGATE_MOCK_LIST_CHANNEL]: { mocks: RunningMockWire[] };
  [DELEGATE_MOCK_CALLS_CHANNEL]: { startedAt: number | null; calls: MockCallRowWire[]; events?: MockLogEventWire[] };
  [DELEGATE_MOCK_CALL_DETAIL_CHANNEL]: { detail: MockCallDetailWire | null };
  [DELEGATE_MOCK_STATE_CHANNEL]: { lists: MockListStateWire[] | null };
}

/** Said in the place's stead when its answer to a frame does not hold to the frame's shape. */
export const DELEGATED_MOCK_ANSWER_UNREADABLE_MESSAGE = 'The place answered in a shape this app does not read.';

const NotRunningSchema = v.object({ success: v.literal(false), reason: v.literal('not-running') });
const RiderAnswerSchema = v.variant('success', [v.object({ success: v.literal(true) }), NotRunningSchema]);
const SamenessSchema = v.picklist(['same', 'different']);
const PairSchema = v.object({ key: v.string(), value: v.string() });

const JsonValueSchema: v.GenericSchema<JsonValue> = v.lazy(() =>
  v.union([
    v.string(),
    v.number(),
    v.boolean(),
    v.null(),
    v.array(JsonValueSchema),
    v.record(v.string(), JsonValueSchema),
  ]),
);

const CallRowSchema = v.object({
  seq: v.number(),
  at: v.number(),
  method: v.string(),
  path: v.string(),
  status: v.number(),
  routeUid: v.nullable(v.string()),
  answerUid: v.nullable(v.string()),
  // Names of a shape this build does not read are passed by: they never refuse the call that carries them.
  headerNames: v.fallback(v.optional(v.array(v.string())), undefined),
});

/** A mock's whole address, where its place gives one. One of a shape this build does not read is passed by. */
const WholeAddressSchema = v.fallback(v.optional(v.string()), undefined);

const eventPlace = { at: v.number(), afterSeq: CountSchema };

const LogEventSchema = v.variant('kind', [
  v.object({ kind: v.literal('started'), port: v.number(), ...eventPlace }),
  v.object({ kind: v.literal('updated'), ...eventPlace }),
  v.object({ kind: v.literal('stopped'), ...eventPlace }),
]);

/**
 * A log's rows that are no call, each held to a kind this build knows.
 * A row of any other kind is passed by: a newer place's row never
 * refuses the calls beside it.
 */
const LogEventsSchema = v.pipe(
  v.array(v.unknown()),
  v.transform((rows): MockLogEventWire[] =>
    rows.flatMap((row) => {
      const parsed = v.safeParse(LogEventSchema, row);
      return parsed.success ? [parsed.output] : [];
    }),
  ),
);

const ANSWER_SCHEMAS: { [C in DelegatedMockChannel]: v.GenericSchema<unknown, DelegatedMockAnswers[C]> } = {
  [DELEGATE_MOCK_START_CHANNEL]: v.variant('success', [
    v.object({
      success: v.literal(true),
      port: v.number(),
      addresses: v.array(v.string()),
      address: WholeAddressSchema,
    }),
    v.object({
      success: v.literal(false),
      reason: v.literal('bind-refused'),
      refusal: v.object({
        reason: v.picklist(['port-in-use', 'port-not-allowed', 'bind-failed']),
        port: v.number(),
        heldBy: v.nullable(v.object({ workspaceId: v.string(), mockUid: v.string(), name: v.string() })),
        code: v.nullable(v.string()),
      }),
    }),
  ]),
  [DELEGATE_MOCK_UPDATE_CHANNEL]: RiderAnswerSchema,
  [DELEGATE_MOCK_REFRESH_CHANNEL]: RiderAnswerSchema,
  [DELEGATE_MOCK_COMPARE_CHANNEL]: v.variant('success', [
    v.object({ success: v.literal(true), mock: SamenessSchema, values: SamenessSchema }),
    NotRunningSchema,
  ]),
  [DELEGATE_MOCK_CLEAR_CHANNEL]: RiderAnswerSchema,
  [DELEGATE_MOCK_STOP_CHANNEL]: RiderAnswerSchema,
  [DELEGATE_MOCK_LIST_CHANNEL]: v.object({
    mocks: v.array(
      v.object({
        workspaceId: v.string(),
        mockUid: v.string(),
        name: v.string(),
        port: v.number(),
        addresses: v.array(v.string()),
        address: WholeAddressSchema,
        // A word of a shape this build does not read is passed by: the row stands without it.
        requiresKey: v.fallback(v.optional(v.boolean()), undefined),
        otherDevices: v.fallback(v.optional(v.boolean()), undefined),
        valuesBy: v.fallback(v.optional(v.object({ you: v.boolean(), name: v.optional(v.string()) })), undefined),
        startedAt: v.number(),
      }),
    ),
  }),
  [DELEGATE_MOCK_CALLS_CHANNEL]: v.object({
    startedAt: v.nullable(v.number()),
    calls: v.array(CallRowSchema),
    events: v.optional(LogEventsSchema),
  }),
  [DELEGATE_MOCK_CALL_DETAIL_CHANNEL]: v.object({
    detail: v.nullable(
      v.object({
        row: CallRowSchema,
        query: v.array(PairSchema),
        callHeaders: v.array(PairSchema),
        replyHeaders: v.array(PairSchema),
        bodies: v.nullable(
          v.object({ call: v.string(), callEncoding: v.optional(v.literal('base64')), reply: v.string() }),
        ),
      }),
    ),
  }),
  [DELEGATE_MOCK_STATE_CHANNEL]: v.object({
    lists: v.nullable(v.array(v.object({ routeUid: v.string(), rows: v.array(JsonValueSchema) }))),
  }),
};

/**
 * Hold a place's answer to one frame — a peer's input — to the frame's
 * shape; `null` when it does not hold. A field the shape does not have
 * is dropped.
 */
export function parseDelegatedMockAnswer<C extends DelegatedMockChannel>(
  channel: C,
  answer: unknown,
): DelegatedMockAnswers[C] | null {
  const parsed = v.safeParse(ANSWER_SCHEMAS[channel], answer);
  return parsed.success ? parsed.output : null;
}

const CallsChangedSchema = v.object({
  workspaceId: IdSchema,
  mockUid: IdSchema,
  startedAt: v.number(),
  latestSeq: CountSchema,
});

/** Hold the payload of a place's calls frame — a peer's input — to its shape; `null` when it does not hold. */
export function parseDelegatedMockCallsChanged(payload: unknown): MockCallsChangedWire | null {
  const parsed = v.safeParse(CallsChangedSchema, payload);
  return parsed.success ? parsed.output : null;
}
