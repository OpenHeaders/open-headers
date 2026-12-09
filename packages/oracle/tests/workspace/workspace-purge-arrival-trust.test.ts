/**
 * A workspace that goes takes its arrival-trust record with it: the same
 * workspace come again starts from what its door marks, never from a
 * trust given to the one before.
 */

import { type HostStorage, type StorageKey, setHostStorage } from '@openheaders/core/storage';
import { beforeEach, describe, expect, it } from 'vitest';
import { type BlobBackend, setBlobBackend } from '../../src/files/blob-backend';
import { purgeWorkspaceData } from '../../src/workspace/workspace-coordinator';

const unused = async (): Promise<never> => {
  throw new Error('unused');
};

const noBlobs: BlobBackend = {
  put: unused,
  get: unused,
  getByHash: unused,
  list: unused,
  delete: unused,
  rename: unused,
  async clearWorkspace() {},
};

function createHostStorageFake(): HostStorage & { store: Map<string, unknown> } {
  const store = new Map<string, unknown>();
  const fake = {
    store,
    async get<T>(spec: StorageKey<T>): Promise<T | undefined> {
      return store.get(spec.key) as T | undefined;
    },
    async set<T>(spec: StorageKey<T>, value: T): Promise<void> {
      store.set(spec.key, value);
    },
    async remove(specs: StorageKey<unknown> | ReadonlyArray<StorageKey<unknown>>): Promise<void> {
      for (const spec of Array.isArray(specs) ? specs : [specs]) store.delete(spec.key);
    },
    subscribe() {
      return () => {};
    },
  };
  return fake as unknown as HostStorage & { store: Map<string, unknown> };
}

let storage: ReturnType<typeof createHostStorageFake>;

beforeEach(() => {
  storage = createHostStorageFake();
  setHostStorage(storage);
  setBlobBackend(noBlobs);
});

describe('purgeWorkspaceData', () => {
  it('removes the removed workspace’s arrival-trust record and leaves another’s', async () => {
    storage.store.set('oh.ws.w1.arrivalTrust', { workspaceHeld: false, heldCollections: ['c1'] });
    storage.store.set('oh.ws.w2.arrivalTrust', { workspaceHeld: true, heldCollections: [] });
    await purgeWorkspaceData(['w1']);
    expect(storage.store.has('oh.ws.w1.arrivalTrust')).toBe(false);
    expect(storage.store.get('oh.ws.w2.arrivalTrust')).toEqual({ workspaceHeld: true, heldCollections: [] });
  });

  it('takes what an earlier build’s "scripts" reminder left under the removed workspace', async () => {
    storage.store.set('oh.ws.w1.requestScriptsReviewPending', ['req00001']);
    storage.store.set('oh.ws.w2.requestScriptsReviewPending', ['req00002']);
    await purgeWorkspaceData(['w1']);
    expect(storage.store.has('oh.ws.w1.requestScriptsReviewPending')).toBe(false);
    expect(storage.store.get('oh.ws.w2.requestScriptsReviewPending')).toEqual(['req00002']);
  });
});
