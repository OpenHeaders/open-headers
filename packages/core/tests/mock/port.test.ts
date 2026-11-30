import { describe, expect, it } from 'vitest';
import { FIRST_MOCK_PORT, nextMockPort } from '../../src/mock';
import { EPHEMERAL_PORT_START } from '../../src/utils/port';

describe('nextMockPort', () => {
  it('gives the first mock the first port', () => {
    expect(nextMockPort([])).toBe(FIRST_MOCK_PORT);
  });

  it('gives the next number no mock holds, filling a gap', () => {
    expect(nextMockPort([FIRST_MOCK_PORT])).toBe(FIRST_MOCK_PORT + 1);
    expect(nextMockPort([FIRST_MOCK_PORT, FIRST_MOCK_PORT + 1, FIRST_MOCK_PORT + 3])).toBe(FIRST_MOCK_PORT + 2);
  });

  it('is not moved by a port below the first', () => {
    expect(nextMockPort([3000, 8137, 8138])).toBe(FIRST_MOCK_PORT);
  });

  it('gives none once every port below the ephemeral range is held', () => {
    const held = Array.from({ length: EPHEMERAL_PORT_START - FIRST_MOCK_PORT }, (_, i) => FIRST_MOCK_PORT + i);
    expect(nextMockPort(held)).toBeNull();
    expect(nextMockPort(held.slice(0, -1))).toBe(EPHEMERAL_PORT_START - 1);
  });
});
