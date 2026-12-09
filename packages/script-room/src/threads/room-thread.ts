/**
 * One thread of rooms as its starter holds it — the runs said to it one
 * at a time, their calls answered by the host on the starter's own
 * thread, and the end that stands behind every run's deadline.
 *
 * A run takes its turn: the one before it is answered first, so the run
 * a thread is under is always one run, and an end of the thread ends
 * that run and no other party's. Its time is counted on this side from
 * the moment it is said to a thread that is ready; a thread's own start
 * is no part of it.
 *
 * The room on the thread keeps the run's deadline itself, and answers
 * at it (`../engine/room`). A script inside one long built-in of the
 * engine is polled by nothing there, so a run that has not answered
 * {@link KILL_BEHIND_MS} after its time has its thread ended under it.
 * That wait covers what a run does before its script starts — its
 * room's opening, the runner's evaluation — on a host that is busy.
 *
 * A thread that is gone stays gone: nothing is started in its place
 * here. Whether a run gets another thread is its caller's rule
 * (`./threaded-runs`).
 */

import type { ScriptExecutionResult, ScriptHostRequest, ScriptHostResponse } from '@openheaders/core/scripts';
import { faultDetail } from '../fault-detail';
import type { RunHost } from '../run-host';
import type { StartedThread, ThreadRun, ThreadStarter, ToThread } from './thread-link';

/** How long past a run's own time its thread is given to answer, before it is ended under the run. */
export const KILL_BEHIND_MS = 1000;

/** What a run on a thread came to, as the thread's starter knows it. */
export type ThreadRunCame =
  | { came: 'result'; result: ScriptExecutionResult }
  /** It was not answered in its time and the wait behind it: its thread was ended under it. */
  | { came: 'killed'; durationMs: number }
  /** Its thread ended by itself under it. `detail` is the host's own sentence. */
  | { came: 'died'; detail: string }
  /** Its thread was gone before its turn, or was let go of under it. */
  | { came: 'gone' };

export interface RoomThread {
  /** One run, in its turn, held to `timeMs`. Never rejects. */
  run(run: ThreadRun, timeMs: number): Promise<ThreadRunCame>;
  /** Lets the thread go. The run it is under, and every run still waiting, finds it gone. */
  end(): void;
  /** Whether the thread has ended: let go of, ended under a run, or by itself. */
  readonly gone: boolean;
}

/**
 * Starts a thread for `host`'s runs. A thread that ends by itself under
 * no run is told to the host at once, in the host's own sentence; one
 * that ends under a run is that run's to tell.
 */
export function startRoomThread(start: ThreadStarter, host: RunHost): RoomThread {
  let gone = false;
  let thread: StartedThread | undefined;
  /** Answers the run the thread is under. */
  let settleRun: ((came: ThreadRunCame) => void) | undefined;
  /** The run the next one takes its turn after. */
  let turn: Promise<unknown> = Promise.resolve();
  let nowReady = (): void => {};
  const ready = new Promise<void>((resolve) => {
    nowReady = resolve;
  });

  /** The thread is gone from here on, and the run it was under comes to `came`. Whether it was under one. */
  function left(came: ThreadRunCame): boolean {
    gone = true;
    nowReady();
    thread?.end();
    const settle = settleRun;
    settleRun = undefined;
    settle?.(came);
    return settle !== undefined;
  }

  function endedByItself(detail: string): void {
    if (gone) return;
    if (!left({ came: 'died', detail })) host.noteFault(detail);
  }

  function say(message: ToThread): void {
    if (!gone) thread?.say(message);
  }

  /** The host's answer to one call, said back under the call's number: nothing of a host that failed. */
  function answer(call: number, request: ScriptHostRequest): void {
    void new Promise<ScriptHostResponse>((resolve) => resolve(host.answer(request)))
      .then((response) => say({ kind: 'answer', call, response }))
      .catch(() => say({ kind: 'no-answer', call }));
  }

  try {
    thread = start(host.limits, {
      said(message) {
        if (gone) return;
        switch (message.kind) {
          case 'ready':
            nowReady();
            return;
          case 'result':
            settleRun?.({ came: 'result', result: message.result });
            settleRun = undefined;
            return;
          case 'call':
            answer(message.call, message.request);
            return;
          case 'fault':
            host.noteFault(message.detail);
            return;
        }
      },
      ended: endedByItself,
    });
  } catch (fault) {
    endedByItself(faultDetail(fault));
  }

  async function ran(run: ThreadRun, timeMs: number): Promise<ThreadRunCame> {
    if (gone) return { came: 'gone' };
    const came = new Promise<ThreadRunCame>((settle) => {
      settleRun = settle;
    });
    await ready;
    // A thread that ended while it loaded has answered the run already.
    if (gone) return came;

    const began = performance.now();
    say(run);
    const kill = setTimeout(
      () => left({ came: 'killed', durationMs: Math.round(performance.now() - began) }),
      timeMs + KILL_BEHIND_MS,
    );
    try {
      return await came;
    } finally {
      clearTimeout(kill);
    }
  }

  return {
    run(run, timeMs) {
      const came = turn.then(() => ran(run, timeMs));
      turn = came;
      return came;
    },
    end() {
      if (!gone) left({ came: 'gone' });
    },
    get gone() {
      return gone;
    },
  };
}
