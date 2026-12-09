/**
 * The answerer of `oh.arrivalTrust.*` — a person's four changes to what
 * this device holds back of a workspace. A call names its workspace and
 * is never answered for the active one; a host that keeps no trust
 * refuses; a change that cannot be kept answers its failure and the
 * record stands. The sync dispatcher, which also answers a peer's
 * frame, owns none of the four.
 */

import { type HostStorage, type StorageKey, setHostStorage } from '@openheaders/core/storage';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type LockRuntime, setLockRuntime } from '../../src/coordination';
import { holdCollections, holdWorkspace } from '../../src/entity/arrival-trust-store';
import { ARRIVAL_TRUST_RPC_TYPES, answerArrivalTrustRpc, isArrivalTrustRpc } from '../../src/rpc/arrival-trust-rpc';
import { dispatchSyncRpc } from '../../src/rpc/sync-rpc';
import { setOracleHostHooks } from '../../src/sync';

class DirectLockRuntime implements LockRuntime {
  async request<T>(_name: string, _options: { signal?: AbortSignal }, callback: () => Promise<T> | T): Promise<T> {
    return await callback();
  }
}

interface HostStorageFake extends HostStorage {
  store: Map<string, unknown>;
  writes: string[];
  failReads: boolean;
  failWrites: boolean;
}

function createHostStorageFake(): HostStorageFake {
  const store = new Map<string, unknown>();
  const fake = {
    store,
    writes: [] as string[],
    failReads: false,
    failWrites: false,
    async get<T>(spec: StorageKey<T>): Promise<T | undefined> {
      if (fake.failReads) throw new Error('storage is away');
      return store.get(spec.key) as T | undefined;
    },
    async set<T>(spec: StorageKey<T>, value: T): Promise<void> {
      if (fake.failWrites) throw new Error('storage is full');
      fake.writes.push(spec.key);
      store.set(spec.key, value);
    },
    async remove(specs: StorageKey<unknown> | ReadonlyArray<StorageKey<unknown>>): Promise<void> {
      for (const spec of Array.isArray(specs) ? specs : [specs]) store.delete(spec.key);
    },
    subscribe() {
      return () => {};
    },
  };
  return fake as unknown as HostStorageFake;
}

const KEY_W1 = 'oh.ws.w1.arrivalTrust';
const KEY_W2 = 'oh.ws.w2.arrivalTrust';
const HELD_WHOLE = { workspaceHeld: true, heldCollections: ['c1', 'c2'] };

/** Each of the four, asked in full for `w1` and its collection `c1`. */
const ASKED_IN_FULL = ARRIVAL_TRUST_RPC_TYPES.map((type) => ({ type, workspaceId: 'w1', uid: 'c1' }));

let storage: HostStorageFake;

beforeEach(async () => {
  storage = createHostStorageFake();
  setHostStorage(storage);
  setLockRuntime(new DirectLockRuntime());
  // A device a person is at, with another workspace active than the one asked for.
  setOracleHostHooks({
    keepsArrivalTrust: true,
    getActiveWorkspaceId: () => 'w2',
    peekActiveWorkspaceId: () => 'w2',
  });
  await holdWorkspace('w1');
  await holdCollections('w1', ['c1', 'c2']);
  await holdWorkspace('w2');
  storage.writes.length = 0;
});

afterEach(() => {
  setOracleHostHooks({});
  setLockRuntime(null);
});

describe('the four channels', () => {
  it('are the family, and nothing else is', () => {
    expect([...ARRIVAL_TRUST_RPC_TYPES]).toEqual([
      'oh.arrivalTrust.trustCollection',
      'oh.arrivalTrust.trustWorkspace',
      'oh.arrivalTrust.holdCollection',
      'oh.arrivalTrust.holdWorkspace',
    ]);
    for (const type of ARRIVAL_TRUST_RPC_TYPES) expect(isArrivalTrustRpc(type)).toBe(true);
    expect(isArrivalTrustRpc('oh.arrivalTrust.read')).toBe(false);
    expect(isArrivalTrustRpc('oh.sync.apply')).toBe(false);
    expect(isArrivalTrustRpc(undefined)).toBe(false);
  });
});

