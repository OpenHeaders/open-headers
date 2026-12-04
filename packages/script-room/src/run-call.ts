/**
 * One run as the text a host evaluates — in a room the inside was
 * evaluated in (`./inside/entry`), a run is the runner's one name called
 * with the run as one text. The run is written as data twice over: once
 * as the text the runner reads, once more as the literal that holds that
 * text, so nothing a run carries (a script's source, a response's body)
 * is read as code by the engine before the runner has it.
 *
 * The host's side only: the inside bundles none of this.
 */

import { type RoomRun, RUN_FUNCTION } from './protocol';

export function runCallText(run: RoomRun): string {
  return `${RUN_FUNCTION}(${JSON.stringify(JSON.stringify(run))})`;
}
