/**
 * Where a server finds the entry of its rooms' threads — what its own
 * build made for them (`vite.config.room-thread.ts`), in the form its
 * distribution starts a thread from.
 *
 * A server run from Node has a FILE, shipped beside the server's
 * entries. "Beside" anchors on the entry script, the rule the web folder
 * and the HTTP/3 helper are found by: the bundler places this module in
 * a chunk, and both entries (`dist/main.js`, `dist/cli.js`) sit beside
 * the file. A run from sources finds none.
 *
 * The single-file build has a TEXT: everything that binary runs is
 * inside the binary, so the entry is an asset of it
 * (`scripts/pack-sea.mjs` embeds it), read into memory here and never
 * written to disk. A file beside that binary is not its own to start a
 * thread from and is never looked for; a binary packed without the text
 * has no entry.
 */

import { existsSync } from 'node:fs';
import * as path from 'node:path';
import { getAsset, isSea } from 'node:sea';
import { pathToFileURL } from 'node:url';
import type { RoomThreadEntry } from '@openheaders/script-room/node/worker-threads';

/** The name the build writes the entry under, in the folder of the server's entries. */
export const ROOM_THREAD_FILE = 'room-thread.js';

/** The name the single-file build's pass writes the entry's text under, and the name of its asset in the binary. */
export const ROOM_THREAD_TEXT = 'room-thread.cjs';

/** The entry of this server's rooms' threads, or nothing where it has none. */
export function locateRoomThread(): RoomThreadEntry | null {
  return isSea() ? embeddedText() : fileBesideEntryScript();
}

function embeddedText(): RoomThreadEntry | null {
  try {
    return { text: getAsset(ROOM_THREAD_TEXT, 'utf8') };
  } catch {
    // The binary carries no asset of that name.
    return null;
  }
}

function fileBesideEntryScript(): RoomThreadEntry | null {
  const entryScript = process.argv[1];
  if (entryScript === undefined) return null;
  const file = path.join(path.dirname(path.resolve(entryScript)), ROOM_THREAD_FILE);
  return existsSync(file) ? { file: pathToFileURL(file) } : null;
}
