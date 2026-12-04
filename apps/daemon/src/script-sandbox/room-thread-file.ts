/**
 * Where a server finds the entry of its rooms' threads — the one file
 * its own build writes for them (`vite.config.room-thread.ts`), shipped
 * beside the server's entries.
 *
 * "Beside" anchors on the entry script, the rule the web folder and the
 * HTTP/3 helper are found by: the bundler places this module in a
 * chunk, and both entries (`dist/main.js`, `dist/cli.js`) sit beside
 * the file. A run from sources finds none.
 *
 * The single-file build is never answered a file: everything that
 * binary runs is inside the binary, so a file beside it is not its own
 * to start a thread from.
 */

import { existsSync } from 'node:fs';
import * as path from 'node:path';
import { isSea } from 'node:sea';
import { pathToFileURL } from 'node:url';

/** The name the build writes the entry under, in the folder of the server's entries. */
export const ROOM_THREAD_FILE = 'room-thread.js';

/** The entry of this server's rooms' threads, or nothing where it has none. */
export function locateRoomThread(): URL | null {
  if (isSea()) return null;
  const entryScript = process.argv[1];
  if (entryScript === undefined) return null;
  const file = path.join(path.dirname(path.resolve(entryScript)), ROOM_THREAD_FILE);
  return existsSync(file) ? pathToFileURL(file) : null;
}
