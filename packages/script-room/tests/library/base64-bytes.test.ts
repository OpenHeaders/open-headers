/**
 * Bytes as base64 and back, against the platform's own writing of
 * them: every byte there is, every length around a group of three, and
 * a run of bytes longer than is made into a text at once.
 */

import { describe, expect, it } from 'vitest';
import { base64ToBytes, bytesToBase64 } from '../../src/library/base64-bytes';

function platformBase64(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('base64');
}

/** `length` bytes that go through every value, starting at `from`. */
function bytesFrom(from: number, length: number): Uint8Array {
  return Uint8Array.from({ length }, (_, at) => (from + at * 7) % 256);
}

describe('bytes as base64', () => {
  it.each([0, 1, 2, 3, 4, 5, 255, 256, 1023, 1024, 1025, 65_536, 100_003])(
    'writes %d bytes as the platform does, and reads them back',
    (length) => {
      const bytes = bytesFrom(length, length);
      const text = bytesToBase64(bytes);
      expect(text).toBe(platformBase64(bytes));
      expect(base64ToBytes(text)).toEqual(bytes);
    },
  );

  it('writes every byte there is', () => {
    const bytes = Uint8Array.from({ length: 256 }, (_, at) => at);
    expect(base64ToBytes(bytesToBase64(bytes))).toEqual(bytes);
  });

  it('writes a view of a longer buffer as its own bytes alone', () => {
    const whole = bytesFrom(3, 64);
    const view = whole.subarray(10, 30);
    expect(bytesToBase64(view)).toBe(platformBase64(view));
  });

  it('fails on a text that is no base64, as the platform does', () => {
    expect(() => base64ToBytes('not base64!')).toThrow();
  });
});
