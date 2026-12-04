/**
 * `crypto` for an engine that has none, as the script editor declares
 * it: random values and a random identifier. The randomness is the
 * platform's own, asked of the room (`../random`) — nothing inside an
 * engine can make it — and it crosses as base64, at once.
 *
 * A script is held to what a platform holds it to, under the platform's
 * own names for the two failures: only a view of whole numbers is
 * filled, and no more than 65,536 bytes in one call.
 */

import { base64ToBytes } from '../base64-bytes';
import { LIBRARY_RANDOM_FUNCTION } from '../names';
import { MOST_RANDOM_BYTES } from '../random-limit';
import { roomFunction } from './room-function';

const random = roomFunction(LIBRARY_RANDOM_FUNCTION);

/** The views a platform fills with random values: the ones of whole numbers. */
const WHOLE_NUMBER_VIEWS = [
  Int8Array,
  Uint8Array,
  Uint8ClampedArray,
  Int16Array,
  Uint16Array,
  Int32Array,
  Uint32Array,
  BigInt64Array,
  BigUint64Array,
] as const;

function randomBytes(count: number): Uint8Array {
  const answer = random(`${count}`);
  if (typeof answer !== 'string') throw new Error('the room answered no random bytes');
  return base64ToBytes(answer);
}

function getRandomValues<T extends ArrayBufferView>(view: T): T {
  if (!WHOLE_NUMBER_VIEWS.some((Kind) => view instanceof Kind)) {
    throw new DOMException('crypto.getRandomValues fills a view of whole numbers', 'TypeMismatchError');
  }
  if (view.byteLength > MOST_RANDOM_BYTES) {
    throw new DOMException(
      `crypto.getRandomValues fills ${MOST_RANDOM_BYTES} bytes at the most in one call`,
      'QuotaExceededError',
    );
  }
  new Uint8Array(view.buffer, view.byteOffset, view.byteLength).set(randomBytes(view.byteLength));
  return view;
}

const HEX = '0123456789abcdef';

/** A random identifier as the standard writes its fourth version: 122 random bits, the version and the variant fixed. */
function randomUUID(): string {
  const bytes = randomBytes(16);
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;

  let written = '';
  bytes.forEach((byte, at) => {
    if (at === 4 || at === 6 || at === 8 || at === 10) written += '-';
    written += HEX.charAt(byte >> 4) + HEX.charAt(byte & 0x0f);
  });
  return written;
}

export const crypto = { getRandomValues, randomUUID };
