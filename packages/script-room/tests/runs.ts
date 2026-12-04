/**
 * Runs and their hosts for the cases that go the whole road: a one-shot
 * run and a live session's hook as a host builds them, and a host that
 * notes every request it was asked and every fault it was told of.
 */

import type {
  HttpScriptExecution,
  ScriptHostRequest,
  ScriptHostResponse,
  SessionScriptExecution,
} from '@openheaders/core/scripts';
import { narrowRoomLimits, type RoomLimits } from '../src/limits';
import { type RunHost, runOneShot } from '../src/one-shot-run';
import type { SessionRuns } from '../src/session-runs';

export const MIB = 1024 * 1024;

/** The id every case's run is started under, unless it says otherwise. */
export const RUN_ID = 'exec-7';

export function makeOneShot(source: string, overrides: Partial<HttpScriptExecution> = {}): HttpScriptExecution {
  return {
    executionId: RUN_ID,
    kind: 'pre-request',
    source,
    request: {
      method: 'GET',
      url: 'https://api.openheaders.io/v1/ping',
      headers: [],
      params: [],
      pathParams: [],
      body: { type: 'none' },
    },
    ...overrides,
  };
}

/** The live session every case's hooks belong to, unless it says otherwise. */
export const SESSION_ID = 'send-3';

/** One hook of a live session as a host builds it: an On message hook of a WebSocket session, unless the case says otherwise. */
export function makeHook(source: string, overrides: Partial<SessionScriptExecution> = {}): SessionScriptExecution {
  return {
    executionId: RUN_ID,
    kind: 'ws-on-message',
    source,
    sessionId: SESSION_ID,
    hook: {
      kind: 'ws-on-message',
      message: { direction: 'down', text: 'ping', dataBase64: 'cGluZw==', binary: false, index: 0 },
    },
    ...overrides,
  };
}

type Answer = (request: ScriptHostRequest) => Promise<ScriptHostResponse> | ScriptHostResponse;

/** An answer of the host's: the value, under the ids of the request it answers. */
export function answered(request: ScriptHostRequest, value: unknown): ScriptHostResponse {
  return { executionId: request.executionId, rpcId: request.rpcId, ok: true, value };
}

export interface NotingRunHost {
  host: RunHost;
  /** Every request the host was asked, in order. */
  asked: ScriptHostRequest[];
  /** Every fault the host was told of, in order. */
  faults: string[];
}

/** A host that answers every request with its op, unless the case says otherwise. */
export function notingRunHost(
  narrowing: Partial<RoomLimits> = {},
  answer: Answer = (request) => answered(request, `answered ${request.op}`),
): NotingRunHost {
  const asked: ScriptHostRequest[] = [];
  const faults: string[] = [];
  return {
    asked,
    faults,
    host: {
      async answer(request) {
        asked.push(request);
        return answer(request);
      },
      limits: narrowRoomLimits({ memoryBytes: 32 * MIB, ...narrowing }),
      noteFault(detail) {
        faults.push(detail);
      },
    },
  };
}

/** What a result's console lines say, a line each. */
export function logged(result: { consoleLog: Array<{ args: string[] }> }): string[] {
  return result.consoleLog.map((line) => line.args.join(' '));
}

/** What a run logs in a room nothing was left in, with every built-in as the engine made it. */
const CLEAN_SOURCE = `console.log(typeof leftBehind, typeof ({}).polluted, JSON.stringify({ a: 1 }), [1, 2].push(3));`;
const CLEAN_LINE = 'undefined undefined {"a":1} 3';

/** A run after a hostile one finds nothing it left, and every built-in as the engine made it. */
export async function nextRunIsClean(): Promise<boolean> {
  const result = await runOneShot(makeOneShot(CLEAN_SOURCE), notingRunHost().host);
  return result.succeeded && logged(result).join() === CLEAN_LINE;
}

/** Another live session of the same host finds nothing a hostile one left, and its own session empty. */
export async function anotherSessionIsClean(runs: SessionRuns): Promise<boolean> {
  const sessionId = 'the-session-of-someone-else';
  const result = await runs.run(
    makeHook(`${CLEAN_SOURCE} console.log(Object.keys(oh.session).length);`, { sessionId }),
  );
  runs.end(sessionId);
  return result.succeeded && logged(result).join() === `${CLEAN_LINE},0`;
}
