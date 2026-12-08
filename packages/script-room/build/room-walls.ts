/**
 * The wall of the script rooms in a browser host's build, said of a
 * module's path — what such a build checks so the engine a script runs
 * in is on a room's worker and on no page's own thread.
 *
 * The unit keeps what runs on a room's thread in three folders: the
 * engine, the runner that is evaluated inside it, and the library a
 * script is given there. A browser host's build bundles them, through
 * the unit's worker entry, into ONE text ({@link ROOM_WORKER_TEXT},
 * `./room-worker-text`); the script of the rooms' frame carries that
 * text and starts workers from it. So a module of those folders in any
 * file a page or a service worker loads is a mistake, and so is the
 * text in any file but the frame's own script; either fails the build
 * (`./room-wall-plugin`).
 */

const ROOM_UNIT = '/packages/script-room/src/';
const THREAD_FOLDERS = [`${ROOM_UNIT}engine/`, `${ROOM_UNIT}inside/`, `${ROOM_UNIT}library/`];

/** The module a build hands the rooms' worker to the frame's script as: its default export is the worker's text. */
export const ROOM_WORKER_TEXT = 'virtual:room-worker-text';

/** What a build bundles into that text. */
export const ROOM_WORKER_ENTRY = '@openheaders/script-room/browser/room-worker-entry';

// A build's own path has backslashes on Windows, where the bundler names a module with slashes.
const slashed = (path: string): string => path.replaceAll('\\', '/');

/** Whether a module is on a room's thread alone. */
export function isOnRoomThreadAlone(moduleId: string): boolean {
  const id = slashed(moduleId);
  return THREAD_FOLDERS.some((folder) => id.includes(folder));
}

/** Whether a chunk's entry is the rooms' frame: a host's build names the frame by a path of its own machine. */
export function isFrameEntry(facadeModuleId: string | null, frameEntry: string): boolean {
  return facadeModuleId !== null && slashed(facadeModuleId) === slashed(frameEntry);
}

/** Whether a module is the rooms' worker text, as the bundler names the module it was handed. */
export function isRoomWorkerText(moduleId: string): boolean {
  return moduleId.endsWith(ROOM_WORKER_TEXT);
}