describe('a change asked by the person at the device', () => {
  it('trusts the workspace named, and leaves a collection held by itself held', async () => {
    expect(await answerArrivalTrustRpc('oh.arrivalTrust.trustWorkspace', { workspaceId: 'w1' })).toEqual({
      success: true,
    });
    expect(storage.store.get(KEY_W1)).toEqual({ workspaceHeld: false, heldCollections: ['c1', 'c2'] });
  });

  it('trusts one collection, and leaves the other and the workspace held', async () => {
    expect(await answerArrivalTrustRpc('oh.arrivalTrust.trustCollection', { workspaceId: 'w1', uid: 'c1' })).toEqual({
      success: true,
    });
    expect(storage.store.get(KEY_W1)).toEqual({ workspaceHeld: true, heldCollections: ['c2'] });
  });

  it('holds a workspace again when its trust is taken back', async () => {
    await answerArrivalTrustRpc('oh.arrivalTrust.trustWorkspace', { workspaceId: 'w1' });
    expect(await answerArrivalTrustRpc('oh.arrivalTrust.holdWorkspace', { workspaceId: 'w1' })).toEqual({
      success: true,
    });
    expect(storage.store.get(KEY_W1)).toEqual(HELD_WHOLE);
  });

  it('holds a collection again when its trust is taken back', async () => {
    await answerArrivalTrustRpc('oh.arrivalTrust.trustCollection', { workspaceId: 'w1', uid: 'c1' });
    expect(await answerArrivalTrustRpc('oh.arrivalTrust.holdCollection', { workspaceId: 'w1', uid: 'c1' })).toEqual({
      success: true,
    });
    expect(storage.store.get(KEY_W1)).toEqual({ workspaceHeld: true, heldCollections: ['c2', 'c1'] });
  });

  it('changes the workspace it names and no other, the active one least of all', async () => {
    for (const message of ASKED_IN_FULL) await answerArrivalTrustRpc(message.type, message);
    expect(storage.store.get(KEY_W2)).toEqual({ workspaceHeld: true, heldCollections: [] });
    expect(new Set(storage.writes)).toEqual(new Set([KEY_W1]));
  });
});

describe('a call that does not say what it changes', () => {
  it.each(ARRIVAL_TRUST_RPC_TYPES)(
    '%s with no workspace is refused, never answered for the active one',
    async (type) => {
      for (const workspaceId of [undefined, '', 7, null]) {
        expect(await answerArrivalTrustRpc(type, { workspaceId, uid: 'c1' })).toEqual({
          success: false,
          error: 'missing workspaceId',
        });
      }
      expect(storage.writes).toEqual([]);
    },
  );

  it.each(['oh.arrivalTrust.trustCollection', 'oh.arrivalTrust.holdCollection'] as const)(
    '%s with no collection is refused, and the workspace is not changed in its place',
    async (type) => {
      for (const uid of [undefined, '', ['c1']]) {
        expect(await answerArrivalTrustRpc(type, { workspaceId: 'w1', uid })).toEqual({
          success: false,
          error: 'missing uid',
        });
      }
      expect(storage.writes).toEqual([]);
    },
  );
});

describe('a host that keeps no trust', () => {
  it.each([{}, { keepsArrivalTrust: false }])('refuses the four and writes nothing (%j)', async (hooks) => {
    setOracleHostHooks(hooks);
    for (const message of ASKED_IN_FULL) {
      expect(await answerArrivalTrustRpc(message.type, message)).toEqual({
        success: false,
        error: 'this host keeps no trust at arrival',
      });
    }
    expect(storage.writes).toEqual([]);
    expect(storage.store.get(KEY_W1)).toEqual(HELD_WHOLE);
  });
});

describe('a change that cannot be kept', () => {
  it('answers the failure, and the record stands', async () => {
    storage.failWrites = true;
    expect(await answerArrivalTrustRpc('oh.arrivalTrust.trustWorkspace', { workspaceId: 'w1' })).toEqual({
      success: false,
      error: 'storage is full',
    });
    expect(storage.store.get(KEY_W1)).toEqual(HELD_WHOLE);
  });

  it('answers the failure when the record cannot be read', async () => {
    storage.failReads = true;
    expect(await answerArrivalTrustRpc('oh.arrivalTrust.trustCollection', { workspaceId: 'w1', uid: 'c1' })).toEqual({
      success: false,
      error: 'storage is away',
    });
    expect(storage.writes).toEqual([]);
  });
});

describe('the sync dispatcher, which answers a peer’s frame too', () => {
  it('owns none of the four, for a peer or for the host’s own window', () => {
    for (const message of ASKED_IN_FULL) {
      expect(dispatchSyncRpc(message, { userId: 'peer-user', deviceId: 'peer-device' })).toBeNull();
      expect(dispatchSyncRpc(message)).toBeNull();
    }
    expect(storage.writes).toEqual([]);
    expect(storage.store.get(KEY_W1)).toEqual(HELD_WHOLE);
  });
});
