/**
 * Renderer-side mock sync mirror.
 *
 * Thin adapter over {@link createFlatEntityMirror}: extracts
 * `(mockUid, { mock, setOrderKeys })` from each `mockPostState`
 * payload, hydrates from `oh.sync.snapshotMocks` on construction.
 * `setOrderKeys` carries the live `(itemId, orderKey)` pairs of the
 * one set-modeled path (`routes`): a route is written whole and must
 * carry the order key it holds, so write sites read it here.
 */

import { MOCK_ENTITY_TYPE, MOCK_ROUTES_PATH } from '@openheaders/core/sync';
import type { Mock } from '@openheaders/core/types';
import { type CreateFlatMirrorOptions, createFlatEntityMirror } from './flat-entity-mirror';
import { createWorkspaceMirrorRegistry } from './per-workspace-mirror-registry';
import { callSnapshotRpc } from './snapshot-rpc';

export interface MockMirrorEntry {
  mock: Mock;
  /** Per-uid order keys at each set path (the routes set, keyed by `MOCK_ROUTES_PATH`). */
  setOrderKeys: Record<string, Array<{ itemId: string; orderKey: string }>>;
}

export type MockMirrorListener = (mockUid: string) => void;

export interface MockSyncMirror {
  getMockMirror(mockUid: string): MockMirrorEntry | null;
  listMocks(): Mock[];
  /** Live `(itemId, orderKey)` pairs for the mock's routes, in stored order. `[]` when the mock is unknown. */
  liveRouteOrderKeys(mockUid: string): Array<{ itemId: string; orderKey: string }>;
  subscribeMockMirror(mockUid: string, listener: MockMirrorListener): () => void;
  subscribeAny(listener: MockMirrorListener): () => void;
  hydrated: Promise<void>;
  dispose(): void;
}

export type CreateMockSyncMirrorOptions = CreateFlatMirrorOptions;

export function createMockSyncMirror(workspaceId: string, options: CreateMockSyncMirrorOptions = {}): MockSyncMirror {
  const core = createFlatEntityMirror<MockMirrorEntry>(
    {
      loggerTag: 'MockSyncMirror',
      workspaceId,
      extractFromBroadcast: (event) => {
        const { envelope, mockPostState } = event;
        if (envelope.body.type !== MOCK_ENTITY_TYPE) return null;
        const uid = envelope.body.id;
        if (!mockPostState) return { uid, entry: null };
        return {
          uid,
          entry: { mock: mockPostState.mock, setOrderKeys: mockPostState.setOrderKeys },
        };
      },
      fetchSnapshot: async () => {
        const resp = await callSnapshotRpc('oh.sync.snapshotMocks', { workspaceId });
        return resp.entries.map((e) => ({
          uid: e.mock.uid,
          entry: { mock: e.mock, setOrderKeys: e.setOrderKeys },
        }));
      },
    },
    options,
  );
  return {
    getMockMirror: core.get,
    listMocks: () =>
      core
        .list()
        .map((e) => e.mock)
        .sort((a, b) => a.name.localeCompare(b.name) || a.uid.localeCompare(b.uid)),
    liveRouteOrderKeys: (mockUid) => core.get(mockUid)?.setOrderKeys[MOCK_ROUTES_PATH] ?? [],
    subscribeMockMirror: core.subscribe,
    subscribeAny: core.subscribeAny,
    hydrated: core.hydrated,
    dispose: core.dispose,
  };
}

// ── Per-workspace registry ───────────────────────────────────────────

const mockSyncMirrorRegistry = createWorkspaceMirrorRegistry<MockSyncMirror>((workspaceId) =>
  createMockSyncMirror(workspaceId),
);

export function getMockSyncMirrorForWorkspace(workspaceId: string): MockSyncMirror {
  return mockSyncMirrorRegistry.getOrCreate(workspaceId);
}

export function disposeMockSyncMirrorForWorkspace(workspaceId: string): void {
  mockSyncMirrorRegistry.dispose(workspaceId);
}

export function disposeAllMockSyncMirrors(): void {
  mockSyncMirrorRegistry.disposeAll();
}
