/**
 * Who may call a mock on a server: the Host is the stated address and
 * no other; without being named, our extension alone. And the eight
 * letters of a mock's path: the same for the same mock under the same
 * secret, another under another.
 */

import { CHROMIUM_EXTENSION_IDS } from '@openheaders/core/protocol';
import { describe, expect, it } from 'vitest';
import { createMockPathLetters, createServerMockPolicy } from '../../src/mock';

describe("a server's Host", () => {
  it('is the stated host name, with or without the port of its scheme', () => {
    const policy = createServerMockPolicy('https://mocks.openheaders.io');
    for (const host of ['mocks.openheaders.io', 'MOCKS.openheaders.io', 'mocks.openheaders.io:443']) {
      expect(policy.ownsHost(host), host).toBe(true);
    }
    for (const host of [
      undefined,
      '',
      'oh.openheaders.io',
      'mocks.openheaders.io:8139',
      'mocks.openheaders.io.attacker.openheaders.io',
      'localhost',
      '127.0.0.1',
    ]) {
      expect(policy.ownsHost(host), String(host)).toBe(false);
    }
  });

  it('is the stated port where the address is a port of its own', () => {
    const policy = createServerMockPolicy('http://192.168.1.20:8139');
    expect(policy.ownsHost('192.168.1.20:8139')).toBe(true);
    for (const host of ['192.168.1.20', '192.168.1.20:8137', '192.168.1.21:8139', 'localhost:8139']) {
      expect(policy.ownsHost(host), host).toBe(false);
    }
  });

  it('answers to localhost and the loopback literal alike where the address is on this computer', () => {
    const policy = createServerMockPolicy('http://127.0.0.1:8139');
    for (const host of ['127.0.0.1:8139', 'localhost:8139']) expect(policy.ownsHost(host), host).toBe(true);
    for (const host of ['127.0.0.1:8137', 'localhost', 'mocks.localhost:8139']) {
      expect(policy.ownsHost(host), host).toBe(false);
    }
  });
});

describe('an origin no mock names', () => {
  const policy = createServerMockPolicy('https://mocks.openheaders.io');

  it('is allowed when it is our extension', () => {
    expect(policy.allowsOrigin(`chrome-extension://${CHROMIUM_EXTENSION_IDS[0]}`)).toBe(true);
    expect(policy.allowsOrigin('moz-extension://2c5b8f1e-0d3a-4b6c-9e7f-1a2b3c4d5e6f')).toBe(true);
  });

  it('is refused for every page: the app itself, this computer, the mocks address, a blank origin', () => {
    for (const origin of [
      'https://oh.openheaders.io',
      'https://mocks.openheaders.io',
      'http://localhost:3000',
      'http://127.0.0.1:8139',
      'chrome-extension://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      'null',
    ]) {
      expect(policy.allowsOrigin(origin), origin).toBe(false);
    }
  });
});

describe("the eight letters of a mock's path", () => {
  const secret = Buffer.alloc(32, 7);

  it('are eight of a to z and 0 to 9, the same each time for one mock under one secret', () => {
    const letters = createMockPathLetters(secret)('workspace-1', 'mock0001');
    expect(letters).toMatch(/^[a-z0-9]{8}$/);
    expect(createMockPathLetters(Buffer.alloc(32, 7))('workspace-1', 'mock0001')).toBe(letters);
  });

  it('differ by mock, by workspace and by secret', () => {
    const lettersOf = createMockPathLetters(secret);
    const seen = new Set([
      lettersOf('workspace-1', 'mock0001'),
      lettersOf('workspace-1', 'mock0002'),
      lettersOf('workspace-2', 'mock0001'),
      createMockPathLetters(Buffer.alloc(32, 8))('workspace-1', 'mock0001'),
    ]);
    expect(seen.size).toBe(4);
  });
});
