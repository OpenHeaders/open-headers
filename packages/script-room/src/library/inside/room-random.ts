/**
 * Random bytes as the library gets them — asked of the room
 * (`../random`), since nothing inside an engine can make them, and
 * answered at once as base64.
 */

import { LIBRARY_RANDOM_FUNCTION } from '../names';
import { base64ToBytes } from './engine-base64';
import { roomFunction } from './room-function';

const random = roomFunction(LIBRARY_RANDOM_FUNCTION);

/** `count` random bytes: no more than one ask of the room gives (`MOST_RANDOM_BYTES`), which its caller holds a script to. */
export function randomBytes(count: number): Uint8Array<ArrayBuffer> {
  const answer = random(`${count}`);
  if (typeof answer !== 'string') throw new Error('the room answered no random bytes');
  return base64ToBytes(answer);
}
