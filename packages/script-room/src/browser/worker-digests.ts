/**
 * A room's worker and the frame that started it, for a digest — what
 * crosses between the two, and each end.
 *
 * A browser gives `crypto.subtle` to a secure context alone, and a
 * worker started from a blob inside a sandboxed frame is none: measured,
 * it has the platform's random bytes and no hashing. The frame's own
 * page is one. So a worker asks its frame for every digest its rooms
 * need, and the frame's page computes it by the platform's own code
 * (`../platform-digest`) for the workers it started, and for nobody
 * else: the ask never leaves the frame, and the page that mounted the
 * frame hears nothing of it.
 *
 * What crosses is the hash's name and the bytes, copied, and the
 * digest's bytes back. How much one ask carries is bounded where a room
 * reads it (`../library/digest`), on the worker. A frame's page that
 * could not compute one says so and no more: none of its words cross.
 */

import { digestOnThisThread, type PlatformDigest, type PlatformDigestAsk } from '../platform-digest';
import type { FromThread } from '../threads/thread-link';

/** What a worker asks of its frame: one digest, numbered by the worker. */
export interface DigestAsked {
  kind: 'digest';
  ask: number;
  of: PlatformDigestAsk;
}

/** What a frame answers its worker about the digest the worker numbered `ask`. */
export type DigestAnswered =
  | { kind: 'digested'; ask: number; digest: ArrayBuffer }
  /** The frame's platform could not compute it. */
  | { kind: 'not-digested'; ask: number };

/** What a room's worker says to its frame: what any thread says to its starter, and its asks for a digest. */
export type FromRoomWorker = FromThread | DigestAsked;

/** A digest asked of the frame and not yet answered. */
interface DigestOut {
  computed(digest: ArrayBuffer): void;
  notComputed(): void;
}

/** A worker's digests, as the worker holds them. */
export interface WorkerDigests {
  /** The platform's hashing for this worker's rooms: its frame's. */
  digest: PlatformDigest;
  /** What the frame answered. An answer to no ask that is out is dropped. */
  answered(message: DigestAnswered): void;
}

/** The digests of a worker whose frame hears `ask`. */
export function digestsByFrame(ask: (message: DigestAsked) => void): WorkerDigests {
  const out = new Map<number, DigestOut>();
  let asks = 0;

  return {
    digest(of) {
      asks += 1;
      const numbered = asks;
      return new Promise<ArrayBuffer>((computed, failed) => {
        out.set(numbered, {
          computed,
          notComputed: () => failed(new Error("the frame's page could not compute this digest")),
        });
        ask({ kind: 'digest', ask: numbered, of });
      });
    },
    answered(message) {
      const waiting = out.get(message.ask);
      if (waiting === undefined) return;
      out.delete(message.ask);
      if (message.kind === 'digested') waiting.computed(message.digest);
      else waiting.notComputed();
    },
  };
}

/**
 * A frame's side of what its worker said. A digest asked for is
 * computed here, by `platform`, and answered to the worker; anything
 * else is the thread's own word to its starter, handed to `said`.
 */
export function heardFromWorker(
  message: FromRoomWorker,
  answer: (message: DigestAnswered) => void,
  said: (message: FromThread) => void,
  platform: PlatformDigest = digestOnThisThread,
): void {
  if (message.kind !== 'digest') {
    said(message);
    return;
  }
  const { ask, of } = message;
  new Promise<ArrayBuffer>((computed) => computed(platform(of))).then(
    (digest) => answer({ kind: 'digested', ask, digest }),
    () => answer({ kind: 'not-digested', ask }),
  );
}
