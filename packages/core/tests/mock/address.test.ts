import { describe, expect, it } from 'vitest';
import { runningMockAddress, savedMockAddress } from '../../src/mock';

describe('runningMockAddress', () => {
  it('is the first address that answers, an IPv6 literal in its brackets', () => {
    expect(runningMockAddress({ addresses: ['127.0.0.1', '::1'], port: 8141 })).toBe('http://127.0.0.1:8141');
    expect(runningMockAddress({ addresses: ['::1'], port: 9000 })).toBe('http://[::1]:9000');
    expect(runningMockAddress({ addresses: [], port: 8141 })).toBeNull();
  });
});

describe('savedMockAddress', () => {
  it('is the address the mock answers on once the desktop app starts it at its saved port', () => {
    expect(savedMockAddress(8141)).toBe('http://127.0.0.1:8141');
    expect(savedMockAddress(8141)).toBe(runningMockAddress({ addresses: ['127.0.0.1', '::1'], port: 8141 }));
  });
});
