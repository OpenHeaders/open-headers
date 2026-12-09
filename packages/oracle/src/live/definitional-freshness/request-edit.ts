import { callStepsOf, requestExecutableFingerprint } from '@openheaders/core/live';
import { canonicalJson } from '@openheaders/core/sync';
import { logger } from '@openheaders/core/utils';
import { getRequest } from '../../entity/request-store';
import { getActiveWorkspaceId } from '../../workspace/extension-workspace-store';
import { markWorkflowDefinitionallyStale } from '../live-cache-store';
import { getLiveWorkflows } from '../live-workflow-store';
import { resolveRequestAuth, resolveRequestSettings } from '../request-exec/ancestor-chain';
import { collectAncestorScripts } from '../request-exec/script-chain';
import { LOG } from './shared';

// ── LF1 — material request-edit detector ──────────────────────────
//
// A workflow's cached token is a function of the request its steps
// embed. When that request's EXECUTABLE surface changes (URL, headers,
// auth, body, scripts — see `requestExecutableFingerprint`), every
// value the workflow cached was minted by a recipe that no longer
// exists. Cosmetic edits (rename, description, folder move) never
// change the fingerprint, so they never reach this path at all.

/** Debounce window collapsing a burst of request saves into one pass. */
let requestEditRefreshDebounceMs = 600;

/** Test-only: shrink the debounce so settle runs on the next macrotask. */
export function __setRequestEditRefreshDebounceMs(ms: number): void {
  requestEditRefreshDebounceMs = ms;
}

// Per-workspace fingerprint of every request embedded by that
// workspace's workflows, as of its last settled pass. Keyed by
// workspaceId so a baseline survives a workspace switch: an edit made
// just before switching away is still diffed against the correct
// pre-edit baseline when the user returns. Within a workspace, a uid
// present with a changed fingerprint is a material edit; a uid absent
// (newly referenced, or the first pass after wake) is adopted without
// a trigger. The first settle for a workspace self-primes off its
// hydration broadcast, which always precedes any human edit.
let requestExecBaseline = new Map<string, Map<string, string>>();
let requestEditDebounceTimer: ReturnType<typeof setTimeout> | null = null;

/** Fingerprint each request embedded by an active-workspace workflow.
 *  Ancestor script slots (collection/folder) fold into the key — a
 *  step with `runScripts: true` executes them, so an ancestor-script
 *  edit changes the recipe exactly like an own-script edit (and stays
 *  the same harmless-conservative inclusion for opted-out steps).
 *  For an `inherit` request the RESOLVED ancestor auth folds in the
 *  same way — editing the collection's bearer token changes what the
 *  request sends, so it re-mints the cache like an own-auth edit. The
 *  EFFECTIVE settings fold in whenever an ancestor supplies a knob —
 *  a collection's timeout or TLS window changes the recipe exactly
 *  like the request's own knob would (those ride the base key). */
function snapshotActiveRequestFingerprints(): Map<string, string> {
  const out = new Map<string, string>();
  for (const workflow of getLiveWorkflows()) {
    for (const step of callStepsOf(workflow)) {
      if (out.has(step.requestUid)) continue;
      const request = getRequest(step.requestUid);
      if (!request) continue;
      const ancestors = collectAncestorScripts(request, null);
      const ancestorParts = [...ancestors.pre, ...ancestors.post].map((s) => `${s.label}\n${s.source}`);
      if (request.auth.type === 'inherit' && !request.auth.disabled) {
        ancestorParts.push(`auth\n${canonicalJson(resolveRequestAuth(request, null).auth)}`);
      }
      const settings = resolveRequestSettings('http', request, null);
      if (settings.attribution !== undefined) ancestorParts.push(`settings\n${canonicalJson(settings.settings)}`);
      const ancestorKey = ancestorParts.join('\n\0\n');
      const base = requestExecutableFingerprint(request);
      out.set(step.requestUid, ancestorKey ? `${base}\0${ancestorKey}` : base);
    }
  }
  return out;
}

/** Debounced entry point — (re)arm the settle timer on every request-store change. */
export function onRequestStoreChangeForRefresh(): void {
  if (requestEditDebounceTimer) clearTimeout(requestEditDebounceTimer);
  requestEditDebounceTimer = setTimeout(() => {
    requestEditDebounceTimer = null;
    void settleRequestEditRefresh().catch((err) => {
      logger.info(LOG, `request-edit refresh settle failed: ${(err as Error).message}`);
    });
  }, requestEditRefreshDebounceMs);
}

/** Diff fingerprints against the active workspace's baseline; flag workflows whose embedded request materially changed. */
async function settleRequestEditRefresh(): Promise<void> {
  let workspaceId: string;
  try {
    workspaceId = getActiveWorkspaceId();
  } catch {
    return; // bootstrap race — workspace pointer not hydrated, can't key the baseline
  }
  const current = snapshotActiveRequestFingerprints();
  const prevForWs = requestExecBaseline.get(workspaceId);
  requestExecBaseline.set(workspaceId, current);
  // First settle for this workspace — adopt its snapshot without a
  // trigger (the hydration broadcast precedes any human edit).
  if (!prevForWs) return;
  const changed = new Set<string>();
  for (const [uid, fingerprint] of current) {
    const prev = prevForWs.get(uid);
    if (prev !== undefined && prev !== fingerprint) changed.add(uid);
  }
  if (changed.size === 0) return;
  await flagWorkflowsForChangedRequests(changed);
}

/**
 * Flag every embedding workflow definitionally stale. The flag is the
 * whole treatment, whatever the workflow's schedule: an edit never
 * starts a run (the workflow runs plan, Decisions log, S86). Each env's
 * row says it needs a re-run until its next run — on the schedule, or a
 * person's — takes the change.
 */
async function flagWorkflowsForChangedRequests(changedRequestUids: ReadonlySet<string>): Promise<void> {
  let workspaceId: string;
  try {
    workspaceId = getActiveWorkspaceId();
  } catch {
    return; // bootstrap race — workspace pointer not hydrated yet
  }
  for (const workflow of getLiveWorkflows()) {
    if (!callStepsOf(workflow).some((step) => changedRequestUids.has(step.requestUid))) continue;
    try {
      await markWorkflowDefinitionallyStale(workflow.uid, workspaceId);
    } catch (err) {
      logger.info(LOG, `definitional-stale flag failed for ${workflow.uid}: ${(err as Error).message}`);
    }
  }
}

/** Lifecycle teardown: clear the pending timer + drop every workspace baseline. */
export function resetRequestEditDetector(): void {
  if (requestEditDebounceTimer) {
    clearTimeout(requestEditDebounceTimer);
    requestEditDebounceTimer = null;
  }
  requestExecBaseline = new Map();
}
