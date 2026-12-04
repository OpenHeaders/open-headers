/**
 * The room's own functions — what the library inside the engine needs
 * from outside it. Each is a host function like any other of the wall's
 * (`../engine/text-wall`: one text in, one text out), and each is the
 * unit's own code, the same on every host: a host's answerer never sees
 * a call to one, and none counts among a run's calls to its host.
 *
 * They are made for each room, since one of them holds something of the
 * host's while a run waits on it (`./wake`). What a run left out is
 * ended with the run: whoever runs the room says when a run's turn is
 * over, whatever it came to.
 *
 * The library's text itself is the first of them: it is handed in when
 * a script first touches a library name, so a room whose scripts touch
 * none never evaluates it.
 */

import type { HostFunctions } from '../engine/text-wall';
import type { RoomLimits } from '../limits';
import { address } from './address';
import { LIBRARY_TEXT } from './built/library-text';
import {
  LIBRARY_ADDRESS_FUNCTION,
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

/** The functions of one room, whose runs take `limits.timeMs` at the most. */
export function libraryFunctions(limits: Pick<RoomLimits, 'timeMs'>): LibraryFunctions {
  const roomWake = wake(limits.timeMs);
  return {
    functions: {
      [LIBRARY_TEXT_FUNCTION]: () => LIBRARY_TEXT,
      [LIBRARY_WAKE_FUNCTION]: roomWake.ask,
      [LIBRARY_RANDOM_FUNCTION]: randomBytes,
      [LIBRARY_ADDRESS_FUNCTION]: address,
    },
    runEnded: roomWake.settle,
  };
}
