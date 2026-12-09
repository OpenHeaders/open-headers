/**
 * A thread's side of its runs — every run its starter says to it is run
 * here as it would be on any thread: a one-shot in a room of its own
 * (`../one-shot-run`), a hook in its session's room (`../session-runs`).
 * The host those runs have is this thread's starter: a call is said to
 * it under a number of this thread's, and waits for the answer that
 * carries the number back; a fault on this side of a room's wall is
 * said to it in the host's own sentence. A thread whose platform has
 * no hashing of its own is handed one for its rooms
 * (`../platform-digest`).
 *
 * Which runs a thread is given is its starter's rule (`./threaded-runs`),
 * and so is its end: nothing here ends a thread or lets a room go.
 */

import type { ScriptHostResponse } from '@openheaders/core/scripts';
import type { RoomLimits } from '../limits';
import { runOneShot } from '../one-shot-run';
import type { PlatformDigest } from '../platform-digest';
import type { RunHost } from '../run-host';
import { sessionRuns } from '../session-runs';
import type { StarterLink } from './thread-link';

/** A call said to the starter and not yet answered. */
interface CallOut {
  answered(response: ScriptHostResponse): void;
  notAnswered(): void;
}

/**
 * Serves `starter`'s runs on this thread, each held to `limits`, and
 * says when it is ready for the first. Their rooms' digests are
 * `digest`'s, or this thread's own platform's when none is handed in.
 */
export function serveRuns(starter: StarterLink, limits: RoomLimits, digest?: PlatformDigest): void {
  const out = new Map<number, CallOut>();
  let calls = 0;

  const host: RunHost = {
    answer(request) {
      calls += 1;
      const call = calls;
      return new Promise<ScriptHostResponse>((answered, failed) => {
        out.set(call, { answered, notAnswered: () => failed(new Error('the starter could not answer this call')) });
        starter.say({ kind: 'call', call, request });
      });
    },
    limits,
    noteFault(detail) {
      starter.say({ kind: 'fault', detail });
    },
    digest,
  };
  const sessions = sessionRuns(host);

  function taken(call: number): CallOut | undefined {
    const waiting = out.get(call);
    out.delete(call);
    return waiting;
  }

  starter.hear((message) => {
    switch (message.kind) {
      case 'one-shot':
        void runOneShot(message.request, host).then((result) => starter.say({ kind: 'result', result }));
        return;
      case 'hook':
        void sessions.run(message.request).then((result) => starter.say({ kind: 'result', result }));
        return;
      case 'answer':
        taken(message.call)?.answered(message.response);
        return;
      case 'no-answer':
        taken(message.call)?.notAnswered();
        return;
    }
  });
  starter.say({ kind: 'ready' });
}
