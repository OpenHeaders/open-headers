/**
 * What crosses between the service worker and the offscreen document
 * about a send's scripts, over `chrome.runtime` messages.
 *
 * The rooms are the document's: it holds the sandboxed frame and the
 * threads. The worker hands a run over and waits for its result; the
 * run's `oh.*` calls come back to the worker, which answers each behind
 * its ledger. The `target` field is the discriminator, so the worker's
 * general message handler and the document each take their own.
 */

import type {
  HttpScriptExecution,
  ScriptExecutionResult,
  ScriptHostRequest,
  ScriptHostResponse,
} from '@openheaders/core/scripts';

/** The worker asks the document to run one script in a room of its own. Answered with the run's result. */
export interface RunInRoomMessage {
  target: 'offscreen';
  type: 'script.run';
  request: HttpScriptExecution;
}

/** The document asks the worker to answer one `oh.*` call of a run. Answered with a {@link RoomCallAnswer}. */
export interface RoomCallMessage {
  target: 'background';
  type: 'script.host-request';
  request: ScriptHostRequest;
}

/** The worker's answer to a call: its servicing's response, or no answer from a host that failed under the call. */
export type RoomCallAnswer = { answered: true; response: ScriptHostResponse } | { answered: false };

/** The document tells the worker of a fault on the host's side of a room's wall, for the worker's log. Not answered. */
export interface RoomFaultMessage {
  target: 'background';
  type: 'script.fault';
  detail: string;
}

function isRecord(value: unknown): value is object {
  return typeof value === 'object' && value !== null;
}

/** Whether what the document answered a run with is a result. */
export function isRunResult(answer: unknown): answer is ScriptExecutionResult {
  return (
    isRecord(answer) &&
    'executionId' in answer &&
    typeof answer.executionId === 'string' &&
    'succeeded' in answer &&
    typeof answer.succeeded === 'boolean' &&
    'assertions' in answer &&
    Array.isArray(answer.assertions) &&
    'consoleLog' in answer &&
    Array.isArray(answer.consoleLog)
  );
}

/** Whether what the worker answered a call with is an answer of its servicing. */
export function isAnsweredCall(answer: unknown): answer is Extract<RoomCallAnswer, { answered: true }> {
  return (
    isRecord(answer) &&
    'answered' in answer &&
    answer.answered === true &&
    'response' in answer &&
    isRecord(answer.response)
  );
}
