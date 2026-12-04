/**
 * A thread's side of its runs, in the built engine: what it says to its
 * starter and what it does with what the starter says. The starter is
 * the case's own hand; no thread is started here.
 */

import { outlastedItsTime } from '@openheaders/core/scripts/run-deadline';
import { describe, expect, it } from 'vitest';
import { HOST_CALL_FAILED } from '../../src/engine/text-wall';
import { narrowRoomLimits, type RoomLimits } from '../../src/limits';
import { ROOM_FAILED } from '../../src/run-result';
import { serveRuns } from '../../src/threads/serve-runs';
import type { FromThread, ToThread } from '../../src/threads/thread-link';
import { logged, MIB, makeHook, makeOneShot, RUN_ID, SESSION_ID } from '../runs';

type Said<K extends FromThread['kind']> = Extract<FromThread, { kind: K }>;

interface HandStarter {
  /** Everything the thread said, in order. */
  said: FromThread[];
  says(message: ToThread): void;
  /** The next thing of `kind` the thread says, counted from the last one this was asked for. */
  hears<K extends FromThread['kind']>(kind: K): Promise<Said<K>>;
}

/** A thread serving a starter the case holds by hand. */
function served(limits: Partial<RoomLimits> = {}): HandStarter {
  const said: FromThread[] = [];
  let listener = (_message: ToThread): void => {};
  let read = 0;
  let onSaid = (): void => {};

  serveRuns(
    {
      say(message) {
        said.push(message);
        onSaid();
      },
      hear(heard) {
        listener = heard;
      },
    },
    { ...narrowRoomLimits({ memoryBytes: 32 * MIB }), ...limits },
  );

  function nextOf<K extends FromThread['kind']>(kind: K): Said<K> | undefined {
    while (read < said.length) {
      const message = said[read];
      read += 1;
      if (message?.kind === kind) return message as Said<K>;
    }
    return undefined;
  }

  return {
    said,
    says: (message) => listener(message),
    hears(kind) {
      return new Promise((resolve) => {
        const look = (): void => {
          // Unarmed first: a look that has answered must not read what is said next.
          onSaid = () => {};
          const found = nextOf(kind);
          if (found !== undefined) resolve(found);
          else onSaid = look;
        };
        look();
      });
    },
  };
}

describe('a thread that serves its starter', () => {
  it('says it is ready, and nothing else until it is given a run', () => {
    expect(served().said).toEqual([{ kind: 'ready' }]);
  });

  it('runs a one-shot it is given and says its result', async () => {
    const starter = served();
    starter.says({ kind: 'one-shot', request: makeOneShot(`oh.setHeader('X-Run', '1'); console.log('ran');`) });
    const { result } = await starter.hears('result');
    expect(result).toMatchObject({
      executionId: RUN_ID,
      succeeded: true,
      mutation: { headers: [{ key: 'X-Run', value: '1' }] },
    });
    expect(logged(result)).toEqual(['ran']);
  });

  it("runs a session's hooks in that session's one room", async () => {
    const starter = served();
    const count = `oh.session.count = (oh.session.count ?? 0) + 1; console.log(oh.session.count);`;
    starter.says({ kind: 'hook', request: makeHook(count) });
    expect(logged((await starter.hears('result')).result)).toEqual(['1']);
    starter.says({ kind: 'hook', request: makeHook(count, { executionId: 'exec-8' }) });
    const second = await starter.hears('result');
    expect(second.result.executionId).toBe('exec-8');
    expect(logged(second.result)).toEqual(['2']);
  });

  it('holds every run to the limits it was started under', async () => {
    const starter = served({ timeMs: 200 });
    starter.says({ kind: 'one-shot', request: makeOneShot('while (true) {}') });
    const { result } = await starter.hears('result');
    expect(result.error?.message).toBe(outlastedItsTime(200));
  });
});

describe("a run's call on a thread", () => {
  it("is said to the starter under a number, with the run's id and the call's as the unit states them", async () => {
    const starter = served();
    starter.says({ kind: 'one-shot', request: makeOneShot(`console.log(await oh.variables.get('token'));`) });
    const { call, request } = await starter.hears('call');
    expect(request).toEqual({ executionId: RUN_ID, rpcId: `${RUN_ID}:1`, op: 'variables.get', name: 'token' });

    starter.says({
      kind: 'answer',
      call,
      response: { executionId: RUN_ID, rpcId: `${RUN_ID}:1`, ok: true, value: 'a-token' },
    });
    expect(logged((await starter.hears('result')).result)).toEqual(['a-token']);
  });

  it("names the session of a hook's write as the starter named it", async () => {
    const starter = served();
    starter.says({ kind: 'hook', request: makeHook(`await oh.send('pong');`) });
    const { request } = await starter.hears('call');
    expect(request).toMatchObject({ op: 'session.send', sessionId: SESSION_ID, executionId: RUN_ID });
  });

  it('is numbered apart from every other: two out at once are answered each by its number', async () => {
    const starter = served();
    starter.says({
      kind: 'one-shot',
      request: makeOneShot(
        `const both = await Promise.all([oh.variables.get('one'), oh.variables.get('two')]); console.log(both.join());`,
      ),
    });
    const first = await starter.hears('call');
    const second = await starter.hears('call');
    expect(second.call).not.toBe(first.call);

    for (const out of [second, first]) {
      starter.says({
        kind: 'answer',
        call: out.call,
        response: {
          executionId: RUN_ID,
          rpcId: out.request.rpcId,
          ok: true,
          value: out.request.op === 'variables.get' ? `value of ${out.request.name}` : null,
        },
      });
    }
    expect(logged((await starter.hears('result')).result)).toEqual(['value of one,value of two']);
  });

  it("the starter could not answer: the script reads the wall's one sentence, and the run goes on", async () => {
    const starter = served();
    starter.says({
      kind: 'one-shot',
      request: makeOneShot(
        `try { await oh.vault.get('a'); } catch (error) { console.log(error.message); } console.log('on');`,
      ),
    });
    const { call } = await starter.hears('call');
    starter.says({ kind: 'no-answer', call });
    const { result } = await starter.hears('result');
    expect(result.succeeded).toBe(true);
    expect(logged(result)).toEqual([`oh.vault.get failed: ${HOST_CALL_FAILED}`, 'on']);
  });

  it('is answered once: an answer under a number that is not out is dropped', async () => {
    const starter = served();
    starter.says({ kind: 'answer', call: 99, response: { executionId: RUN_ID, rpcId: 'x', ok: true, value: 1 } });
    starter.says({ kind: 'no-answer', call: 99 });
    starter.says({ kind: 'one-shot', request: makeOneShot(`console.log('ran');`) });
    expect(logged((await starter.hears('result')).result)).toEqual(['ran']);
  });
});

describe("a fault on the thread's side of a room's wall", () => {
  it("is said to the starter in the host's own sentence, apart from the result", async () => {
    // A memory limit no memory object can be made under: the room cannot be opened.
    const starter = served({ memoryBytes: -1 });
    starter.says({ kind: 'one-shot', request: makeOneShot(`console.log('ran');`) });
    const { result } = await starter.hears('result');
    expect(result.error?.message).toBe(ROOM_FAILED);

    const faults = starter.said.filter((message) => message.kind === 'fault');
    expect(faults).toHaveLength(1);
    expect(faults[0]).toMatchObject({ kind: 'fault', detail: expect.stringMatching(/^(Type|Range)Error: /) });
  });
});
