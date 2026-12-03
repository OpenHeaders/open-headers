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
 * This module is bundled to text by the unit's build
 * (`build/inside-text.mjs`) and is imported by no host.
 */

import { HOST_CALL_FUNCTION, RUN_FUNCTION } from '../protocol';
import { type HostRoad, runInside } from './run';

function isRoad(value: unknown): value is HostRoad {
  return typeof value === 'function';
}

const road: unknown = Reflect.get(globalThis, HOST_CALL_FUNCTION);
if (!isRoad(road)) throw new Error('the room was opened with no road to its host');

Object.defineProperty(globalThis, RUN_FUNCTION, {
  value: (runText: string) => runInside(runText, road),
  writable: false,
  configurable: false,
  enumerable: false,
});
