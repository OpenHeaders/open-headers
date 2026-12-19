/**
 * `RuleProvider` on a workbench surface: the shown workspace's stored
 * lists and the trees made from them.
 *
 * A tree is made at the render that reads it. So a run of writes with
 * no render between them costs one tree, whatever brought them — a
 * storage key, three keys in one event, a container mirror's slots —
 * and a render that changed nothing reaches no reader. What the page
 * shows is the newest of what it was told: a key written while the first
 * read is out keeps the written value, and an answer for a workspace no
 * longer shown is dropped. The pause markers of one workspace are never
 * weighed against the trees of another.
 */

import { setHostBridge } from '@openheaders/core/bridge';
import { setHostStorage, wsKeys } from '@openheaders/core/storage';
import { FOLDER_ITEMS_PATH } from '@openheaders/core/sync';
import type { PauseMarkersRecord } from '@openheaders/core/utils';
import { PauseMarkersProvider, type RuleContextValue, RuleProvider } from '@openheaders/ui/context';
import { useRules } from '@openheaders/ui/shared/hooks/readers/useRules';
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
  rule,
  type StagedBridge,
} from './_provider-harness';

const { counted, mirrors, writes } = vi.hoisted(() => {
  type Slot = { itemId: string; orderKey: string };
  const listeners = new Map<string, Set<() => void>>();
  const slots = new Map<string, Slot[]>();
  const made = new Map<string, { liveOrderedSetItems: (uid: string, setPath: string) => Slot[] }>();
  return {
    counted: { ruleTrees: 0, templateTrees: 0 },
    mirrors: {
      /** One container mirror a kind and a workspace, as the page's registry keeps them. */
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
    writes: { ruleUpdate: vi.fn(), markersReplacement: vi.fn(), markerSet: vi.fn(), markerClear: vi.fn() },
  };
});

vi.mock('@openheaders/ui/shared/local-tree-builder', async (importActual) => {
  const actual = await importActual<typeof import('@openheaders/ui/shared/local-tree-builder')>();
  return {
    ...actual,
    buildLocalCollectionTrees: (...args: Parameters<typeof actual.buildLocalCollectionTrees>) => {
      counted.ruleTrees += 1;
      return actual.buildLocalCollectionTrees(...args);
    },
    buildTemplateCollectionTrees: (...args: Parameters<typeof actual.buildTemplateCollectionTrees>) => {
      counted.templateTrees += 1;
      return actual.buildTemplateCollectionTrees(...args);
    },
  };
});

vi.mock('@openheaders/ui/context/mirrors/collection-sync-mirror', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/ui/context/mirrors/collection-sync-mirror')>()),
  getCollectionSyncMirrorForWorkspace: mirrors.of('collections'),
}));
vi.mock('@openheaders/ui/context/mirrors/folder-sync-mirror', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/ui/context/mirrors/folder-sync-mirror')>()),
  getFolderSyncMirrorForWorkspace: mirrors.of('folders'),
}));
vi.mock('@openheaders/ui/context/mirrors/template-collection-sync-mirror', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/ui/context/mirrors/template-collection-sync-mirror')>()),
  getTemplateCollectionSyncMirrorForWorkspace: mirrors.of('template-collections'),
}));
vi.mock('@openheaders/ui/context/mirrors/template-folder-sync-mirror', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/ui/context/mirrors/template-folder-sync-mirror')>()),
  getTemplateFolderSyncMirrorForWorkspace: mirrors.of('template-folders'),
}));

vi.mock('@openheaders/ui/shared/sync/rule-write-client', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/ui/shared/sync/rule-write-client')>()),
  applyRuleUpdate: writes.ruleUpdate,
}));
vi.mock('@openheaders/ui/shared/sync/pause-markers-write-client', () => ({
  applyPauseMarkersReplacement: writes.markersReplacement,
  applyPauseMarkerSet: writes.markerSet,
  applyPauseMarkerClear: writes.markerClear,
}));
// A workbench surface is handed its workspace; the active one is not asked.
vi.mock('@openheaders/ui/shared/hooks/readers/useActiveWorkspaceId', () => ({ useActiveWorkspaceId: () => null }));

const seen: { renders: number; value: RuleContextValue | null } = { renders: 0, value: null };

function Reader(): null {
  seen.value = useRules();
  seen.renders += 1;
  return null;
}
// One element for every render above it: the reader renders again only when the context hands it another value.
const READER = <Reader />;

const Surface: React.FC<{ workspaceId: string | null }> = ({ workspaceId }) => (
  <PauseMarkersProvider surfaceId="workbench" activeWorkspaceIdOverride={workspaceId}>
    <RuleProvider surfaceId="workbench" activeWorkspaceIdOverride={workspaceId}>
      {READER}
    </RuleProvider>
  </PauseMarkersProvider>
);

const shown = (): RuleContextValue => {
  if (seen.value === null) throw new Error('the reader has not rendered');
  return seen.value;
};
const settle = (): Promise<void> => act(async () => undefined);
const keysOf = (workspaceId: string): Set<string> =>
  new Set(Object.values(wsKeys(workspaceId)).map((spec) => spec.key));
