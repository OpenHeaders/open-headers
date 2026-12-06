/**
 * Arrival-trust store — one record a workspace under
 * `oh.ws.<id>.arrivalTrust`, read from host storage at each use. A read
 * that fails, or meets a value that is no record, holds the workspace;
 * a change that changes nothing writes nothing; changes that overlap do
 * not lose each other.
 */

import { type HostStorage, type StorageKey, setHostStorage, wsKeys } from '@openheaders/core/storage';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type LockRuntime, setLockRuntime } from '../../src/coordination';
import {
  holdCollections,
  holdWorkspace,
  readArrivalTrust,
  trustCollection,
  trustWorkspace,
} from '../../src/entity/arrival-trust-store';

class FifoLockRuntime implements LockRuntime {
  private queues = new Map<string, Array<() => void>>();
  private holders = new Set<string>();
  async request<T>(name: string, _options: { signal?: AbortSignal }, callback: () => Promise<T> | T): Promise<T> {
    if (this.holders.has(name)) {
      await new Promise<void>((resolve) => {
        const queue = this.queues.get(name) ?? [];
        queue.push(resolve);
        this.queues.set(name, queue);
      });
    }
    this.holders.add(name);
    try {
      return await callback();
    } finally {
      this.holders.delete(name);
      this.queues.get(name)?.shift()?.();
    }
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
      await Promise.resolve();
      if (fake.failReads) throw new Error('storage is away');
      return store.get(spec.key) as T | undefined;
    },
    async set<T>(spec: StorageKey<T>, value: T): Promise<void> {
      await Promise.resolve();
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

let storage: HostStorageFake;

beforeEach(() => {
  storage = createHostStorageFake();
  setHostStorage(storage);
  setLockRuntime(new FifoLockRuntime());
});

afterEach(() => {
  setLockRuntime(null);
});

describe('the key', () => {
  it('is the workspace’s own, on this device', () => {
    expect(wsKeys('w1').arrivalTrust).toEqual({ key: KEY_W1, area: 'local', sensitive: undefined });
  });
});

describe('readArrivalTrust', () => {
  it('holds nothing for a workspace with no record', async () => {
    expect(await readArrivalTrust('w1')).toEqual({ workspaceHeld: false, heldCollections: [] });
    expect(storage.writes).toEqual([]);
  });

  it('reads what was kept', async () => {
    storage.store.set(KEY_W1, { workspaceHeld: false, heldCollections: ['c1'] });
    expect(await readArrivalTrust('w1')).toEqual({ workspaceHeld: false, heldCollections: ['c1'] });
  });

  it('holds the workspace when the kept value is no record', async () => {
    storage.store.set(KEY_W1, ['c1']);
    expect(await readArrivalTrust('w1')).toEqual({ workspaceHeld: true, heldCollections: [] });
  });

  it('holds the workspace when storage cannot be read', async () => {
    storage.store.set(KEY_W1, { workspaceHeld: false, heldCollections: [] });
    storage.failReads = true;
    expect(await readArrivalTrust('w1')).toEqual({ workspaceHeld: true, heldCollections: [] });
  });
});

describe('a workspace, held and trusted', () => {
  it('holds a workspace, and only that one', async () => {
    await holdWorkspace('w1');
    expect(storage.store.get(KEY_W1)).toEqual({ workspaceHeld: true, heldCollections: [] });
    expect(await readArrivalTrust('w2')).toEqual({ workspaceHeld: false, heldCollections: [] });
    expect(storage.store.has(KEY_W2)).toBe(false);
  });

  it('trusts it once, and keeps a collection held by itself held', async () => {
    await holdWorkspace('w1');
    await holdCollections('w1', ['c1']);
    await trustWorkspace('w1');
    expect(storage.store.get(KEY_W1)).toEqual({ workspaceHeld: false, heldCollections: ['c1'] });
  });

  it('holds it again when the trust is taken back', async () => {
    await holdWorkspace('w1');
    await trustWorkspace('w1');
    await holdWorkspace('w1');
    expect(await readArrivalTrust('w1')).toEqual({ workspaceHeld: true, heldCollections: [] });
  });

  it('writes a readable record over one that was not, at the trust', async () => {
    storage.store.set(KEY_W1, 'damaged');
    await trustWorkspace('w1');
    expect(storage.store.get(KEY_W1)).toEqual({ workspaceHeld: false, heldCollections: [] });
  });
});

describe('collections, held and trusted', () => {
  it('holds the collections a door made, each once', async () => {
    await holdCollections('w1', ['c1', 'c2']);
    await holdCollections('w1', ['c2', 'c3']);
    expect(storage.store.get(KEY_W1)).toEqual({ workspaceHeld: false, heldCollections: ['c1', 'c2', 'c3'] });
  });

  it('trusts one and leaves the others held', async () => {
    await holdCollections('w1', ['c1', 'c2']);
    await trustCollection('w1', 'c1');
    expect(await readArrivalTrust('w1')).toEqual({ workspaceHeld: false, heldCollections: ['c2'] });
  });

  it('keeps the workspace held over a record that was not readable', async () => {
    storage.store.set(KEY_W1, { workspaceHeld: 'no' });
    await holdCollections('w1', ['c1']);
    expect(storage.store.get(KEY_W1)).toEqual({ workspaceHeld: true, heldCollections: ['c1'] });
  });

  it('keeps every collection of two changes that overlap', async () => {
    await Promise.all([holdCollections('w1', ['c1']), holdCollections('w1', ['c2']), holdWorkspace('w1')]);
    expect(storage.store.get(KEY_W1)).toEqual({ workspaceHeld: true, heldCollections: ['c1', 'c2'] });
  });
});

describe('a change that changes nothing', () => {
  it('writes nothing', async () => {
    await trustWorkspace('w1');
    await trustCollection('w1', 'c1');
    await holdCollections('w1', []);
    expect(storage.writes).toEqual([]);
    await holdWorkspace('w1');
    await holdWorkspace('w1');
    await holdCollections('w1', ['c1']);
    await holdCollections('w1', ['c1']);
    expect(storage.writes).toEqual([KEY_W1, KEY_W1]);
  });
});

describe('a change that fails', () => {
  it('throws to whoever asked when storage cannot be read', async () => {
    storage.failReads = true;
    await expect(trustWorkspace('w1')).rejects.toThrow('storage is away');
    await expect(holdCollections('w1', ['c1'])).rejects.toThrow('storage is away');
  });

  it('throws when the record cannot be kept, and the old one stands', async () => {
    await holdWorkspace('w1');
    storage.failWrites = true;
    await expect(trustWorkspace('w1')).rejects.toThrow('storage is full');
    expect(storage.store.get(KEY_W1)).toEqual({ workspaceHeld: true, heldCollections: [] });
  });
});
