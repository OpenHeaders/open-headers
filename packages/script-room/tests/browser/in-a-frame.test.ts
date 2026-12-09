/**
 * A page's runs through its frame, end to end in the built engine: the
 * unit's threaded runs on the page's side, the frame's relay, and a
 * worker's side of its runs, joined as a browser joins them
 * (`./hand-links`). The worker is the case's own thread, so what only a
 * real worker has is not here: an end under a script that never comes
 * back. That end is the thread's starter's, held to in `../threads/`.
 * What a worker says is heard as a frame hears it, so a digest a script
 * needs is computed on the frame's side and never reaches the page.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { frameThreads } from '../../src/browser/frame-threads';
import { serveRunsOnceStarted, type ToRoomWorker } from '../../src/browser/started-runs';
import { relayThreads } from '../../src/browser/thread-relay';
import { heardFromWorker } from '../../src/browser/worker-digests';
import { HOST_CALL_FAILED } from '../../src/engine/text-wall';
import type { RoomLimits } from '../../src/limits';
import { ROOM_FAILED } from '../../src/run-result';
import type { ThreadStarter } from '../../src/threads/thread-link';
import { type ThreadedRuns, threadedRuns } from '../../src/threads/threaded-runs';
import { answered, logged, makeHook, makeOneShot, type NotingRunHost, notingRunHost, RUN_ID } from '../runs';
import { delivered, joinedLinks } from './hand-links';

const OTHER_SESSION = 'send-4';
const COUNT = `oh.session.count = (oh.session.count ?? 0) + 1; console.log(oh.session.count);`;
const CLEAN = `console.log(typeof leftBehind, typeof ({}).polluted, [1, 2].push(3));`;
const CLEAN_LINE = 'undefined undefined 3';

interface HandWorkers {
  start: ThreadStarter;
  /** Whether each worker started was ended, in the order they were started. */
  ended: boolean[];
}

/** Workers that serve their runs on the case's own thread, said their limits first as a real one is, and heard as a frame hears one. */
function workersOnThisThread(): HandWorkers {
  const ended: boolean[] = [];
  return {
    ended,
    start(limits, events) {
      const at = ended.push(false) - 1;
      let workerHears = (_message: ToRoomWorker): void => {};
      const say = (message: ToRoomWorker): void => {
        delivered(message, (copy) => {
          if (!ended[at]) workerHears(copy);
        });
      };
      serveRunsOnceStarted({
        say(message) {
          delivered(message, (copy) => {
            if (!ended[at]) heardFromWorker(copy, say, events.said);
          });
        },
        hear(listener) {
          workerHears = listener;
        },
      });
      say({ kind: 'start', limits });
      return {
        say,
        end() {
          ended[at] = true;
        },
      };
    },
  };
}

const opened: ThreadedRuns[] = [];

function setUp(
  answer?: Parameters<typeof notingRunHost>[1],
  narrowing: Partial<RoomLimits> = {},
): { runs: ThreadedRuns; noting: NotingRunHost; workers: HandWorkers } {
  const links = joinedLinks();
  const workers = workersOnThisThread();
  relayThreads(links.page, workers.start);
  const noting = notingRunHost(narrowing, answer);
  const runs = threadedRuns(noting.host, frameThreads(links.frame), { oneShots: 4, sessions: 4 });
  opened.push(runs);
  return { runs, noting, workers };
}

afterEach(() => {
  for (const runs of opened.splice(0)) runs.close();
});

