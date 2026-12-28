/**
 * A joiner keeps a backend's word on its public links (the Permissions
 * plan — the roles page's "Anyone with the link" column): written from
 * the WELCOME that rode the backend's own wire, by that wire's record
 * id, on or off; dropped by a WELCOME that does not say; and still
 * standing after the wire closes, as the said acts are. A write the
 * storage refuses is said as a warning.
 *
 * The initiator is stubbed to capture what each wire hands it; the slot
 * and its writer run for real on a host-storage fake.
 */

import { BACKEND_REACH, HANDSHAKE_ROLES } from '@openheaders/core/protocol';
import { hostStorage, OH, setHostStorage } from '@openheaders/core/storage';
import type { BackendConnection } from '@openheaders/core/types';
import { logger } from '@openheaders/core/utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type OnServesPublicCopies = (serves: boolean | null) => void;
type WireListener = (wire: BackendWireHandle) => void;

const captured: Array<{ onServesPublicCopies?: OnServesPublicCopies }> = [];
const closeListeners: WireListener[] = [];

vi.mock('../../../src/sync/client/sync-handshake-initiator', () => ({
  createSyncHandshakeInitiator: (config: { onServesPublicCopies?: OnServesPublicCopies }) => {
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

import { setBackendReach, setBackendServesPublicCopies } from '@openheaders/core/backends';
import type { BackendWireHandle } from '../../../src/sync/client/backend-connection-manager';
import { installBackendSyncPlane } from '../../../src/sync/client/backend-sync-plane';
import { createSyncHandshakeForWire } from '../../../src/sync/client/backend-wire-handshake';

const WIRE_DEPS = { role: HANDSHAKE_ROLES.EXTENSION, getAgent: () => '@openheaders/extension@0.0.0' } as const;

const BACKEND_A = 'backend-aaaa';
const BACKEND_B = 'backend-bbbb';

function makeRecord(id: string): BackendConnection {
  return {
    id,
    label: '',
    url: 'ws://127.0.0.1:8137',
    authToken: '',
    autoConnect: true,
    enabled: true,
    addedAt: '2026-12-14T00:00:00.000Z',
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

function saidOf(index: number): OnServesPublicCopies {
  const said = captured[index]?.onServesPublicCopies;
  if (!said) throw new Error('the wire handed the initiator no onServesPublicCopies');
  return said;
}

async function expectKept(kept: Record<string, boolean>): Promise<void> {
  await vi.waitFor(async () => expect((await hostStorage.get(OH.backendPublicCopies)) ?? {}).toEqual(kept));
}

beforeEach(() => {
  captured.length = 0;
  setHostStorage(createHostStorageFake());
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("a wire's WELCOME and what its backend said of public links", () => {
  it('a backend that says on or off is kept by its own record id', async () => {
    createSyncHandshakeForWire(makeWire(BACKEND_A), WIRE_DEPS);
    createSyncHandshakeForWire(makeWire(BACKEND_B), WIRE_DEPS);

    saidOf(0)(true);
    saidOf(1)(false);

    await expectKept({ [BACKEND_A]: true, [BACKEND_B]: false });
  });

  it('a backend that says nothing holds no entry, and loses the one it had', async () => {
    createSyncHandshakeForWire(makeWire(BACKEND_A), WIRE_DEPS);
    createSyncHandshakeForWire(makeWire(BACKEND_B), WIRE_DEPS);
    saidOf(0)(false);
    saidOf(1)(false);
    await expectKept({ [BACKEND_A]: false, [BACKEND_B]: false });

    saidOf(0)(null);

    await expectKept({ [BACKEND_B]: false });
  });

  it('a word the storage refuses to keep is said as a warning', async () => {
    const warn = vi.spyOn(logger, 'warn').mockImplementation(() => undefined);
    const refused = new Error('storage write failed');
    setHostStorage({
      ...createHostStorageFake(),
      set: async () => {
        throw refused;
      },
    });
    createSyncHandshakeForWire(makeWire(BACKEND_A), WIRE_DEPS);

    saidOf(0)(true);

    await vi.waitFor(() =>
      expect(warn).toHaveBeenCalledWith(expect.any(String), 'backendPublicCopies write failed', refused),
    );
  });
});

describe("a wire's close and what its backend said of public links", () => {
  it("keeps the closed wire's entry: the word stands while the backend cannot be heard", async () => {
    closeListeners.length = 0;
    installBackendSyncPlane(WIRE_DEPS);
    await setBackendServesPublicCopies(BACKEND_A, false);
    await setBackendServesPublicCopies(BACKEND_B, true);
    await setBackendReach(BACKEND_A, BACKEND_REACH.LAN);

    for (const listener of closeListeners) listener(makeWire(BACKEND_A));
    // The close has run once the live slot beside it has let its entry go.
    await vi.waitFor(async () => expect(await hostStorage.get(OH.backendReach)).toEqual({}));

    await expectKept({ [BACKEND_A]: false, [BACKEND_B]: true });
  });
});
