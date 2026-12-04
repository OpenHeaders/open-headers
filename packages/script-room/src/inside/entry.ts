/**
 * The inside's entry — what the room evaluates once, before any script:
 * it takes the road to the host off the engine's global object as the
 * room put it there, and pins the runner beside it under one name
 * (`RUN_FUNCTION`). From then on a run is one text the host evaluates:
 * that name, called with the run as text.
 *
 * The road is held from this moment, so a script that puts another
 * function under the road's name changes nothing the runner does; and
 * the runner's name can be neither written over nor removed, so in an
 * engine that lives as long as a session a hook cannot stand in for the
 * runner of the hooks after it.
 *
 * The room's keeper is held from this moment too (`./says`): what a
 * run makes is said to the function the room put there, whatever a
 * script puts under its name afterwards.
 *
 * The room's own library is stood in for here too, under the function
 * of the room's that hands its texts in (`./library-stand-ins`): held
 * from this moment like the road. A run ends here, where its result is
 * handed back, and the library is told so: what a run left waiting in
 * it — a timer, a digest not yet asked for — ends with the run.
 *
 * This module is bundled to text by the unit's build
 * (`build/inside-text.mjs`) and is imported by no host.
 */

import { LIBRARY_TEXT_FUNCTION } from '../library/names';
import { HOST_CALL_FUNCTION, RUN_FUNCTION, RUN_SAYS_FUNCTION } from '../protocol';
import { type LibraryTextSource, standInForLibrary } from './library-stand-ins';
import { type HostRoad, runInside } from './run';
import { type RoomKeeper, saidTo } from './says';

function isRoad(value: unknown): value is HostRoad {
  return typeof value === 'function';
}

function isLibraryTextSource(value: unknown): value is LibraryTextSource {
  return typeof value === 'function';
}

function isKeeper(value: unknown): value is RoomKeeper {
  return typeof value === 'function';
}

const road: unknown = Reflect.get(globalThis, HOST_CALL_FUNCTION);
if (!isRoad(road)) throw new Error('the room was opened with no road to its host');

const libraryText: unknown = Reflect.get(globalThis, LIBRARY_TEXT_FUNCTION);
if (!isLibraryTextSource(libraryText)) throw new Error('the room was opened with no library');

const keeper: unknown = Reflect.get(globalThis, RUN_SAYS_FUNCTION);
if (!isKeeper(keeper)) throw new Error('the room was opened with no keeper of what a run makes');
const made = saidTo(keeper);

const library = standInForLibrary(libraryText);

async function ranToItsEnd(runText: string, road: HostRoad): Promise<string> {
  try {
    return await runInside(runText, road, made);
  } finally {
    library.runEnded();
  }
}

Object.defineProperty(globalThis, RUN_FUNCTION, {
  value: (runText: string) => ranToItsEnd(runText, road),
  writable: false,
  configurable: false,
  enumerable: false,
});
