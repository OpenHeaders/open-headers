/**
 * The served tab's runs in rooms — nothing is loaded or mounted until a
 * script runs; the first run asks for the sandbox document once, mounts
 * the rooms' frame from it and hands the run over; a document that did
 * not arrive is a run no room took, in the rooms' own sentence, and the
 * next script asks again.
 */

import type { HttpScriptExecution, ScriptExecutionResult } from '@openheaders/core/scripts';
import type { RoomRuns } from '@openheaders/oracle/live/script-host/room-runs';
import { ROOM_FAILED } from '@openheaders/script-room/run-result';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { tabRoomRuns } from '@/host/tab-room-runs';

const h = vi.hoisted(() => ({
  mounted: [] as unknown[],
  opened: [] as { host: Record<string, unknown>; threads: unknown; atOnce: unknown }[],
  said: [] as string[],
  warned: [] as string[],
}));

vi.mock('@openheaders/core/logger', () => ({
  hostLogger: { warn: (_scope: string, detail: string) => h.warned.push(detail) },
}));
vi.mock('@openheaders/oracle-host-browser/live/room-frame-link', () => ({
  roomFrameLink: (source: unknown) => {
    h.mounted.push(source);
    return { frame: source };
  },
}));
vi.mock('@openheaders/script-room/browser/frame-threads', () => ({
  frameThreads: (frame: unknown) => ({ threadsOf: frame }),
  runsAtOnce: () => ({ oneShots: 4, sessions: 32 }),
}));
vi.mock('@openheaders/script-room/threaded-runs', () => ({
  threadedRuns: (host: Record<string, unknown>, threads: unknown, atOnce: unknown): RoomRuns => {
    h.opened.push({ host, threads, atOnce });
    return {
      oneShot: async (request) => {
        h.said.push(`ran ${request.executionId}`);
        return ran(request.executionId);
      },
      hook: async (request) => ran(request.executionId),
      sessionEnded: (sessionId) => {
        h.said.push(`ended ${sessionId}`);
      },
      close: () => {
        h.said.push('closed');
      },
    };
  },
}));

function ran(executionId: string): ScriptExecutionResult {
  return { executionId, succeeded: true, assertions: [], consoleLog: [], durationMs: 1 };
}

function oneShot(executionId: string): HttpScriptExecution {
  return {
    executionId,
    source: 'oh.setHeader("X", "1")',
    kind: 'pre-request',
    request: {
      method: 'GET',
      url: 'https://api.openheaders.io/ping',
      headers: [],
      params: [],
      pathParams: [],
      body: { type: 'none' },
    },
  };
}

const DOCUMENT = '<!DOCTYPE html><script>/* the frame */</script>';
const answer = async () => ({ executionId: 'e', rpcId: 'r', ok: true as const, value: null });

describe('tabRoomRuns', () => {
  beforeEach(() => {
    h.mounted = [];
    h.opened = [];
    h.said = [];
    h.warned = [];
  });

  it('loads and mounts nothing for a tab that runs no script', async () => {
    const loadDocument = vi.fn(async () => DOCUMENT);
    const runs = tabRoomRuns({ answer, loadDocument });
    runs.sessionEnded('s-1');
    runs.close();
    await Promise.resolve();
    expect(loadDocument).not.toHaveBeenCalled();
    expect(h.mounted).toEqual([]);
    expect(h.said).toEqual([]);
  });

  it('asks for the document at the first script, once, and mounts the frame from it inline', async () => {
    const loadDocument = vi.fn(async () => DOCUMENT);
    const runs = tabRoomRuns({ answer, loadDocument });
    const [first, beside] = await Promise.all([runs.oneShot(oneShot('e-1')), runs.oneShot(oneShot('e-2'))]);
    const later = await runs.oneShot(oneShot('e-3'));
    expect([first, beside, later]).toEqual([ran('e-1'), ran('e-2'), ran('e-3')]);
    expect(loadDocument).toHaveBeenCalledTimes(1);
    expect(h.mounted).toEqual([{ srcdoc: DOCUMENT }]);
    expect(h.opened).toHaveLength(1);
    expect(h.opened[0].host.answer).toBe(answer);
    expect(h.opened[0].threads).toEqual({ threadsOf: { frame: { srcdoc: DOCUMENT } } });
    expect(h.opened[0].atOnce).toEqual({ oneShots: 4, sessions: 32 });
  });

  it('a document that did not arrive is a run no room took, and the next script asks again', async () => {
    const loadDocument = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error('Failed to fetch dynamically imported module'))
      .mockResolvedValue(DOCUMENT);
    const runs = tabRoomRuns({ answer, loadDocument });

    const [lost, lostBeside] = await Promise.all([runs.oneShot(oneShot('e-1')), runs.oneShot(oneShot('e-2'))]);
    for (const [result, executionId] of [
      [lost, 'e-1'],
      [lostBeside, 'e-2'],
    ] as const) {
      expect(result.executionId).toBe(executionId);
      expect(result.succeeded).toBe(false);
      expect(result.error).toEqual({ name: 'Error', message: ROOM_FAILED });
      expect(result.durationMs).toBe(0);
    }
    expect(h.warned).toEqual([
      'the script sandbox document could not be loaded: Failed to fetch dynamically imported module',
      'the script sandbox document could not be loaded: Failed to fetch dynamically imported module',
    ]);
    expect(h.mounted).toEqual([]);

    expect(await runs.oneShot(oneShot('e-3'))).toEqual(ran('e-3'));
    expect(loadDocument).toHaveBeenCalledTimes(2);
    expect(h.mounted).toEqual([{ srcdoc: DOCUMENT }]);
  });

  it('a session ended while its run still waits for the document is ended after the run was handed over', async () => {
    let arrive: (document: string) => void = () => {};
    const loadDocument = () =>
      new Promise<string>((resolve) => {
        arrive = resolve;
      });
    const runs = tabRoomRuns({ answer, loadDocument });
    const waiting = runs.oneShot(oneShot('e-1'));
    runs.sessionEnded('s-1');
    expect(h.said).toEqual([]);
    arrive(DOCUMENT);
    await waiting;
    await Promise.resolve();
    expect(h.said).toEqual(['ran e-1', 'ended s-1']);
  });
});
