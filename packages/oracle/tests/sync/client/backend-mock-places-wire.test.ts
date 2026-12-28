/**
 * A joiner keeps a backend's word about mocks (the mocks plan — the
 * place's declaration): that it runs them, and what a server says of
 * its one address for them. Each is written from the WELCOME that rode
 * the backend's own wire, by that wire's record id, and dropped when the
 * wire closes.
 *
 * The initiator is stubbed to capture what each wire hands it; the slot
 * and its writers run for real on a host-storage fake.
 */

import { HANDSHAKE_ROLES } from '@openheaders/core/protocol';
import { hostStorage, OH, setHostStorage } from '@openheaders/core/storage';
import type { BackendConnection } from '@openheaders/core/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type OnRunsMocks = (runs: boolean) => void;
type OnMocksAddress = (said: { address: string | null } | null) => void;
type WireListener = (wire: BackendWireHandle) => void;

const captured: Array<{ onRunsMocks?: OnRunsMocks; onMocksAddress?: OnMocksAddress }> = [];
const closeListeners: WireListener[] = [];

vi.mock('../../../src/sync/client/sync-handshake-initiator', () => ({
  createSyncHandshakeInitiator: (config: { onRunsMocks?: OnRunsMocks; onMocksAddress?: OnMocksAddress }) => {
    captured.push(config);
    return { refreshFanOut: vi.fn(), reset: vi.fn(), start: vi.fn(), handles: () => false, handle: vi.fn() };
  },
}));
vi.mock(import('../../../src/sync/client/backend-connection-manager'), async (importOriginal) => ({
  ...(await importOriginal()),
  subscribeOnWebSocketClose: (listener: WireListener) => {
    closeListeners.push(listener);
    return () => undefined;
  },
}));

import { setBackendMocksAddress, setBackendRunsMocks } from '@openheaders/core/backends';
import type { BackendWireHandle } from '../../../src/sync/client/backend-connection-manager';
import { installBackendSyncPlane } from '../../../src/sync/client/backend-sync-plane';
import { createSyncHandshakeForWire } from '../../../src/sync/client/backend-wire-handshake';

const WIRE_DEPS = { role: HANDSHAKE_ROLES.EXTENSION, getAgent: () => '@openheaders/extension@0.0.0' } as const;

const BACKEND_A = 'backend-aaaa';
const BACKEND_B = 'backend-bbbb';
const ADDRESS = 'https://mocks.openheaders.io';

function makeRecord(id: string): BackendConnection {
  return {
    id,
    label: '',
    url: 'ws://127.0.0.1:8137',
    authToken: '',
    autoConnect: true,
    enabled: true,
    addedAt: '2026-11-30T00:00:00.000Z',
    lastConnectedAt: null,
  };
}

function makeWire(backendId: string): BackendWireHandle {
  return {
    backendId,
    record: () => makeRecord(backendId),
    isLoopback: () => true,
    isConnected: () => true,
    send: () => true,
  };
}

function createHostStorageFake(): Parameters<typeof setHostStorage>[0] {
  const map = new Map<string, unknown>();
  return {
    get: async (spec) => map.get(spec.key) as never,
    getMany: async (specs) => {
      const out: Record<string, unknown> = {};
      for (const [k, spec] of Object.entries(specs)) out[k] = map.get(spec.key);
      return out as never;
    },
    set: async (spec, value) => {
      map.set(spec.key, value);
    },
    setMany: async (writes) => {
      for (const [spec, value] of writes) map.set(spec.key, value);
    },
    remove: async (specs) => {
      const list = Array.isArray(specs) ? specs : [specs];
      for (const spec of list) map.delete(spec.key);
    },
    getValidated: async () => null,
    getValidatedArray: async () => [],
    subscribe: () => () => undefined,
  };
}

function runsMocksOf(index: number): OnRunsMocks {
  const said = captured[index]?.onRunsMocks;
  if (!said) throw new Error('the wire handed the initiator no onRunsMocks');
  return said;
}

function mocksAddressOf(index: number): OnMocksAddress {
  const said = captured[index]?.onMocksAddress;
  if (!said) throw new Error('the wire handed the initiator no onMocksAddress');
  return said;
}

async function expectPlaces(places: Record<string, true>): Promise<void> {
  await vi.waitFor(async () => expect((await hostStorage.get(OH.backendMockPlaces)) ?? {}).toEqual(places));
}

async function expectAddresses(addresses: Record<string, string | null>): Promise<void> {
  await vi.waitFor(async () => expect((await hostStorage.get(OH.backendMockAddresses)) ?? {}).toEqual(addresses));
}

beforeEach(() => {
  captured.length = 0;
  setHostStorage(createHostStorageFake());
});

describe("a wire's WELCOME and the backends that run mocks", () => {
  it('a backend that says it runs mocks is kept by its own record id', async () => {
    createSyncHandshakeForWire(makeWire(BACKEND_A), WIRE_DEPS);
    createSyncHandshakeForWire(makeWire(BACKEND_B), WIRE_DEPS);

    runsMocksOf(1)(true);

    await expectPlaces({ [BACKEND_B]: true });
  });

  it('a backend that says nothing holds no entry, and loses the one it had', async () => {
    createSyncHandshakeForWire(makeWire(BACKEND_A), WIRE_DEPS);
    createSyncHandshakeForWire(makeWire(BACKEND_B), WIRE_DEPS);
    runsMocksOf(0)(true);
    runsMocksOf(1)(true);
    await expectPlaces({ [BACKEND_A]: true, [BACKEND_B]: true });

    runsMocksOf(0)(false);

    await expectPlaces({ [BACKEND_B]: true });
  });
});

describe("a wire's WELCOME and a server's address for its mocks", () => {
  it('an address and "none stated" are kept apart, each by its own record id', async () => {
    createSyncHandshakeForWire(makeWire(BACKEND_A), WIRE_DEPS);
    createSyncHandshakeForWire(makeWire(BACKEND_B), WIRE_DEPS);

    mocksAddressOf(0)({ address: ADDRESS });
    mocksAddressOf(1)({ address: null });

    await expectAddresses({ [BACKEND_A]: ADDRESS, [BACKEND_B]: null });
    await expectPlaces({});
  });

  it('a backend that says nothing holds no entry, and loses the one it had', async () => {
    createSyncHandshakeForWire(makeWire(BACKEND_A), WIRE_DEPS);
    createSyncHandshakeForWire(makeWire(BACKEND_B), WIRE_DEPS);
    mocksAddressOf(0)({ address: ADDRESS });
    mocksAddressOf(1)({ address: ADDRESS });
    await expectAddresses({ [BACKEND_A]: ADDRESS, [BACKEND_B]: ADDRESS });

    mocksAddressOf(0)(null);

    await expectAddresses({ [BACKEND_B]: ADDRESS });
  });
});

describe("a wire's close and what its backend said of mocks", () => {
  it("drops the closed wire's entries and leaves the others", async () => {
    closeListeners.length = 0;
    installBackendSyncPlane(WIRE_DEPS);
    await setBackendRunsMocks(BACKEND_A, true);
    await setBackendRunsMocks(BACKEND_B, true);
    await setBackendMocksAddress(BACKEND_A, { address: ADDRESS });
    await setBackendMocksAddress(BACKEND_B, { address: null });

    for (const listener of closeListeners) listener(makeWire(BACKEND_A));

    await expectPlaces({ [BACKEND_B]: true });
    await expectAddresses({ [BACKEND_B]: null });
  });
});
