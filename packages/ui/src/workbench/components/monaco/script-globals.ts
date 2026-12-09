/**
 * Which globals a script is offered — the seam between a script
 * buffer's editor and the Monaco TS language service, which owns the
 * declaration (`../script-editor/sandbox-globals`, in the form of the
 * room the script runs in).
 *
 * The language service, once bootstrapped, installs the writer and
 * declares at once the form asked for so far: the surface every runtime
 * shares, until an editor says otherwise. Whether a script runs in the
 * engine's room is its editor's to say (`../script-editor/
 * use-script-engine-room`: the host's fact and the workspace's mode,
 * read as the editor renders and not here as this code loads — a host
 * declares its fact as its entry's own code runs, and a bundler places
 * the editor's code in a chunk that runs before that, measured in the
 * built extension). The form is written when it changes, and is one
 * for the page: every script buffer a page shows is of the workspace
 * it shows.
 *
 * Kept apart from the service module for the reason `./script-ambient`
 * is: an editor never imports Monaco's TypeScript contribution. A build
 * without the service has no writer, and what an editor says changes
 * nothing.
 */

import { scriptGlobalsDts } from '../script-editor/sandbox-globals';

let writer: ((dts: string) => void) | null = null;
/** Whether the form to declare is the engine room's. */
let roomForm = false;

/** The language service installs its declaration writer here; the form asked for so far is declared at once. */
export function installScriptGlobalsWriter(write: (dts: string) => void): void {
  writer = write;
  write(scriptGlobalsDts(roomForm));
}

/** A script buffer's editor says where its script runs: the engine room's surface is declared, or the shared one. */
export function declareScriptGlobals(engineRoom: boolean): void {
  if (engineRoom === roomForm) return;
  roomForm = engineRoom;
  writer?.(scriptGlobalsDts(engineRoom));
}
