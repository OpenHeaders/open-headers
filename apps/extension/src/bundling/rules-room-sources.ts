/**
 * The rules' room over a watch session — what says the room built
 * earlier in the session is still the room.
 *
 * The room's build holds the engine and takes many times longer than a
 * save's rebuild of the pages, and the build tool empties the output
 * folder at every rebuild. So a watch session builds the room once,
 * keeps it beside the output and copies it in at each rebuild; it is
 * built again only after a save of a file it was built from. That is
 * the app's own files alone: an installed package does not change under
 * a running session.
 *
 * Said of stamps a caller reads, so nothing here touches the disk.
 */

import { isBundlerHelper } from './rules-room-walls';

/** A file as it stood when it was read. */
export interface SourceStamp {
  modifiedAt: number;
  size: number;
}

/** A file as it stands now; `null` when it is gone. */
export type ReadSourceStamp = (file: string) => SourceStamp | null;

/** The app's own files a room was built from, each as it stood when the build read it. */
export type RoomSources = ReadonlyMap<string, SourceStamp>;

/**
 * The file a module of the room's build is read from, when that file is
 * the app's own; `null` for a bundler's helper and an installed package.
 */
export function roomSourceFile(moduleId: string): string | null {
  if (isBundlerHelper(moduleId)) return null;
  const file = moduleId.split('?')[0];
  return file.replaceAll('\\', '/').includes('/node_modules/') ? null : file;
}

/**
 * Whether a room built from these files is still the room: each stands
 * as it was read. A room built from nothing was never built.
 */
export function roomSourcesStand(builtFrom: RoomSources, readStamp: ReadSourceStamp): boolean {
  if (builtFrom.size === 0) return false;
  for (const [file, stamp] of builtFrom) {
    const now = readStamp(file);
    if (now === null || now.modifiedAt !== stamp.modifiedAt || now.size !== stamp.size) return false;
  }
  return true;
}
