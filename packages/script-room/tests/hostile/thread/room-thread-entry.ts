/**
 * The entry of a room's thread — a worker thread that opens a fresh
 * room for each text it is sent and answers what the room came to. How
 * large this thread's stack is, is its starter's choice
 * (`./room-thread`); nothing here knows it.
 */

import { parentPort } from 'node:worker_threads';
import { openRoom, type RoomOutcome } from '../../../src/engine/room';
import { narrowRoomLimits, type RoomLimits } from '../../../src/limits';

/** One text for a room of its own, under the room's limits narrowed so. */
export interface ThreadRun {
  text: string;
  narrowing: Partial<RoomLimits>;
}

if (parentPort === null) throw new Error("a room's thread is started as a worker");
const starter = parentPort;

starter.on('message', async (run: ThreadRun) => {
  const room = await openRoom(narrowRoomLimits(run.narrowing));
  const outcome: RoomOutcome = await room.run(run.text);
  starter.postMessage(outcome);
});
