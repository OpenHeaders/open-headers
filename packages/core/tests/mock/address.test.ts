import { describe, expect, it } from 'vitest';
import { mockAddressTail, runningMockAddress, savedMockAddress } from '../../src/mock';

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

describe('a mock its place answers at a path of the place’s one address', () => {
  it('is that whole address, whatever port and hosts ride beside it', () => {
    const served = {
      addresses: ['mocks.openheaders.io'],
      port: 443,
      address: 'https://mocks.openheaders.io/notes-7f3k9q2m',
    };
    expect(runningMockAddress(served)).toBe('https://mocks.openheaders.io/notes-7f3k9q2m');
  });
});

describe('mockAddressTail', () => {
  it('is the port of a mock that answers at a port of its own', () => {
    expect(mockAddressTail('http://127.0.0.1:8141')).toBe(':8141');
    expect(mockAddressTail('http://[::1]:9000')).toBe(':9000');
  });

  it('is the path of a mock that answers at a path of its place’s address', () => {
    expect(mockAddressTail('https://mocks.openheaders.io/notes-7f3k9q2m')).toBe('/notes-7f3k9q2m');
    expect(mockAddressTail('http://127.0.0.1:8139/notes-7f3k9q2m')).toBe('/notes-7f3k9q2m');
  });

  it('is the host where an address names neither, and the text itself where it is no address', () => {
    expect(mockAddressTail('https://mocks.openheaders.io')).toBe('mocks.openheaders.io');
    expect(mockAddressTail('not an address')).toBe('not an address');
  });
});
