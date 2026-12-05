/**
 * Which globals a script is offered — the seam between an editor's
 * mount and the Monaco TS language service, which owns the declaration
 * (`../script-editor/sandbox-globals`, in the form the host's own room
 * has).
 *
 * The language service, once bootstrapped, installs the writer and
 * declares the surface every runtime shares at once, as it always did:
 * the first editor mounts with it in the program. Whether this host's
 * scripts run in the engine's room is the host's fact
 * (`scriptEngineRoom`), and it is read at an editor's mount, not here as
 * this code loads: a host declares it as its entry's own code runs, and
 * a bundler places the editor's code in a chunk that runs before that
 * (measured in the built extension). The first mount reads it once and,
 * where it is declared, writes the room's form over the shared one.
 *
 * Kept apart from the service module for the reason `./script-ambient`
 * is: an editor never imports Monaco's TypeScript contribution. A build
 * without the service has no writer, and the mount's read changes
 * nothing.
 */

import { getCapability } from '@openheaders/core/capabilities';
import { scriptGlobalsDts } from '../script-editor/sandbox-globals';

let writer: ((dts: string) => void) | null = null;
let read = false;

/** The language service installs its declaration writer here; the shared surface is declared at once. */
export function installScriptGlobalsWriter(write: (dts: string) => void): void {
  writer = write;
  write(scriptGlobalsDts(false));
}

/** An editor mounted: the host's fact is read, once for the page, and the room's surface declared where it holds. */
export function ensureScriptGlobals(): void {
  if (read) return;
  read = true;
  if (getCapability('scriptEngineRoom')?.() === true) writer?.(scriptGlobalsDts(true));
}
