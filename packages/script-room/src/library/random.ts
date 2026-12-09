/**
 * The room's randomness — bytes from the platform's own source, which
 * nothing inside the engine can stand in for. Asked with a whole number
 * of bytes, no more than one ask may take (`./random-limit`), it
 * answers that many as base64, at once.
 *
 * Any other ask fails, and a script that made it reads the wall's one
 * sentence: no number a script writes makes the host set aside more
 * than that many bytes.
 */

import type { HostFunction } from '../engine/text-wall';
import { bytesToBase64 } from './base64-bytes';
import { MOST_RANDOM_BYTES } from './random-limit';
import { wholeNumberOf } from './whole-number';

export const randomBytes: HostFunction = (text) => {
  const count = wholeNumberOf(text);
  if (count === undefined || count > MOST_RANDOM_BYTES) {
    throw new Error('an ask for random bytes that names no number of them a room gives');
  }
  return bytesToBase64(crypto.getRandomValues(new Uint8Array(count)));
};
