/**
 * The door for mocks a host is composed with: none where it names no
 * mocks; a port a mock where it hands its rule for who may call; one
 * address with a path a mock where a server states it — and no door,
 * with the word that says so, where a server states none. A server's
 * paths come from a secret made once and kept in host storage.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ slots: new Map<string, unknown>() }));

vi.mock('@openheaders/core/storage', () => ({
  hostStorage: {
    get: async (key: string) => h.slots.get(key),
    set: async (key: string, value: unknown) => {
      h.slots.set(key, value);
    },
  },
  OH: { mockPathSecret: 'oh.mockPathSecret' },
}));

import { setHostLogger } from '@openheaders/core/logger';
import { composeMockDoor, type MocksConfig, mockWayOutOf, servedMocksWord } from '../../../src/daemon/mock-door';
import type { MockDoor } from '../../../src/mock';
import { hand, localPolicy } from '../_mock-fixtures';

setHostLogger({ debug: () => {}, info: () => {}, warn: () => {}, error: () => {} });

const ADDRESS = 'https://mocks.openheaders.io';

function served(address: string | null): MocksConfig {
  return { served: { address, stated: address !== null, host: '127.0.0.1', port: 0 } };
}

let doors: MockDoor[] = [];

async function compose(mocks: MocksConfig | undefined): Promise<MockDoor | null> {
  const door = await composeMockDoor(mocks, { peerOf: () => '203.0.113.7', onChanged: () => {}, onCalls: () => {} });
  if (door !== null) doors.push(door);
  return door;
}

/** The whole address a door's Start answers for the fixtures' mock; `null` where it answers none. */
async function startedAddress(door: MockDoor | null): Promise<string | null> {
  const started = await door?.start(hand(), 0);
  if (started?.ok !== true) throw new Error('not started');
  return started.address ?? null;
}

beforeEach(() => {
  h.slots.clear();
});

afterEach(async () => {
  await Promise.all(doors.map((door) => door.dispose()));
  doors = [];
});

describe('a host that names no mocks', () => {
  it('has no door and says nothing', async () => {
    expect(await compose(undefined)).toBeNull();
    expect(servedMocksWord(undefined)).toBeUndefined();
  });
});

describe('a host that hands its rule for who may call', () => {
  it('answers a port a mock, gives no whole address, and says no word of an address', async () => {
    const mocks: MocksConfig = { policy: localPolicy };
    expect(await startedAddress(await compose(mocks))).toBeNull();
    expect(servedMocksWord(mocks)).toBeUndefined();
    expect(h.slots.size).toBe(0);
  });
});

describe('a server', () => {
  it('with no address stated has no door, says so, and makes no secret', async () => {
    expect(await compose(served(null))).toBeNull();
    expect(servedMocksWord(served(null))).toEqual({ address: null });
    expect(h.slots.size).toBe(0);
  });

  it('with its address stated answers a mock at a path under it, and says the address', async () => {
    const address = await startedAddress(await compose(served(ADDRESS)));
    expect(address).toMatch(/^https:\/\/mocks\.openheaders\.io\/notes-[a-z0-9]{8}$/);
    expect(servedMocksWord(served(ADDRESS))).toEqual({ address: ADDRESS });
  });

  it('makes its secret once: a mock answers at the same address after a restart', async () => {
    const first = await startedAddress(await compose(served(ADDRESS)));
    const secret = h.slots.get('oh.mockPathSecret');
    expect(Buffer.from(String(secret), 'base64')).toHaveLength(32);
    expect(await startedAddress(await compose(served(ADDRESS)))).toBe(first);
    expect(h.slots.get('oh.mockPathSecret')).toBe(secret);
  });

  it('with another secret answers the same mock at another address', async () => {
    const first = await startedAddress(await compose(served(ADDRESS)));
    h.slots.clear();
    expect(await startedAddress(await compose(served(ADDRESS)))).not.toBe(first);
  });
});

describe('the way out for a call that names another place', () => {
  const wayOut = () => {
    throw new Error('never asked');
  };

  it('is the one a host that hands its rule handed, and none where it handed none', () => {
    expect(mockWayOutOf({ policy: localPolicy, wayOut })).toBe(wayOut);
    expect(mockWayOutOf({ policy: localPolicy })).toBeNull();
  });

  it('is none for a server, whatever its address, and for a host that names no mocks', () => {
    expect(mockWayOutOf(served(ADDRESS))).toBeNull();
    expect(mockWayOutOf(served(null))).toBeNull();
    expect(mockWayOutOf(undefined)).toBeNull();
  });
});
