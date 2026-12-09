/**
 * Threads a case holds by hand: a starter that starts no thread and
 * notes what each was said, and lets the case say what a thread would —
 * at the moment the case chooses, or never.
 */

import type { ScriptExecutionResult } from '@openheaders/core/scripts';
import type { RoomLimits } from '../../src/limits';
import type { FromThread, ThreadStarter, ToThread } from '../../src/threads/thread-link';

export interface HandThread {
  /** The limits it was started under. */
  limits: RoomLimits;
  /** Everything its starter said to it, in order. */
  heard: ToThread[];
  /** Whether its starter ended it. */
  ended: boolean;
  says(message: FromThread): void;
  endsByItself(detail: string): void;
}

export interface HandThreads {
  start: ThreadStarter;
  /** Every thread started, in order. */
  started: HandThread[];
}

/** Threads that say they are ready as they start, unless the case says it for them. */
export function handThreads(ready: 'at once' | 'by hand' = 'at once'): HandThreads {
  const started: HandThread[] = [];
  return {
    started,
    start(limits, events) {
      const thread: HandThread = {
        limits,
        heard: [],
        ended: false,
        says: (message) => events.said(message),
        endsByItself: (detail) => events.ended(detail),
      };
      started.push(thread);
      if (ready === 'at once') thread.says({ kind: 'ready' });
      return {
        say(message) {
          thread.heard.push(message);
        },
        end() {
          thread.ended = true;
        },
      };
    },
  };
}

/** A result as a thread answers it for the run started under `executionId`. */
export function resultOf(executionId: string): ScriptExecutionResult {
  return { executionId, succeeded: true, assertions: [], consoleLog: [], durationMs: 3 };
}
