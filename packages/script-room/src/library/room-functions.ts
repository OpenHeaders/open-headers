/**
 * The room's own functions — what the library inside the engine needs
 * from outside it. Each is a host function like any other of the wall's
 * (`../engine/text-wall`: one text in, one text out), and each is the
 * unit's own code, the same on every host: a host's answerer never sees
 * a call to one, and none counts among a run's calls to its host.
 *
 * The library's text itself is the first of them: it is handed in when
 * a script first touches a library name, so a room whose scripts touch
 * none never evaluates it.
 */

import type { HostFunctions } from '../engine/text-wall';
import { LIBRARY_TEXT } from './built/library-text';
import { LIBRARY_TEXT_FUNCTION } from './names';

export const LIBRARY_FUNCTIONS: HostFunctions = {
  [LIBRARY_TEXT_FUNCTION]: () => LIBRARY_TEXT,
};
