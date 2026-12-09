/**
 * The service worker's runs in rooms, asked of the offscreen document:
 * a run is handed over and its result handed back as it came; a
 * document that could not be asked, or answered with something that is
 * no result, reads as a room that failed on the host's side — the one
 * fixed sentence in the result, why told to the host's log and nowhere
 * in the result; a live session's hook is not run here at all.
 */

import type { HttpScriptExecution, ScriptExecutionResult, SessionScriptExecution } from '@openheaders/core/scripts';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { offscreenRoomRuns } from '@/background/modules/offscreen-room-runs';
import type { RunInRoomMessage } from '@/shared/script-rooms-wire';

const ROOM_FAILED = "the script's room failed on the host's side, and the run was given up";

const request: HttpScriptExecution = {
  executionId: 'exec-1',
  kind: 'pre-request',
  source: 'console.log(1)',
  request: {
    method: 'GET',
    url: 'https://api.openheaders.io/ping',
    headers: [],
    params: [],
    pathParams: [],
    body: { type: 'none' },
  },
};

const hook: SessionScriptExecution = {
  executionId: 'exec-2',
  kind: 'ws-on-message',
  source: 'console.log(oh.message.text)',
  sessionId: 'send-1',
  hook: {
    kind: 'ws-on-message',
    message: { direction: 'down', text: 'hi', dataBase64: 'aGk=', binary: false, index: 0 },
  },
};

const result: ScriptExecutionResult = {
  executionId: 'exec-1',
  succeeded: true,
  assertions: [{ name: 'holds', passed: true }],
  consoleLog: [{ level: 'log', args: ['1'], timeMs: 0 }],
  durationMs: 2,
};

let asked: RunInRoomMessage[];
let told: string[];
let closed: number;
let answer: (message: RunInRoomMessage) => Promise<unknown>;

function runs() {
  return offscreenRoomRuns({
    askDocument(message) {
      asked.push(message);
      return answer(message);
    },
    noteFault: (detail) => told.push(detail),
    closeDocument() {
      closed += 1;
    },
  });
}

/** A result that failed on the rooms' sentence for a fault of the host's side, under `executionId`. */
function failedOnTheHostsSide(executionId: string): ScriptExecutionResult {
  return {
    executionId,
    succeeded: false,
    error: { name: 'Error', message: ROOM_FAILED },
    assertions: [{ name: 'script error', passed: false, message: ROOM_FAILED }],
    consoleLog: [],
    durationMs: 0,
  };
}

beforeEach(() => {
  asked = [];
  told = [];
  closed = 0;
  answer = async () => result;
});

describe("the SW's runs in the offscreen document's rooms", () => {
  it('asks the document to run the script, and hands back its result as it came', async () => {
    expect(await runs().oneShot(request)).toBe(result);
    expect(asked).toEqual([{ target: 'offscreen', type: 'script.run', request }]);
    expect(told).toEqual([]);
  });

  it('reads a document that could not be asked as a room that failed, and tells the log why', async () => {
    answer = () => Promise.reject(new Error('Could not establish connection. Receiving end does not exist.'));
    expect(await runs().oneShot(request)).toEqual(failedOnTheHostsSide('exec-1'));
    expect(told).toEqual([
      'the offscreen document could not be asked to run a script: Could not establish connection. Receiving end does not exist.',
    ]);
  });

  it.each([
    ['nothing', undefined],
    ['a text', 'done'],
    ['a result with no id', { succeeded: true, assertions: [], consoleLog: [] }],
    ['a result with no lists', { executionId: 'exec-1', succeeded: true }],
  ])('reads an answer that is %s as a room that failed, and tells the log', async (_what, came) => {
    answer = async () => came;
    expect(await runs().oneShot(request)).toEqual(failedOnTheHostsSide('exec-1'));
    expect(told).toEqual(['the offscreen document answered a run with no result']);
  });

  it("never rejects, whatever the document's ask threw", async () => {
    answer = () => Promise.reject('closed');
    await expect(runs().oneShot(request)).resolves.toMatchObject({ succeeded: false });
  });

  it('runs no hook of a live session: the document is not asked, and the hook reads the same sentence', async () => {
    const ask = vi.fn(answer);
    answer = ask;
    expect(await runs().hook(hook)).toEqual(failedOnTheHostsSide('exec-2'));
    expect(ask).not.toHaveBeenCalled();
    expect(told).toEqual(['a hook of live session send-1 was handed to the service worker, which runs none']);
  });

  it('closes the document when the runs are closed, and takes a session end for nothing', () => {
    const open = runs();
    open.sessionEnded('send-1');
    expect(closed).toBe(0);
    open.close();
    expect(closed).toBe(1);
  });
});
