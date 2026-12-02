/**
 * Renderer-side people sync mirror.
 *
 * Thin adapter over {@link createSingletonEntityMirror} for a
 * workspace's people record: the names behind the user ids its rows'
 * authors hold. A page only reads it — the server alone writes the
 * record, and a workspace no server speaks for holds none.
 */

import { PEOPLE_ENTITY_TYPE } from '@openheaders/core/sync';
import type { Person } from '@openheaders/core/types';
import { createWorkspaceMirrorRegistry } from './per-workspace-mirror-registry';
import { type CreateSingletonMirrorOptions, createSingletonEntityMirror } from './singleton-entity-mirror';
import { callSnapshotRpc } from './snapshot-rpc';

export interface PeopleMirrorEntry {
  rows: Person[];
}

export type PeopleMirrorListener = () => void;

export interface PeopleSyncMirror {
  /** The person an id names, or undefined where the record holds no row for it. */
  person(id: string): Person | undefined;
  subscribeMirror(listener: PeopleMirrorListener): () => void;
  hydrated: Promise<void>;
  dispose(): void;
}

export type CreatePeopleSyncMirrorOptions = CreateSingletonMirrorOptions;

export function createPeopleSyncMirror(
  workspaceId: string,
  options: CreatePeopleSyncMirrorOptions = {},
): PeopleSyncMirror {
  const core = createSingletonEntityMirror<PeopleMirrorEntry>(
    {
      loggerTag: 'PeopleSyncMirror',
      workspaceId,
      extractFromBroadcast: (event) => {
        const { envelope, peoplePostState } = event;
        if (envelope.body.type !== PEOPLE_ENTITY_TYPE) return null;
        if (!peoplePostState) return 'tombstone';
        return { rows: peoplePostState.people.rows };
      },
      fetchSnapshot: async () => {
        const resp = await callSnapshotRpc('oh.sync.snapshotPeople', { workspaceId });
        const first = resp.entries[0];
        return first ? { rows: first.people.rows } : null;
      },
    },
    options,
  );
  return {
    person: (id) => core.get()?.rows.find((row) => row.id === id),
    subscribeMirror: core.subscribe,
    hydrated: core.hydrated,
    dispose: core.dispose,
  };
}

// ── Per-workspace registry ───────────────────────────────────────────

const peopleSyncMirrorRegistry = createWorkspaceMirrorRegistry<PeopleSyncMirror>((workspaceId) =>
  createPeopleSyncMirror(workspaceId),
);

export function getPeopleSyncMirrorForWorkspace(workspaceId: string): PeopleSyncMirror {
  return peopleSyncMirrorRegistry.getOrCreate(workspaceId);
}

export function disposePeopleSyncMirrorForWorkspace(workspaceId: string): void {
  peopleSyncMirrorRegistry.dispose(workspaceId);
}

export function disposeAllPeopleSyncMirrors(): void {
  peopleSyncMirrorRegistry.disposeAll();
}
