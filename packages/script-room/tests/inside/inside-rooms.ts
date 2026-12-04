/**
 * A bare room with the inside evaluated in it, for the cases that hold
 * the inside itself: the road and the room's own functions handed in by
 * the case, a run handed to the pinned runner as text, and its result
 * read as a host reads it: the text it handed back, with the lines and
 * the test results the room's keeper kept of it.
 */

import { expect } from 'vitest';
import { type HostFunction, type HostFunctions, openRoom, type Room } from '../../src/engine/room';
import { INSIDE_RUNNER_TEXT } from '../../src/inside/built/runner-text';
import { libraryFunctions } from '../../src/library/room-functions';
import { narrowRoomLimits } from '../../src/limits';
import { HOST_CALL_FUNCTION, type RoomResult, type RoomRun, RUN_FUNCTION } from '../../src/protocol';
import { readRoomResult } from '../../src/received-result';
import { type RunKeeper, runKeeper } from '../../src/run-keeper';

export const MIB = 1024 * 1024;
export const LIMITS = narrowRoomLimits({ timeMs: 2000, memoryBytes: 32 * MIB });

const REQUEST = {
  method: 'GET',
  url: 'https://api.openheaders.io/v1/ping',
  headers: [],
  params: [],
  pathParams: [],
  body: { type: 'none' },
} as const;

export function oneShot(source: string): RoomRun {
  return { kind: 'pre-request', source, request: { ...REQUEST, headers: [], params: [], pathParams: [] } };
}

/** A host that notes each call's text and answers every one with `value`. */
export function notingHost(value: unknown = null) {
  const asked: string[] = [];
  const hostCall: HostFunction = async (call) => {
    asked.push(call);
    return JSON.stringify({ ok: true, value });
  };
  return { asked, hostCall };
}

/** The keeper each room opened here has. */
const keepers = new WeakMap<Room, RunKeeper>();

/** A room with the inside evaluated in it, over `hostCall` as its road and `own` as the room's own functions. */
export async function roomWithInside(
  hostCall: HostFunction = notingHost().hostCall,
  own: HostFunctions = libraryFunctions(LIMITS).functions,
): Promise<Room> {
  const keeper = runKeeper();
  const room = await openRoom(LIMITS, { ...own, [HOST_CALL_FUNCTION]: hostCall }, keeper.handBacks);
  expect(await room.run(INSIDE_RUNNER_TEXT)).toEqual({ outcome: 'no-text' });
  keepers.set(room, keeper);
  return room;
}

/** One run through the pinned runner; its result as a host reads it. */
export async function ran(room: Room, run: RoomRun): Promise<RoomResult> {
  const keeper = keepers.get(room);
  if (keeper === undefined) throw new Error('the room was not opened with the inside here');
  const outcome = await room.run(`${RUN_FUNCTION}(${JSON.stringify(JSON.stringify(run))})`, {
    begins: () => keeper.runBegins(),
  });
  const kept = keeper.runEnded();
  if (outcome.outcome !== 'text') throw new Error(`the run came to ${JSON.stringify(outcome)}`);
  const received = readRoomResult(outcome.text, LIMITS);
  if (!received.ok) throw new Error(received.error);
  return { ...received.result, assertions: kept.assertions, consoleLog: kept.consoleLog };
}

/** What a result's console lines say, a line each. */
export function lines(result: { consoleLog: Array<{ args: string[] }> }): string[] {
  return result.consoleLog.map((line) => line.args.join(' '));
}
