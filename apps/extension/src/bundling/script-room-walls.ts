/**
 * The wall of the script rooms, said of a module's path — what the
 * build checks so the engine a script runs in is on a room's worker and
 * on no page's own thread.
 *
 * The room unit keeps what runs on a room's thread in three folders:
 * the engine, the runner that is evaluated inside it, and the library a
 * script is given there. The build bundles them, through the unit's
 * worker entry, into ONE text ({@link ROOM_WORKER_TEXT}); the sandbox
 * page's own script carries that text and starts workers from it. So a
 * module of those folders in any file the extension's pages or its
 * service worker load is a mistake, and so is the text in any file but
 * the sandbox page's own; either fails the build.
 */

const ROOM_UNIT = '/packages/script-room/src/';
const THREAD_FOLDERS = [`${ROOM_UNIT}engine/`, `${ROOM_UNIT}inside/`, `${ROOM_UNIT}library/`];

/** The module the build hands the rooms' worker to the sandbox page as: its default export is the worker's text. */
export const ROOM_WORKER_TEXT = 'virtual:room-worker-text';

/** What the build bundles into that text. */
export const ROOM_WORKER_ENTRY = '@openheaders/script-room/browser/room-worker-entry';

/** Whether a module is on a room's thread alone. */
export function isOnRoomThreadAlone(moduleId: string): boolean {
  const id = moduleId.replaceAll('\\', '/');
  return THREAD_FOLDERS.some((folder) => id.includes(folder));
}

/** Whether a module is the rooms' worker text, as the bundler names the module it was handed. */
export function isRoomWorkerText(moduleId: string): boolean {
  return moduleId.endsWith(ROOM_WORKER_TEXT);
}
