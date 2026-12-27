import { describe, expect, it } from 'vitest';
import { runningMockAddress } from '../../src/mock';

describe('runningMockAddress', () => {
  it('is the first address that answers, an IPv6 literal in its brackets', () => {
    expect(runningMockAddress({ addresses: ['127.0.0.1', '::1'], port: 8141 })).toBe('http://127.0.0.1:8141');
    expect(runningMockAddress({ addresses: ['::1'], port: 9000 })).toBe('http://[::1]:9000');
    expect(runningMockAddress({ addresses: [], port: 8141 })).toBeNull();
  });
});
