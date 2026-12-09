/**
 * The desktop app's Safe runs, composed: the room unit's threaded runs
 * over the window's link, with the window a case holds by hand and
 * speaks for as its page would. No window, no worker and no engine is
 * started here.
 */

import type { HttpScriptExecution, ScriptExecutionResult, ScriptHostRequest } from '@openheaders/core/scripts';
import type { RoomRuns } from '@openheaders/oracle-host-node/daemon';
import { FRAME_LISTENS, type FromFrame, type ToFrame } from '@openheaders/script-room/browser/frame-link';
import { ROOM_LIMITS } from '@openheaders/script-room/limits';
import { ROOM_FAILED } from '@openheaders/script-room/run-result';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RoomWindowEvents } from '@/main/script-sandbox/room-window-link';
import { safeRoomRuns } from '@/main/script-sandbox/safe-room-runs';

const warned = vi.hoisted(() => vi.fn());

vi.mock('@/main/bootstrap/logger', () => ({
  createLogger: () => ({ info: vi.fn(), warn: warned, error: vi.fn(), debug: vi.fn() }),
}));

interface HandWindow {
  events: RoomWindowEvents;
  posted: ToFrame[];
  closed: boolean;
}

function makeRun(executionId: string): HttpScriptExecution {
  return {
    executionId,
    kind: 'pre-request',
    source: "console.log('in the room');",
    request: {
      method: 'GET',
      url: 'https://api.openheaders.io/v1/ping',
      headers: [],
      params: [],
      pathParams: [],
      body: { type: 'none' },
    },
  };
}

function resultOf(executionId: string): ScriptExecutionResult {
  return { executionId, succeeded: true, assertions: [], consoleLog: [], durationMs: 3 };
}

const said = (thread: number, message: Extract<FromFrame, { kind: 'said' }>['message']): FromFrame => ({
  thread,
  kind: 'said',
  message,
});

let runs: RoomRuns | undefined;

function rig(answer = vi.fn()): { runs: RoomRuns; windows: HandWindow[] } {
  const windows: HandWindow[] = [];
  const opened = safeRoomRuns(answer, (events) => {
    const made: HandWindow = { events, posted: [], closed: false };
    windows.push(made);
    return {
      post: (message) => made.posted.push(message),
      close() {
        made.closed = true;
      },
    };
  });
  runs = opened;
  return { runs: opened, windows };
}

/** The window made for the first script, its page listening and its first thread ready. */
async function firstThreadReady(windows: HandWindow[]): Promise<HandWindow> {
  await vi.waitFor(() => expect(windows).toHaveLength(1));
  const [made] = windows;
  made.events.heard(FRAME_LISTENS);
  made.events.heard(said(1, { kind: 'ready' }));
  await vi.waitFor(() => expect(made.posted).toHaveLength(2));
  return made;
}

afterEach(() => {
  runs?.close();
  runs = undefined;
  warned.mockClear();
});

describe('the Safe runs of the desktop app', () => {
  it('make no window until a script runs', () => {
    const { windows } = rig();
    expect(windows).toHaveLength(0);
  });

  it('run a send’s script on a thread in the window, started under the room’s limits, and answer what its page did', async () => {
    const { runs: safe, windows } = rig();
    const run = makeRun('exec-1');
    const came = safe.oneShot(run);

    const made = await firstThreadReady(windows);
    expect(made.posted).toEqual([
      { thread: 1, kind: 'start', limits: ROOM_LIMITS },
      { thread: 1, kind: 'say', message: { kind: 'one-shot', request: run } },
    ]);

    made.events.heard(said(1, { kind: 'result', result: resultOf('exec-1') }));
    expect(await came).toEqual(resultOf('exec-1'));
    expect(warned).not.toHaveBeenCalled();
  });

  it('answer a call of the script in the main process, and say the answer back under the call’s number', async () => {
    const request: ScriptHostRequest = { executionId: 'exec-1', rpcId: 'rpc-1', op: 'variables.get', name: 'token' };
    const response = { executionId: 'exec-1', rpcId: 'rpc-1', ok: true, value: 'abc' } as const;
    const answer = vi.fn().mockResolvedValue(response);
    const { runs: safe, windows } = rig(answer);
    const came = safe.oneShot(makeRun('exec-1'));
    const made = await firstThreadReady(windows);

    made.events.heard(said(1, { kind: 'call', call: 7, request }));
    await vi.waitFor(() => expect(made.posted).toHaveLength(3));
    expect(answer).toHaveBeenCalledWith(request);
    expect(made.posted[2]).toEqual({ thread: 1, kind: 'say', message: { kind: 'answer', call: 7, response } });

    made.events.heard(said(1, { kind: 'result', result: resultOf('exec-1') }));
    await came;
  });

  it('read a window that went under a run as a fault of the host’s side, why told to the app’s log', async () => {
    const { runs: safe, windows } = rig();
    const came = safe.oneShot(makeRun('exec-1'));
    const made = await firstThreadReady(windows);

    made.events.went({ way: 'process-gone', reason: 'crashed' });
    const result = await came;
    expect(result.succeeded).toBe(false);
    expect(result.error?.message).toBe(ROOM_FAILED);
    expect(warned).toHaveBeenCalledWith("the script rooms' window lost its process (crashed)");
    expect(made.closed).toBe(true);
  });

  it('make a window afresh for the script after one that went', async () => {
    const { runs: safe, windows } = rig();
    const first = safe.oneShot(makeRun('exec-1'));
    const made = await firstThreadReady(windows);
    made.events.went({ way: 'closed' });
    await first;

    const second = safe.oneShot(makeRun('exec-2'));
    await vi.waitFor(() => expect(windows).toHaveLength(2));
    windows[1].events.heard(FRAME_LISTENS);
    windows[1].events.heard(said(2, { kind: 'ready' }));
    await vi.waitFor(() => expect(windows[1].posted).toHaveLength(2));
    windows[1].events.heard(said(2, { kind: 'result', result: resultOf('exec-2') }));
    expect(await second).toEqual(resultOf('exec-2'));
  });

  it('closed, end every thread and close the window', async () => {
    const { runs: safe, windows } = rig();
    const came = safe.oneShot(makeRun('exec-1'));
    const made = await firstThreadReady(windows);

    safe.close();
    expect(made.posted.at(-1)).toEqual({ thread: 1, kind: 'end' });
    expect(made.closed).toBe(true);
    expect((await came).succeeded).toBe(false);
  });
});
