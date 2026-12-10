/**
 * Renderer-side "Not accepted" sync mirror.
 *
 * Thin adapter over {@link createSingletonEntityMirror} for a
 * workspace's "Not accepted" record: what this host's person changed
 * and the server refused, one entry an item. It holds the entries as
 * the host last told them — those still kept, the latest refusal first.
 * The record is the host's own, so the mirror reads this host alone.
 */

import { NOT_ACCEPTED_ENTITY_TYPE, type NotAcceptedEntry } from '@openheaders/core/sync';
import { createWorkspaceMirrorRegistry } from './per-workspace-mirror-registry';
import { type CreateSingletonMirrorOptions, createSingletonEntityMirror } from './singleton-entity-mirror';
import { callSnapshotRpc } from './snapshot-rpc';

export type NotAcceptedMirrorListener = () => void;

export interface NotAcceptedSyncMirror {
  /** The entries a list shows; the same array until the host tells them again. */
  entries(): readonly NotAcceptedEntry[];
  subscribeMirror(listener: NotAcceptedMirrorListener): () => void;
  hydrated: Promise<void>;
  dispose(): void;
}

export type CreateNotAcceptedSyncMirrorOptions = CreateSingletonMirrorOptions;

const NO_ENTRIES: readonly NotAcceptedEntry[] = [];

export function createNotAcceptedSyncMirror(
  workspaceId: string,
  options: CreateNotAcceptedSyncMirrorOptions = {},
): NotAcceptedSyncMirror {
  const core = createSingletonEntityMirror<readonly NotAcceptedEntry[]>(
    {
      loggerTag: 'NotAcceptedSyncMirror',
      workspaceId,
      extractFromBroadcast: (event) => {
        const { envelope, notAcceptedPostState } = event;
        if (envelope.body.type !== NOT_ACCEPTED_ENTITY_TYPE) return null;
        if (!notAcceptedPostState) return 'tombstone';
        return notAcceptedPostState.entries;
      },
      fetchSnapshot: async () => {
        const resp = await callSnapshotRpc('oh.sync.snapshotNotAccepted', { workspaceId });
        return resp.entries[0]?.entries ?? null;
      },
    },
    options,
  );
  return {
    entries: () => core.get() ?? NO_ENTRIES,
    subscribeMirror: core.subscribe,
    hydrated: core.hydrated,
    dispose: core.dispose,
  };
}

// ── Per-workspace registry ───────────────────────────────────────────

const notAcceptedSyncMirrorRegistry = createWorkspaceMirrorRegistry<NotAcceptedSyncMirror>((workspaceId) =>
  createNotAcceptedSyncMirror(workspaceId),
);

export function getNotAcceptedSyncMirrorForWorkspace(workspaceId: string): NotAcceptedSyncMirror {
  return notAcceptedSyncMirrorRegistry.getOrCreate(workspaceId);
}

export function disposeNotAcceptedSyncMirrorForWorkspace(workspaceId: string): void {
  notAcceptedSyncMirrorRegistry.dispose(workspaceId);
}

export function disposeAllNotAcceptedSyncMirrors(): void {
  notAcceptedSyncMirrorRegistry.disposeAll();
}