describe("a one-shot run through a page's frame", () => {
  it("comes back as today's result, its calls answered by the host on the page", async () => {
    const { runs, noting, workers } = setUp((request) => answered(request, 'a-token'));
    const result = await runs.oneShot(
      makeOneShot(`oh.setHeader('Authorization', 'Bearer ' + (await oh.variables.get('token'))); console.log('ran');`),
    );
    expect(result).toMatchObject({
      executionId: RUN_ID,
      succeeded: true,
      mutation: { headers: [{ key: 'Authorization', value: 'Bearer a-token' }] },
    });
    expect(logged(result)).toEqual(['ran']);
    expect(noting.asked).toEqual([{ executionId: RUN_ID, rpcId: `${RUN_ID}:1`, op: 'variables.get', name: 'token' }]);
    expect(noting.faults).toEqual([]);
    expect(workers.ended).toEqual([false]);
  });

  it('leaves nothing for the next run, which takes the same worker', async () => {
    const { runs, workers } = setUp();
    await runs.oneShot(
      makeOneShot(`globalThis.leftBehind = 1; Object.prototype.polluted = 1; Array.prototype.push = 0;`),
    );
    const next = await runs.oneShot(makeOneShot(CLEAN, { executionId: 'exec-8' }));
    expect(logged(next)).toEqual([CLEAN_LINE]);
    expect(workers.ended).toEqual([false]);
  });

  it('hashes and signs by the frame, and the host on the page hears nothing of it', async () => {
    const { runs, noting } = setUp();
    const result = await runs.oneShot(
      makeOneShot(`
const hex = (bytes) => Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
const text = (value) => new TextEncoder().encode(value);
console.log(hex(await crypto.subtle.digest('SHA-256', text('abc'))));
const key = await crypto.subtle.importKey('raw', text('Jefe'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
const signature = await crypto.subtle.sign('HMAC', key, text('what do ya want for nothing?'));
console.log(hex(signature));
console.log(await crypto.subtle.verify('HMAC', key, signature, text('what do ya want for nothing?')));`),
    );
    expect(logged(result)).toEqual([
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
      '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843',
      'true',
    ]);
    expect(noting.asked).toEqual([]);
    expect(noting.faults).toEqual([]);
  });

  it("is held to the host's limits on the worker", async () => {
    const { runs } = setUp(undefined, { timeMs: 200 });
    const result = await runs.oneShot(makeOneShot('while (true) {}'));
    expect(result.succeeded).toBe(false);
    expect(result.durationMs).toBeGreaterThanOrEqual(200);
  });
});

describe("a live session's hooks through a page's frame", () => {
  it("share the session's one room on a worker of its own, which is ended with the session", async () => {
    const { runs, workers } = setUp();
    expect(logged(await runs.hook(makeHook(COUNT)))).toEqual(['1']);
    expect(logged(await runs.hook(makeHook(COUNT)))).toEqual(['2']);
    expect(logged(await runs.hook(makeHook(COUNT, { sessionId: OTHER_SESSION })))).toEqual(['1']);
    expect(logged(await runs.hook(makeHook(COUNT)))).toEqual(['3']);
    expect(workers.ended).toEqual([false, false]);

    runs.sessionEnded(OTHER_SESSION);
    await expect.poll(() => workers.ended).toEqual([false, true]);
    expect(logged(await runs.hook(makeHook(COUNT)))).toEqual(['4']);
  });
});

describe('a worker the frame could not start', () => {
  it("is a fault of the host's side for the run that waited for it, and the host is told why", async () => {
    const links = joinedLinks();
    relayThreads(links.page, () => {
      throw new Error('no worker may be started here');
    });
    const noting = notingRunHost();
    const runs = threadedRuns(noting.host, frameThreads(links.frame), { oneShots: 4, sessions: 4 });
    opened.push(runs);

    const result = await runs.oneShot(makeOneShot(`console.log('ran');`));
    expect(result).toMatchObject({ executionId: RUN_ID, succeeded: false, error: { message: ROOM_FAILED } });
    expect(noting.faults).toEqual(['Error: no worker may be started here']);
  });
});

describe('a host whose answer cannot cross to the frame', () => {
  it("is a host that could not answer: the script reads the wall's one sentence, and the run goes on", async () => {
    const { runs } = setUp((request) => answered(request, () => 'a function is no data'));
    const result = await runs.oneShot(
      makeOneShot(`try { await oh.vault.get('a'); } catch (error) { console.log(error.message); } console.log('on');`),
    );
    expect(result.succeeded).toBe(true);
    expect(logged(result)).toEqual([`oh.vault.get failed: ${HOST_CALL_FAILED}`, 'on']);
  });
});

describe('a page that closes its runs', () => {
  it('ends every worker in its frame: the free one and each session’s', async () => {
    const { runs, workers } = setUp();
    await runs.oneShot(makeOneShot(`console.log('ran');`));
    await runs.hook(makeHook(COUNT));
    expect(workers.ended).toEqual([false, false]);

    runs.close();
    await expect.poll(() => workers.ended).toEqual([true, true]);
  });
});
