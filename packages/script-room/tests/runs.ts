/**
 * Runs and their hosts for the cases that go the whole road: a one-shot
 * run as a host builds it, and a host that notes every request it was
 * asked and every fault it was told of.
 */

import type { HttpScriptExecution, ScriptHostRequest, ScriptHostResponse } from '@openheaders/core/scripts';
import { narrowRoomLimits, type RoomLimits } from '../src/limits';
import { type RunHost, runOneShot } from '../src/one-shot-run';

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

/** A run after a hostile one finds nothing it left, and every built-in as the engine made it. */
export async function nextRunIsClean(): Promise<boolean> {
  const result = await runOneShot(
    makeOneShot(`console.log(typeof leftBehind, typeof ({}).polluted, JSON.stringify({ a: 1 }), [1, 2].push(3));`),
    notingRunHost().host,
  );
  return result.succeeded && logged(result).join() === 'undefined undefined {"a":1} 3';
}
