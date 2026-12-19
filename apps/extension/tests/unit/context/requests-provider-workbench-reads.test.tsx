/**
 * `RequestsProvider` on a workbench surface: the shown workspace's
 * stored request lists and the one tree made from them.
 *
 * The tree is made at the render that reads it, so a run of writes with
 * no render between them costs one tree, whichever of the seven keys or
 * the two container mirrors brought them. What the page shows is the
 * newest of what it was told, of the workspace it shows.
 */

import { setHostBridge } from '@openheaders/core/bridge';
import { setHostStorage, wsKeys } from '@openheaders/core/storage';
import { REQUEST_FOLDER_ITEMS_PATH } from '@openheaders/core/sync';
import { type RequestsContextValue, RequestsProvider } from '@openheaders/ui/context';
import { useRequests } from '@openheaders/ui/shared/hooks/readers/useRequests';
import { act, cleanup, render } from '@testing-library/react';
import type React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { extensionStorage } from '@/host/extension-storage';
import { chromeBridge } from '@/utils/bridge';
import {
  collection,
  createGatedStorage,
  createStagedBridge,
  type GatedStorage,
  leafNames,
  request,
} from './_provider-harness';

const { counted, mirrors } = vi.hoisted(() => {
  type Slot = { itemId: string; orderKey: string };
  const listeners = new Map<string, Set<() => void>>();
  const slots = new Map<string, Slot[]>();
  const made = new Map<string, { liveOrderedSetItems: (uid: string, setPath: string) => Slot[] }>();
  return {
    counted: { trees: 0 },
    mirrors: {
      of: (kind: string) => (workspaceId: string) => {
        const key = `${kind}:${workspaceId}`;
        const kept = made.get(key);
        if (kept) return kept;
        const mirror = {
          liveOrderedSetItems: (uid: string, setPath: string) => slots.get(`${key}:${uid}:${setPath}`) ?? [],
          subscribeAny: (listener: () => void) => {
            const bucket = listeners.get(key) ?? new Set<() => void>();
            listeners.set(key, bucket);
            bucket.add(listener);
            return () => bucket.delete(listener);
          },
        };
        made.set(key, mirror);
        return mirror;
      },
      seat(kind: string, workspaceId: string, uid: string, setPath: string, itemIds: string[]): void {
        slots.set(
          `${kind}:${workspaceId}:${uid}:${setPath}`,
          itemIds.map((itemId, place) => ({ itemId, orderKey: `a${place}` })),
        );
      },
      tell(kind: string, workspaceId: string): void {
        for (const listener of [...(listeners.get(`${kind}:${workspaceId}`) ?? [])]) listener();
      },
      reset(): void {
        listeners.clear();
        slots.clear();
        made.clear();
      },
    },
  };
});

vi.mock('@openheaders/ui/shared/local-tree-builder', async (importActual) => {
  const actual = await importActual<typeof import('@openheaders/ui/shared/local-tree-builder')>();
  return {
    ...actual,
    buildRequestCollectionTrees: (...args: Parameters<typeof actual.buildRequestCollectionTrees>) => {
      counted.trees += 1;
      return actual.buildRequestCollectionTrees(...args);
    },
  };
});

vi.mock('@openheaders/ui/context/mirrors/request-collection-sync-mirror', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/ui/context/mirrors/request-collection-sync-mirror')>()),
  getRequestCollectionSyncMirrorForWorkspace: mirrors.of('collections'),
}));
vi.mock('@openheaders/ui/context/mirrors/request-folder-sync-mirror', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/ui/context/mirrors/request-folder-sync-mirror')>()),
  getRequestFolderSyncMirrorForWorkspace: mirrors.of('folders'),
}));

const seen: { renders: number; value: RequestsContextValue | null } = { renders: 0, value: null };

function Reader(): null {
  seen.value = useRequests();
  seen.renders += 1;
  return null;
}
const READER = <Reader />;

const Surface: React.FC<{ workspaceId: string | null }> = ({ workspaceId }) => (
  <RequestsProvider surfaceId="workbench" activeWorkspaceIdOverride={workspaceId}>
    {READER}
  </RequestsProvider>
);

const shown = (): RequestsContextValue => {
  if (seen.value === null) throw new Error('the reader has not rendered');
  return seen.value;
};
const settle = (): Promise<void> => act(async () => undefined);
const keysOf = (workspaceId: string): Set<string> =>
  new Set(Object.values(wsKeys(workspaceId)).map((spec) => spec.key));

let gated: GatedStorage;

beforeEach(async () => {
  counted.trees = 0;
  seen.renders = 0;
  seen.value = null;
  mirrors.reset();
  setHostBridge(createStagedBridge().bridge);
  gated = createGatedStorage();
  setHostStorage(gated.storage);
  await gated.storage.set(wsKeys('ws-1').requestCollections, [collection('col1', 'requests')]);
  await gated.storage.set(wsKeys('ws-1').requests, [request('q1', 'col1'), request('q2', 'col1')]);
});

