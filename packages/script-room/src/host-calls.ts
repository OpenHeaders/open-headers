/**
 * The host's side of a script's calls — the one road out of the room,
 * and what the host holds to on it:
 *
 *   • whose call it is, is the host's own word. A call is made under
 *     the run whose turn it is in the room, as the host named it when
 *     that run began: the run's id, the id of each of its calls and the
 *     live session it belongs to are stated here and never read from
 *     the call's text — a script cannot speak as another run, nor write
 *     into another session;
 *   • a call is a stranger's text. The runner that writes it shares its
 *     engine with the script, and the script can reach this road
 *     itself. The text is read through one schema — a text of another
 *     shape is no call, and a key the schema does not name never
 *     reaches the host;
 *   • a run makes so many calls and no more (`./limits`): the ones past
 *     that are refused here, before the host does any work for them.
 *
 * A call refused here, and one the host's own answerer refuses, is
 * answered: the script reads why in one sentence. A host that FAILS —
 * its answerer threw, or its answer cannot be written as text — is not
 * answered from here at all: the wall tells the script its one fixed
 * sentence (`./engine/text-wall`), and none of the host's words cross.
 */

import { RequestBodySchema } from '@openheaders/core/schemas';
import type { ScriptHostRequest, ScriptHostResponse } from '@openheaders/core/scripts';
import * as v from 'valibot';
import type { HostFunctions } from './engine/text-wall';
import type { RoomLimits } from './limits';
import { HOST_CALL_FUNCTION, type RoomHostAnswer, type RoomHostCall } from './protocol';
import { MAX_MESSAGE_LENGTH } from './received-result';
import {
  MessagePropertiesSchema,
  PayloadFormatSchema,
  QosSchema,
  RowsSchema,
  TextSchema,
  whereItStopped,
} from './stranger-shapes';
import { plainText } from './stranger-text';

const CallSchema = v.variant('op', [
  v.object({ op: v.literal('variables.get'), name: TextSchema }),
  v.object({ op: v.literal('variables.set'), name: TextSchema, value: TextSchema }),
  v.object({ op: v.literal('vault.get'), ref: TextSchema }),
  v.object({
    op: v.literal('sendRequest'),
    request: v.object({
      method: TextSchema,
      url: TextSchema,
      headers: RowsSchema,
      params: RowsSchema,
      pathParams: RowsSchema,
      body: RequestBodySchema,
    }),
  }),
  v.object({
    op: v.literal('session.send'),
    messageText: TextSchema,
    socketio: v.optional(v.object({ eventName: TextSchema, expectAck: v.boolean() })),
    binary: v.optional(v.object({ encoding: v.picklist(['base64', 'hex']) })),
  }),
  v.object({
    op: v.literal('session.publish'),
    message: v.object({
      topic: TextSchema,
      payload: TextSchema,
      format: v.optional(PayloadFormatSchema),
      qos: v.optional(QosSchema),
      retain: v.optional(v.boolean()),
      properties: v.optional(MessagePropertiesSchema),
    }),
  }),
]);

/** The run of the host's whose calls these are — both facts the host's own. */
export interface CallingRun {
  /** The id the host started the run under. */
  executionId: string;
  /** The live session the run is a hook of, when it is one. */
  sessionId?: string;
}

/** Answers one `oh.*` request: the host's own servicing, behind its ledger. */
export type HostAnswerer = (request: ScriptHostRequest) => Promise<ScriptHostResponse>;

export interface HostCalls {
  /** What a room is opened with: the one function a script reaches its host by. */
  functions: HostFunctions;
  /** A run takes its turn in the room: every call from now on is its own, counted from none. */
  runBegins(run: CallingRun): void;
}

export const NO_RUN_REFUSAL = 'a call to the host is answered only while a script runs';
export const NOT_A_SESSION_REFUSAL = 'only a hook of a live session can write into its session';
export const UNREADABLE_CALL_REFUSAL = 'this call to the host cannot be read';

export function tooManyCallsRefusal(most: number): string {
  return `a script may call its host ${most} times in one run, and this one has`;
}

function refused(error: string): RoomHostAnswer {
  return { ok: false, error };
}

type ReadCall = { read: true; call: RoomHostCall } | { read: false; why: string };

/** A call's text, read as a call. Never throws. */
function readCall(text: string): ReadCall {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { read: false, why: UNREADABLE_CALL_REFUSAL };
  }
  const parsed = v.safeParse(CallSchema, raw);
  if (!parsed.success) {
    return { read: false, why: `this is not a call the host knows (${whereItStopped(parsed.issues[0])})` };
  }
  return { read: true, call: parsed.output };
}

/** The request the host answers: the call, with the three facts that are the host's. Nothing for a session's call from no session. */
function requestOf(call: RoomHostCall, run: CallingRun, rpcId: string): ScriptHostRequest | undefined {
  const ids = { executionId: run.executionId, rpcId };
  switch (call.op) {
    case 'session.send':
      return run.sessionId === undefined ? undefined : { ...call, ...ids, sessionId: run.sessionId };
    case 'session.publish':
      return run.sessionId === undefined ? undefined : { ...call, ...ids, sessionId: run.sessionId };
    default:
      return { ...call, ...ids };
  }
}

/** A refusal of the host's answerer crosses with its sentence, cut and made plain. */
function answerOf(response: ScriptHostResponse): RoomHostAnswer {
  return response.ok ? { ok: true, value: response.value } : refused(plainText(response.error, MAX_MESSAGE_LENGTH));
}

/**
 * The host's side of the calls of one room. `answer` is asked only for a
 * call that was read, in its run's count, and under a run that began.
 */
export function hostCalls(answer: HostAnswerer, limits: Pick<RoomLimits, 'hostCalls'>): HostCalls {
  let run: CallingRun | undefined;
  let made = 0;

  async function answerTo(text: string): Promise<RoomHostAnswer> {
    if (run === undefined) return refused(NO_RUN_REFUSAL);
    if (made >= limits.hostCalls) return refused(tooManyCallsRefusal(limits.hostCalls));
    made += 1;

    const reading = readCall(text);
    if (!reading.read) return refused(reading.why);
    const request = requestOf(reading.call, run, `${run.executionId}:${made}`);
    if (request === undefined) return refused(NOT_A_SESSION_REFUSAL);
    return answerOf(await answer(request));
  }

  return {
    functions: {
      // A throw in here is a rejection, which the wall turns into its one sentence.
      [HOST_CALL_FUNCTION]: async (text) => JSON.stringify(await answerTo(text)),
    },
    runBegins(next) {
      run = next;
      made = 0;
    },
  };
}
