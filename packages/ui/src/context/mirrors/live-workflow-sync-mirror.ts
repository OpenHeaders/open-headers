/**
 * Renderer-side live-workflow sync mirror.
 *
 * Thin adapter over {@link createFlatEntityMirror}. LW has no
 * set-modeled paths (`steps` is whole-array LWW) so there are no
 * itemIds to enumerate.
 */

import type { SyncLiveWorkflowPostState } from '@openheaders/core/protocol';
import { LIVE_WORKFLOW_ENTITY_TYPE, type RowAuthors } from '@openheaders/core/sync';
import type { LiveWorkflow } from '@openheaders/core/types';
import { type CreateFlatMirrorOptions, createFlatEntityMirror } from './flat-entity-mirror';
import { createWorkspaceMirrorRegistry } from './per-workspace-mirror-registry';
import { callSnapshotRpc } from './snapshot-rpc';

export interface LiveWorkflowMirrorEntry {
  workflow: LiveWorkflow;
  /** Who the workflow's fields are by — absent where no field names a person. */
  authors?: RowAuthors;
}

/** The entry a row is kept as: the workflow, and its authors where the row carries them. */
function entryOf(row: SyncLiveWorkflowPostState): LiveWorkflowMirrorEntry {
  return row.authors === undefined ? { workflow: row.workflow } : { workflow: row.workflow, authors: row.authors };
}

export type LiveWorkflowMirrorListener = (uid: string) => void;

export interface LiveWorkflowSyncMirror {
  getLiveWorkflowMirror(uid: string): LiveWorkflowMirrorEntry | null;
  listLiveWorkflows(): LiveWorkflow[];
  subscribeLiveWorkflowMirror(uid: string, listener: LiveWorkflowMirrorListener): () => void;
  subscribeAny(listener: LiveWorkflowMirrorListener): () => void;
  hydrated: Promise<void>;
  dispose(): void;
}

export type CreateLiveWorkflowSyncMirrorOptions = CreateFlatMirrorOptions;

export function createLiveWorkflowSyncMirror(
  workspaceId: string,
  options: CreateLiveWorkflowSyncMirrorOptions = {},
): LiveWorkflowSyncMirror {
  const core = createFlatEntityMirror<LiveWorkflowMirrorEntry>(
    {
      loggerTag: 'LiveWorkflowSyncMirror',
      workspaceId,
      extractFromBroadcast: (event) => {
        const { envelope, liveWorkflowPostState } = event;
        if (!liveWorkflowPostState && envelope.body.type !== LIVE_WORKFLOW_ENTITY_TYPE) return null;
        const uid = envelope.body.id;
        if (!liveWorkflowPostState) return { uid, entry: null };
        return { uid, entry: entryOf(liveWorkflowPostState) };
      },
      fetchSnapshot: async () => {
        const resp = await callSnapshotRpc('oh.sync.snapshotLiveWorkflows', { workspaceId });
        return resp.entries.map((e) => ({ uid: e.workflow.uid, entry: entryOf(e) }));
      },
    },
    options,
  );
  return {
    getLiveWorkflowMirror: core.get,
    listLiveWorkflows: () =>
      core
        .list()
        .map((e) => e.workflow)
        .sort((a, b) => (a.uid < b.uid ? -1 : a.uid > b.uid ? 1 : 0)),
    subscribeLiveWorkflowMirror: core.subscribe,
    subscribeAny: core.subscribeAny,
    hydrated: core.hydrated,
    dispose: core.dispose,
  };
}

// ── Per-workspace registry ───────────────────────────────────────────
//
// Symmetric to the SW data plane's `services: Map<workspaceId,
// WorkspaceServiceState>` (commit 1, sub-commit 1a). Each workspace's
// mirror is independent: its bridge subscription filters by
// `event.envelope.workspaceId` at the shared mirror core (M-2), and
// its bootstrap snapshot is fetched scoped to the workspace via
// `oh.sync.snapshotX, { workspaceId }` (M-1). Cross-workspace
// contamination is structurally inexpressible.

const liveWorkflowSyncMirrorRegistry = createWorkspaceMirrorRegistry<LiveWorkflowSyncMirror>((workspaceId) =>
  createLiveWorkflowSyncMirror(workspaceId),
);

export function getLiveWorkflowSyncMirrorForWorkspace(workspaceId: string): LiveWorkflowSyncMirror {
  return liveWorkflowSyncMirrorRegistry.getOrCreate(workspaceId);
}

export function disposeLiveWorkflowSyncMirrorForWorkspace(workspaceId: string): void {
  liveWorkflowSyncMirrorRegistry.dispose(workspaceId);
}

export function disposeAllLiveWorkflowSyncMirrors(): void {
  liveWorkflowSyncMirrorRegistry.disposeAll();
}