afterEach(() => {
  cleanup();
  setHostBridge(chromeBridge);
  setHostStorage(extensionStorage);
});

async function mount(workspaceId: string | null = 'ws-1'): Promise<ReturnType<typeof render>> {
  const view = render(<Surface workspaceId={workspaceId} />);
  await settle();
  return view;
}

describe('RequestsProvider on a workbench surface — a tree is made at the render that reads it', () => {
  it('shows the stored lists and their tree, ready once the first read is in', async () => {
    gated.gate();
    await mount();
    expect(shown().isReady).toBe(false);
    gated.openAll();
    await settle();
    expect(shown().isReady).toBe(true);
    expect(shown().requests.map((r) => r.uid)).toEqual(['q1', 'q2']);
    expect(leafNames(shown().collectionTrees)).toEqual(['Request q1', 'Request q2']);
  });

  it('is ready with nothing when no workspace is shown', async () => {
    await mount(null);
    expect(shown().isReady).toBe(true);
    expect(shown().collectionTrees).toEqual([]);
  });

  it('ten writes of the requests with no render between make one tree, of the last write', async () => {
    await mount();
    const before = counted.trees;
    const rendersBefore = seen.renders;
    act(() => {
      for (let n = 3; n <= 12; n += 1) {
        const requests = Array.from({ length: n }, (_, at) => request(`q${at + 1}`, 'col1'));
        void gated.storage.set(wsKeys('ws-1').requests, requests);
      }
    });
    expect(counted.trees - before).toBe(1);
    expect(seen.renders - rendersBefore).toBe(1);
    expect(leafNames(shown().collectionTrees)).toHaveLength(12);
  });

  it('one event that carries the requests, the collections and the folders makes one tree', async () => {
    await mount();
    const before = counted.trees;
    act(() => {
      void gated.storage.setMany([
        [wsKeys('ws-1').requests, [request('q1', 'col1'), request('q9', 'col2')]],
        [wsKeys('ws-1').requestCollections, [collection('col1', 'requests'), collection('col2', 'requests')]],
        [wsKeys('ws-1').requestFolders, []],
      ]);
    });
    expect(counted.trees - before).toBe(1);
    expect(leafNames(shown().collectionTrees)).toEqual(['Request q1', 'Request q9']);
  });

  it('a container mirror that tells of fifty rows makes one tree', async () => {
    await mount();
    const before = counted.trees;
    act(() => {
      for (let n = 0; n < 50; n += 1) mirrors.tell('folders', 'ws-1');
    });
    expect(counted.trees - before).toBe(1);
  });

  it('a slot that moved orders the tree again', async () => {
    await mount();
    act(() => {
      mirrors.seat('collections', 'ws-1', 'col1', REQUEST_FOLDER_ITEMS_PATH, ['q2', 'q1']);
      mirrors.tell('collections', 'ws-1');
    });
    expect(leafNames(shown().collectionTrees)).toEqual(['Request q2', 'Request q1']);
  });

  it('a render above that changed nothing reaches no reader', async () => {
    const view = await mount();
    const before = seen.renders;
    view.rerender(<Surface workspaceId="ws-1" />);
    expect(seen.renders - before).toBe(0);
  });
});

describe('RequestsProvider on a workbench surface — the newest of what it was told', () => {
  it('a key written while the first read is out keeps the written value', async () => {
    gated.gate();
    await mount();
    act(() => {
      void gated.storage.set(wsKeys('ws-1').requests, [request('q7', 'col1')]);
    });
    gated.openAll();
    await settle();
    expect(shown().requests.map((r) => r.uid)).toEqual(['q7']);
    expect(leafNames(shown().collectionTrees)).toEqual(['Request q7']);
  });

  it('the answer for a workspace no longer shown is dropped', async () => {
    await gated.storage.set(wsKeys('ws-2').requestCollections, [collection('col2', 'requests')]);
    await gated.storage.set(wsKeys('ws-2').requests, [request('q8', 'col2')]);
    gated.gate();
    const view = await mount('ws-1');
    view.rerender(<Surface workspaceId="ws-2" />);
    await settle();
    gated.open(keysOf('ws-2'));
    await settle();
    gated.open(keysOf('ws-1'));
    await settle();
    expect(shown().requests.map((r) => r.uid)).toEqual(['q8']);
    expect(leafNames(shown().collectionTrees)).toEqual(['Request q8']);
  });

  it('a workspace that is not shown yet shows none of the one left', async () => {
    const view = await mount('ws-1');
    gated.gate();
    view.rerender(<Surface workspaceId="ws-2" />);
    await settle();
    expect(shown().isReady).toBe(false);
    expect(shown().requests).toEqual([]);
    expect(shown().collectionTrees).toEqual([]);
  });
});
