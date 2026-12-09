/**
 * The room's own functions — what the library inside the engine needs
 * from outside it. Each is a host function like any other of the wall's
 * (`../engine/text-wall`: one text in, one text out), and each is the
 * unit's own code, the same on every host: a host's answerer never sees
 * a call to one, and none counts among a run's calls to its host.
 *
 * They are made for each room, since two of them keep something for
 * the room they are of: one holds a timer of the host's while a run
 * waits on it (`./wake`), one knows whether an ask of its room is out
 * (`./digest`). A timer a run left held is let go with the run: whoever
 * runs the room says when a run's turn is over, whatever it came to. A
 * digest a run left out is the platform's to finish, one and no more.
 * The platform's hashing is the thread's own unless the thread hands
 * another in (`../platform-digest`).
 *
 * The library's own text is the first of them (`./library-text`): a
 * group of it is handed in when a script first touches one of the
 * group's names, so a room whose scripts touch none evaluates none.
 */

import type { HostFunctions } from '../engine/text-wall';
import type { RoomLimits } from '../limits';
import type { PlatformDigest } from '../platform-digest';
import { address } from './address';
import { digests } from './digest';
import { libraryText } from './library-text';
import {
  LIBRARY_ADDRESS_FUNCTION,
  LIBRARY_DIGEST_FUNCTION,
  LIBRARY_RANDOM_FUNCTION,
  LIBRARY_TEXT_FUNCTION,
  LIBRARY_WAKE_FUNCTION,
} from './names';
import { randomBytes } from './random';
import { wake } from './wake';

export interface LibraryFunctions {
  /** What a room is opened with, beside its road to the host. */
  functions: HostFunctions;
  /** A run's turn in the room is over: nothing it asked for stays out. */
  runEnded(): void;
}

/** The functions of one room, whose runs take `limits.timeMs` at the most and whose digests `digest` computes. */
export function libraryFunctions(limits: Pick<RoomLimits, 'timeMs'>, digest?: PlatformDigest): LibraryFunctions {
  const roomWake = wake(limits.timeMs);
  return {
    functions: {
      [LIBRARY_TEXT_FUNCTION]: libraryText,
      [LIBRARY_WAKE_FUNCTION]: roomWake.ask,
      [LIBRARY_RANDOM_FUNCTION]: randomBytes,
      [LIBRARY_ADDRESS_FUNCTION]: address,
      [LIBRARY_DIGEST_FUNCTION]: digests(digest),
    },
    runEnded: roomWake.settle,
  };
}
