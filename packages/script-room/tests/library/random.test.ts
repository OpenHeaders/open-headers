/**
 * The room's randomness, outside the engine: as many bytes as were
 * asked for, never the same twice, and never more than one ask may
 * take, whatever the text of the ask.
 */

import { describe, expect, it } from 'vitest';
import { base64ToBytes } from '../../src/library/base64-bytes';
import { randomBytes } from '../../src/library/random';
import { MOST_RANDOM_BYTES } from '../../src/library/random-limit';
import { wholeNumberOf } from '../../src/library/whole-number';

function answered(text: string): Uint8Array {
  const answer = randomBytes(text);
  if (typeof answer !== 'string') throw new Error('random bytes are answered at once');
  return base64ToBytes(answer);
}

describe("the room's randomness", () => {
  it.each([0, 1, 16, 1000, MOST_RANDOM_BYTES])('answers %d bytes when asked for that many', (count) => {
    expect(answered(`${count}`)).toHaveLength(count);
  });

  it('answers other bytes each time, and every byte there is among enough of them', () => {
    expect(answered('32')).not.toEqual(answered('32'));
    expect(new Set(answered(`${MOST_RANDOM_BYTES}`)).size).toBe(256);
  });

  it.each([`${MOST_RANDOM_BYTES + 1}`, '1000000000', '9'.repeat(400), '', '-1', '1.5', '1e3', ' 16', '16 ', 'many'])(
    'fails an ask of %j, which names no number of bytes a room gives',
    (text) => {
      expect(() => randomBytes(text)).toThrow();
    },
  );
});

describe('a whole number as a text asks for it', () => {
  it.each([
    ['0', 0],
    ['7', 7],
    ['007', 7],
    ['65536', 65_536],
  ])('reads %j as %d', (text, number) => {
    expect(wholeNumberOf(text)).toBe(number);
  });

  it('reads a number too long to hold as infinity', () => {
    expect(wholeNumberOf('9'.repeat(400))).toBe(Number.POSITIVE_INFINITY);
  });

  it.each(['', ' ', '-1', '+1', '1.0', '1e3', '0x10', '1 ', 'NaN', 'Infinity', '١٢'])(
    'reads %j as no number',
    (text) => {
      expect(wholeNumberOf(text)).toBeUndefined();
    },
  );
});
