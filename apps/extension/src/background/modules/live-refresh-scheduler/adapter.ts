/**
 * Refresh adapter port (Phase D fills this in) — the seam through
 * which the scheduler delegates actual chain execution to
 * `live-chain-adapter` without importing it.
 */

import type { WorkflowRunPlace } from '@openheaders/core/execution-place';
import type { RunTrigger } from '@openheaders/core/live';
import type { LiveWorkflow } from '@openheaders/core/types';

export interface LiveRefreshAdapter {
  /**
   * Whether this runner runs every step of the workflow. A run is whole
   * at one place or not at all, so the scheduler holds no timer for a
   * workflow its runner would refuse: such a workflow's schedule is
   * fired by a host that runs it whole — the desktop app, a server.
   */
  runsWhole(workflow: LiveWorkflow): boolean;

  /**
   * Where a run of this workflow opens its connections — what a fire
   * asks before its gates, so a place that is not ready is a wait and
   * never a failed run. `undefined` where nobody answers a place in this
   * worker.
   */
  runPlaceFor?(workspaceId: string, workflow: LiveWorkflow): Promise<WorkflowRunPlace | undefined>;

  /**
   * Execute a workflow's chain of steps against the given env and
   * write the result to the cache (either `putWorkflowRunCache` on
   * success or `recordRefreshError` on failure). Thrown errors are
   * still caught by the scheduler and folded into `recordRefreshError`,
   * but well-behaved adapters handle the cache write themselves so
   * they can carry richer context (failed step id, extractor fault).
   *
   * `bypass: true` signals that the caller is running a manual-bypass
   * attempt against an OPEN circuit — the adapter MUST route failure
   * writes through `recordManualBypassFailureForRun` (preserves
   * `nextAttemptAt` + `consecutiveOpenings`) instead of the normal
   * `recordRefreshError` path. Success writes go through the usual
   * `putWorkflowRunCache` either way; success closes the circuit.
   *
   * `runId` is the caller's id for a run it started — the run's step
   * events are tagged with it, and its stop is registered under it.
   *
   * `trigger` is what started the run — its first step event says so.
   *
   * `stop` aborts when a person stops the run — their own, or a fire's.
   * A run it ends writes nothing and throws `ManualRunStopped`.
   *
   * `place` is the run's place where its caller already asked it — a
   * fire's own read. Absent, the adapter asks.
   */
  refreshWorkflow(args: {
    workspaceId: string;
    workflow: LiveWorkflow;
    environmentId: string | null;
    bypass?: boolean;
    runId?: string;
    trigger?: RunTrigger;
    stop?: AbortSignal;
    place?: WorkflowRunPlace;
  }): Promise<void>;
}

export let refreshAdapter: LiveRefreshAdapter | null = null;

/**
 * Install or clear the refresh adapter. Phase D's `live-chain-adapter`
 * calls this at module-load; tests may install a mock. Passing `null`
 * forces the "scheduler-not-ready" error path.
 */
export function __setLiveRefreshAdapter(adapter: LiveRefreshAdapter | null): void {
  refreshAdapter = adapter;
}
