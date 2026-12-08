/**
 * The wall of the script rooms as a check of a browser host's build
 * (`./room-walls`): the engine a script runs in is on a room's worker
 * and nowhere else. A chunk of the build that holds a module of a
 * room's thread, and any file but the frame's own script that holds the
 * worker's text, fails the build and names what it found.
 */

import type { Plugin } from 'vite';
import { isFrameEntry, isOnRoomThreadAlone, isRoomWorkerText } from './room-walls';

/** `frameEntry` is the build's entry whose own script carries the worker's text. */
export function scriptRoomWallPlugin(frameEntry: string): Plugin {
  return {
    name: 'script-room-wall',
    generateBundle(_options, bundle) {
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk') continue;
        const inside = chunk.moduleIds.find(isOnRoomThreadAlone);
        if (inside !== undefined) {
          this.error(`A script's engine may be loaded by a room's worker alone; ${chunk.fileName} holds ${inside}.`);
        }
        if (!isFrameEntry(chunk.facadeModuleId, frameEntry) && chunk.moduleIds.some(isRoomWorkerText)) {
          this.error(`The script rooms' worker may ride in its frame's own script alone; ${chunk.fileName} holds it.`);
        }
      }
    },
  };
}
