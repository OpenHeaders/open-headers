import { describe, expect, it } from 'vitest';

import { base64ByteLength, encodeBase64Bytes } from '../../src/utils/base64';

describe('base64ByteLength', () => {
  it.each([0, 1, 2, 3, 4, 5, 12, 255, 1024])('counts %i bytes without decoding them', (length) => {
    const bytes = Uint8Array.from({ length }, (_, at) => (at * 7 + 3) & 255);
    expect(base64ByteLength(encodeBase64Bytes(bytes))).toBe(length);
  });
});
