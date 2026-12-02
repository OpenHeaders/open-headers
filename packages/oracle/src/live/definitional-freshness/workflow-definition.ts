import { workflowDefinitionFingerprint } from '@openheaders/core/live';
import { logger } from '@openheaders/core/utils';
import { getActiveWorkspaceId } from '../../workspace/extension-workspace-store';
import { clearWorkflowRunCache, markWorkflowDefinitionallyStale } from '../live-cache-store';
import { getLiveWorkflows } from '../live-workflow-store';
import { LOG } from './shared';

// ── LF3 — workflow delete + definition edit ───────────────────────
//
// A workflow's cached token is minted from a third recipe input: the
// workflow DEFINITION itself — which steps run, in what order, under
// what gates, capturing what. Two definition changes invalidate it:
//
//   • Delete — the workflow is gone; its `liveCache` rows are orphaned.
//     A bound `{{live.X}}` would otherwise resolve a frozen, never-
//     refreshed value forever. Every env-keyed cache row is purged.
//   • Definition edit — re-pointing a step at a different request,
//     changing an extractor, adding / removing / reordering steps.
//     Treated like a material request edit (LF1): flag every env row
//     definitionally stale. The edit starts no run.
//
// Both off the same `onLiveWorkflowStoreChange` broadcast against one
// workspace-tagged baseline. The fingerprint excludes cosmetic +
// scheduling fields (`name`, `description`, `enabled`, `published`,
// `refresh`), so a rename / enable-toggle / cadence change never fires.
// No debounce — a delete or a save is atomic, not a keystroke burst.

let workflowDefinitionBaseline: { workspaceId: string; defs: Map<string, string> } | null = null;

/** Test-only: drop the workflow-definition baseline so the next change re-primes. */
export function __resetWorkflowDefinitionBaseline(): void {
  workflowDefinitionBaseline = null;
}

/** Fingerprint every active-workspace workflow's executable definition. */
function snapshotWorkflowDefinitions(): Map<string, string> {
  const out = new Map<string, string>();
  for (const wf of getLiveWorkflows()) out.set(wf.uid, workflowDefinitionFingerprint(wf));
  return out;
}

/** Diff the active workspace's workflow definitions; purge deletes, flag edits. */
export async function settleWorkflowDefinitionChanges(): Promise<void> {
  let workspaceId: string;
  try {
    workspaceId = getActiveWorkspaceId();
  } catch {
    return; // bootstrap race — workspace pointer not hydrated yet
  }
  const current = snapshotWorkflowDefinitions();
  // First sight, or a workspace switch — adopt the new map without
  // acting (any vanished uid belongs to the other workspace, not a
  // delete; any fingerprint shift is the hydration broadcast).
  if (!workflowDefinitionBaseline || workflowDefinitionBaseline.workspaceId !== workspaceId) {
    workflowDefinitionBaseline = { workspaceId, defs: current };
    return;
  }
  const deleted: string[] = [];
  const edited: string[] = [];
  for (const [uid, fingerprint] of workflowDefinitionBaseline.defs) {
    const next = current.get(uid);
    if (next === undefined) deleted.push(uid);
    else if (next !== fingerprint) edited.push(uid);
  }
  workflowDefinitionBaseline = { workspaceId, defs: current };

  for (const uid of deleted) {
    void clearWorkflowRunCache(uid, workspaceId).catch((err) => {
      logger.info(LOG, `workflow-delete cache purge failed for ${uid}: ${(err as Error).message}`);
    });
  }
  if (edited.length > 0) await flagWorkflowsForChangedDefinitions(edited, workspaceId);
}

/**
 * Flag every edited workflow definitionally stale. The flag is the whole
 * treatment, whatever the workflow's schedule: an edit never starts a
 * run (the workflow runs plan, Decisions log, S86). Each env's row says
 * it needs a re-run until its next run takes the new definition.
 */
async function flagWorkflowsForChangedDefinitions(editedUids: readonly string[], workspaceId: string): Promise<void> {
  for (const uid of editedUids) {
    try {
      await markWorkflowDefinitionallyStale(uid, workspaceId);
    } catch (err) {
      logger.info(LOG, `definitional-stale flag failed for ${uid}: ${(err as Error).message}`);
    }
  }
}