const pauseKeyOf = (workspaceId: string): Set<string> => new Set([wsKeys(workspaceId).pauseMarkers.key]);
const paused = (uid: string): PauseMarkersRecord => ({
  markers: { [uid]: 'paused' },
  entries: [{ type: 'collection', uid, marker: 'paused', path: `rules/${uid}` }],
});

let bridge: StagedBridge;
let gated: GatedStorage;

beforeEach(async () => {
  counted.ruleTrees = 0;
  counted.templateTrees = 0;
  seen.renders = 0;
  seen.value = null;
  mirrors.reset();
  for (const write of Object.values(writes)) {
    write.mockReset();
    write.mockResolvedValue({ ok: true });
  }
  bridge = createStagedBridge();
  bridge.answer('popupOpen', () => ({ rules: [], connected: true, workspaces: [], activeWorkspaceId: 'ws-1' }));
  setHostBridge(bridge.bridge);
  gated = createGatedStorage();
  setHostStorage(gated.storage);
  await gated.storage.set(wsKeys('ws-1').collections, [collection('col1')]);
  await gated.storage.set(wsKeys('ws-1').rules, [rule('r1', 'col1'), rule('r2', 'col1')]);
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

describe('RuleProvider on a workbench surface — a tree is made at the render that reads it', () => {
  it('shows the stored lists and their tree', async () => {
    await mount();
    expect(shown().rules.map((r) => r.uid)).toEqual(['r1', 'r2']);
    expect(leafNames(shown().localCollectionTrees)).toEqual(['Rule r1', 'Rule r2']);
  });

  it('ten writes of the rules with no render between make one tree, of the last write', async () => {
    await mount();
    const before = counted.ruleTrees;
    const rendersBefore = seen.renders;
    act(() => {
      for (let n = 3; n <= 12; n += 1) {
        const rules = Array.from({ length: n }, (_, at) => rule(`r${at + 1}`, 'col1'));
        void gated.storage.set(wsKeys('ws-1').rules, rules);
      }
    });
    expect(counted.ruleTrees - before).toBe(1);
    expect(seen.renders - rendersBefore).toBe(1);
    expect(leafNames(shown().localCollectionTrees)).toHaveLength(12);
    expect(shown().rules).toHaveLength(12);
  });

  it('one event that carries the rules, the collections and the folders makes one tree', async () => {
    await mount();
    const before = counted.ruleTrees;
    act(() => {
      void gated.storage.setMany([
        [wsKeys('ws-1').rules, [rule('r1', 'col1'), rule('r9', 'col2')]],
        [wsKeys('ws-1').collections, [collection('col1'), collection('col2')]],
        [wsKeys('ws-1').folders, []],
      ]);
    });
    expect(counted.ruleTrees - before).toBe(1);
    expect(leafNames(shown().localCollectionTrees)).toEqual(['Rule r1', 'Rule r9']);
  });

  it('a container mirror that tells of fifty rows makes one tree', async () => {
    await mount();
    const before = counted.ruleTrees;
    act(() => {
      for (let n = 0; n < 50; n += 1) mirrors.tell('collections', 'ws-1');
    });
    expect(counted.ruleTrees - before).toBe(1);
  });

  it('a slot that moved orders the tree again', async () => {
    await mount();
    act(() => {
      mirrors.seat('collections', 'ws-1', 'col1', FOLDER_ITEMS_PATH, ['r2', 'r1']);
      mirrors.tell('collections', 'ws-1');
    });
    expect(leafNames(shown().localCollectionTrees)).toEqual(['Rule r2', 'Rule r1']);
  });

  it('a write of the templates makes no rule tree', async () => {
    await mount();
    const before = counted.ruleTrees;
    act(() => {
      void gated.storage.set(wsKeys('ws-1').templateCollections, [collection('tc1', 'templates')]);
    });
    expect(counted.ruleTrees - before).toBe(0);
    expect(shown().templateCollectionTrees.map((tree) => tree.uid)).toEqual(['tc1']);
  });
});

describe('RuleProvider on a workbench surface — a render that changed nothing', () => {
  it('reaches no reader', async () => {
    const view = await mount();
    const before = seen.renders;
    view.rerender(<Surface workspaceId="ws-1" />);
    view.rerender(<Surface workspaceId="ws-1" />);
    expect(seen.renders - before).toBe(0);
  });

  it('keeps the pause gestures the same functions over a write of the rules, and they act on the newest state', async () => {
    await mount();
    const { togglePause, clearNestedPauseOverrides } = shown();
    act(() => {
      void gated.storage.set(wsKeys('ws-1').rules, [rule('r1', 'col1')]);
      void gated.storage.set(wsKeys('ws-1').pauseMarkers, paused('col1'));
    });
    expect(shown().togglePause).toBe(togglePause);
    expect(shown().clearNestedPauseOverrides).toBe(clearNestedPauseOverrides);
    expect(shown().pausedUids.has('col1')).toBe(true);

    act(() => togglePause({ type: 'collection', uid: 'col1', path: 'rules/col1' }));
    expect(writes.markerSet.mock.calls[0]?.[0]).toMatchObject({ uid: 'col1', marker: 'unpaused' });
  });

  it('a write through the provider asks the host for nothing', async () => {
    await mount();
    const before = bridge.count('popupOpen');
    await act(async () => {
      await shown().updateLocalRule('r1', { name: 'Renamed' });
    });
    expect(writes.ruleUpdate).toHaveBeenCalledTimes(1);
    expect(bridge.count('popupOpen') - before).toBe(0);
  });
});

describe('RuleProvider on a workbench surface — the newest of what it was told', () => {
  it('a key written while the first read is out keeps the written value', async () => {
    gated.gate();
    await mount();
    act(() => {
      void gated.storage.set(wsKeys('ws-1').rules, [rule('r7', 'col1')]);
    });
    gated.openAll();
    await settle();
    expect(shown().rules.map((r) => r.uid)).toEqual(['r7']);
    expect(leafNames(shown().localCollectionTrees)).toEqual(['Rule r7']);
  });

  it('the answer for a workspace no longer shown is dropped', async () => {
    await gated.storage.set(wsKeys('ws-2').collections, [collection('col2')]);
    await gated.storage.set(wsKeys('ws-2').rules, [rule('r8', 'col2')]);
    gated.gate();
    const view = await mount('ws-1');
    view.rerender(<Surface workspaceId="ws-2" />);
    await settle();
    gated.open(keysOf('ws-2'));
    await settle();
    gated.open(keysOf('ws-1'));
    await settle();
    expect(shown().activeWorkspaceId).toBe('ws-2');
    expect(shown().rules.map((r) => r.uid)).toEqual(['r8']);
    expect(leafNames(shown().localCollectionTrees)).toEqual(['Rule r8']);
  });

  it('a workspace that is not shown yet shows none of the one left', async () => {
    await gated.storage.set(wsKeys('ws-2').collections, [collection('col2')]);
    const view = await mount('ws-1');
    gated.gate();
    view.rerender(<Surface workspaceId="ws-2" />);
    await settle();
    expect(shown().activeWorkspaceId).toBe('ws-2');
    expect(shown().rules).toEqual([]);
    expect(shown().localCollectionTrees).toEqual([]);
    gated.openAll();
    await settle();
    expect(shown().localCollectionTrees.map((tree) => tree.uid)).toEqual(['col2']);
  });
});

describe('RuleProvider on a workbench surface — pause markers at a workspace switch', () => {
  beforeEach(async () => {
    await gated.storage.set(wsKeys('ws-2').collections, [collection('col2')]);
    await gated.storage.set(wsKeys('ws-2').pauseMarkers, paused('col2'));
  });

  it('the new markers land before the new trees: nothing is pruned', async () => {
    const view = await mount('ws-1');
    gated.gate();
    view.rerender(<Surface workspaceId="ws-2" />);
    await settle();
    gated.open(pauseKeyOf('ws-2'));
    await settle();
    gated.openAll();
    await settle();
    expect(writes.markersReplacement).not.toHaveBeenCalled();
    expect([...shown().pauseMarkers.keys()]).toEqual(['col2']);
    expect(shown().pausedUids.has('col2')).toBe(true);
  });

  it('the new trees land before the new markers: nothing is pruned', async () => {
    await gated.storage.set(wsKeys('ws-1').pauseMarkers, paused('col1'));
    const view = await mount('ws-1');
    gated.gate();
    view.rerender(<Surface workspaceId="ws-2" />);
    await settle();
    const lists = keysOf('ws-2');
    lists.delete(wsKeys('ws-2').pauseMarkers.key);
    gated.open(lists);
    await settle();
    gated.openAll();
    await settle();
    expect(writes.markersReplacement).not.toHaveBeenCalled();
    expect([...shown().pauseMarkers.keys()]).toEqual(['col2']);
  });

  it('a marker whose container is gone from the shown workspace is still pruned', async () => {
    await gated.storage.set(wsKeys('ws-1').pauseMarkers, {
      markers: { col1: 'paused', gone: 'paused' },
      entries: [
        { type: 'collection', uid: 'col1', marker: 'paused', path: 'rules/col1' },
        { type: 'folder', uid: 'gone', marker: 'paused', path: 'rules/col1/gone' },
      ],
    } satisfies PauseMarkersRecord);
    await mount('ws-1');
    expect(writes.markersReplacement).toHaveBeenCalledTimes(1);
    expect(writes.markersReplacement.mock.calls[0]?.[0]).toEqual([
      { type: 'collection', uid: 'col1', marker: 'paused', path: 'rules/col1' },
    ]);
    expect(writes.markersReplacement.mock.calls[0]?.[1]).toMatchObject({ workspaceId: 'ws-1' });
  });
});
