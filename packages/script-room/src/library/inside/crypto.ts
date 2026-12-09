/**
 * `crypto` for an engine that has none, as the script editor declares
 * it: random values, a random identifier, and `subtle` (`./subtle`).
 * The randomness is the platform's own, asked of the room
 * (`./room-random`).
 *
 * A script is held to what a platform holds it to, under the platform's
 * own names for the two failures: only a view of whole numbers is
 * filled, and no more than 65,536 bytes in one call.
 */

import { MOST_RANDOM_BYTES } from '../random-limit';
import { randomBytes } from './room-random';
import { subtle } from './subtle';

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

export const crypto = { getRandomValues, randomUUID, subtle };
