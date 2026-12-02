/**
 * Live Chain Adapter — implements the scheduler's `LiveRefreshAdapter`
 * port by running a workflow's ordered steps through the request
 * executor and writing the result to the live cache.
 *
 * Boundaries:
 *   - Scheduler owns WHEN to fire (alarm + backoff + reconcile). See
 *     `live-refresh-scheduler.ts`.
 *   - Core owns HOW to orchestrate the chain (platform-agnostic
 *     `runChain` + `FetchAdapter` + extractor). See
 *     `@openheaders/core/live`.
 *   - This module owns the SW-side glue: platform fetch adapter that
 *     calls `executeForLiveChain`, mapping to and from the core's
 *     `StepResponse`, and atomic cache writes on success / failure.
 *
 * Registration happens as a module-load side effect —
 * `__setLiveRefreshAdapter(liveChainAdapter)`. `background.ts` imports
 * this module once on SW wake; the scheduler picks up the adapter
 * through the setter and every subsequent alarm dispatch routes here.
 *
 * Atomic refresh discipline: per the plan (§10, edge-case matrix),
 * either every step succeeds and ALL captures are written to cache as
 * a single transaction, or some step fails and the cache is preserved
 * unchanged with `recordRefreshError` stamping the failure context.
 * Partial writes never happen — `runChain` returns one of
 * success-with-all-captures OR failure-with-partial-trail (the partial
 * trail is observability-only; it never reaches the cache).
 *
 * What the adapter does NOT do (by design):
 *   - Refresh workflow definitions — that's the store's concern.
 *   - Decide when to fire — the scheduler drives.
 *   - Record observability log entries — `handleLiveAlarm` wraps the
 *     adapter call and does that on both sides of the await.
 *   - Install DNR bypass rules. The chain stamps `X-OH-Live-Bypass`
 *     so a future DNR compile pass (Phase E ref-counting + rule
 *     recompile on cache change) can exclude LV-referencing rules
 *     from matching the tagged request. v1 accepts that user rules
 *     DO fire on chain fetches; the consequence is well-contained
 *     (only users configuring their own auth-endpoint rewrite hit
 *     the feedback loop, and the plan explicitly calls out a toggle
 *     for that case as Phase F UI).
 *
 * A run has one place: asked once, after the check that the workflow
 * can run, and kept to the run's end — or handed in by a fire, which
 * asks before its gates. A place on another backend hands
 * every step that backend's transport; a place that is not ready
 * refuses the run by its sentence, and nothing is sent from here
 * instead. Who answers is installed at boot (`setWorkflowRunPlaces`);
 * with none installed a run sends by this worker's own fetch.
 */

import type { LiveWorkflowRunOutcomeWire } from '@openheaders/core/bridge';
import { type WorkflowRunPlace, workflowRunPlaceFault } from '@openheaders/core/execution-place';
import {
  type ChainRunFailure,
  type ChainRunSuccess,
  classifyRefreshHealth,
  deriveExpiresAt,
  type FetchAdapter,
  isKnownStep,
  isRunnableWorkflow,
  type RunChainArgs,
  type RunRefusal,
  refusedRunEvents,
  runChain,
  runRefusalEvents,
  StepExecutionError,
  UNKNOWN_STEP_PHASE,
  unknownStepMessage,
  unknownStepsOf,
} from '@openheaders/core/live';
import type { LiveWorkflow } from '@openheaders/core/types';
import { getRequestInWorkspace } from '@openheaders/oracle/entity/request-store';
import { deriveExecutionPolicyForWorkflow } from '@openheaders/oracle/live/execution-policy-resolver';
import {
  putWorkflowRunCache,
  recordManualBypassFailureForRun,
  recordRefreshError,
} from '@openheaders/oracle/live/live-cache-store';
import { publishLiveVariablesProducedByRun } from '@openheaders/oracle/live/live-variable-store';
import { ManualRunStopped } from '@openheaders/oracle/live/manual-refresh';
import { createChainTemplateResolver } from '@openheaders/oracle/live/request-exec/chain-template-resolver';
import type { RequestTransport } from '@openheaders/oracle/live/request-exec/transport';
import { openWorkflowRunFeed } from '@openheaders/oracle/live/workflow-run-feed';
import { logger } from '@utils/logger';
import { __setLiveRefreshAdapter, type LiveRefreshAdapter } from './live-refresh-scheduler';
import { recordLog } from './observability-log';
import { trackProductTelemetryEvent } from './product-telemetry';
import { withRefreshRateLimit } from './refresh-scheduler';
import { type ExecutedRequestSnapshot, executeForLiveChain } from './request-executor';

// ── A run's place — who answers it, installed at boot ──────────────

/** What a run of this worker's asks of its workflow's place. */
export interface WorkflowRunPlaces {
  placeFor(workspaceId: string, workflow: LiveWorkflow): Promise<WorkflowRunPlace>;
  requestTransportAt(backendId: string, workspaceId: string): RequestTransport;
}

let runPlaces: WorkflowRunPlaces | null = null;

/** Install who answers a run's place; `null` puts this worker's own fetch back for every run. */
export function setWorkflowRunPlaces(places: WorkflowRunPlaces | null): void {
  runPlaces = places;
}

/**
 * The transport toward a place a run names itself — a run that lives in
 * the workbench page resolves its place there and names the backend on
 * each call. `null` when nobody answers a place in this worker.
 */
export function placeTransportAt(backendId: string, workspaceId: string): RequestTransport | null {
  return runPlaces?.requestTransportAt(backendId, workspaceId) ?? null;
}

// ── FetchAdapter — translates runChain hops into executor calls ────

/**
 * Build the `FetchAdapter` a single `runChain` invocation consumes.
 * The adapter is closured over `(workspaceId, workflowUid, envId)` so
 * each step fetch resolves its request, variables, vault, environment,
 * and collection scopes against the SAME workspace the chain dispatch
 * was scheduled under — never the runtime-Active workspace's stores.
 * Cross-workspace dispatches (a per-tab MWPT workspace's chain firing
 * while a different workspace is runtime-Active) require this so the
 * captures land against the correct workspace's variable scope.
 *
 * `beforeWire` is awaited once the call has left the rate limit and
 * before it goes to the wire — a run that lives in another realm notes
 * the leave there first.
 *
 * `placeTransport` is the transport of the run's place when that place
 * is another backend; absent, every step goes by this worker's fetch.
 */
export function buildFetchAdapter(
  workspaceId: string,
  workflowUid: string,
  environmentId: string | null,
  beforeWire?: () => Promise<void>,
  placeTransport?: RequestTransport,
): FetchAdapter {
  return {
    async executeStep(step, stepCaptures, _context, send) {
      const request = getRequestInWorkspace(step.requestUid, workspaceId);
      if (!request) {
        // Treated as a fetch-phase failure by the core runner. The
        // workflow is structurally broken (referencing a deleted
        // request); the scheduler will keep backing off until the
        // user rebinds or deletes the step.
        throw new Error(`Step request ${step.requestUid} not found`);
      }

      // One call in flight per origin of the step's URL; the minute
      // window never counts a workflow's step — a person or a schedule
      // with its backoff paces it. The request
      // executor resolves `{{VAR}}` inside the URL string, so for
      // rate-limiting purposes we key on the pre-resolution URL — it's
      // good enough as a bucket key (same template → same bucket) and
      // avoids paying a resolution round-trip just to pick a slot.
      // Origins that can't be parsed fall through to direct execution
      // via `withRefreshRateLimit`'s safeOrigin.
      // A run a person can stop: its signal takes a waiting call out of
      // the rate limit's queue, and cuts one on the wire.
      const stop = send?.signal !== undefined ? { signal: send.signal } : {};
      const execute = () =>
        executeForLiveChain(request, {
          workspaceId,
          environmentId,
          workflowUid,
          stepId: step.id,
          stepCaptures,
          timeoutMs: step.timeoutMs,
          runScripts: step.runScripts === true,
          ...stop,
          ...(placeTransport !== undefined ? { placeTransport } : {}),
        });
      const snapshot = await withRefreshRateLimit(
        request.url,
        beforeWire === undefined ? execute : () => beforeWire().then(execute),
        { uncounted: true, onHeld: send?.onHeld, onLeave: send?.onLeave, ...stop },
      );

      if (snapshot.error != null) {
        // Network / DNS / abort — throw so `runChain` classifies this
        // as `failedPhase: 'fetch'` with the carrier message. 4xx /
        // 5xx responses DON'T throw — extractors may legitimately
        // capture error-body fields (the user configured it that
        // way), and `status-code` extractors are an explicit
        // first-class tool for retries that inspect status. The
        // snapshot rides the error for whoever opens the step.
        throw new StepExecutionError(snapshot.error, snapshot);
      }

      return {
        status: snapshot.status,
        statusText: snapshot.statusText,
        url: snapshot.url,
        headers: snapshot.headers,
        body: snapshot.body,
        ...(snapshot.bodyEncoding ? { bodyEncoding: snapshot.bodyEncoding } : {}),
        bodyBytes: snapshot.bodyBytes,
        snapshot,
      };
    },
  };
}

// ── Adapter implementation ─────────────────────────────────────────

/**
 * Core responsibilities:
 *   1. Run the workflow via `runChain`, wiring a platform fetch
 *      adapter that calls the request executor for each step.
 *   2. On success: commit ALL step captures atomically via
 *      `putWorkflowRunCache`. Derives `expiresAt` from the workflow's
 *      refresh policy so the resolver can tell stale-vs-fresh without
 *      recomputing the policy.
 *   3. On failure: preserve last-good captures and record the
 *      failure's step id + phase + message via `recordRefreshError`
 *      so Phase G's aggregation + Status pill have structured input.
 */
export const liveChainAdapter: LiveRefreshAdapter = {
  // This worker's runner knows calls alone: a session lives with a page.
  runsWhole: isRunnableWorkflow,
  async runPlaceFor(workspaceId, workflow) {
    return runPlaces?.placeFor(workspaceId, workflow);
  },
  async refreshWorkflow({ workspaceId, workflow, environmentId, bypass = false, runId, trigger, stop, place: asked }) {
    // The run's step events — a fact per event on the broadcast, each
    // step's product held for the page that asks (the workflow runs
    // plan, The Run view). Scheduled and manual runs alike.
    const onEvent = openWorkflowRunFeed({ workspaceId, workflowUid: workflow.uid, environmentId, runId, trigger });
    if (!isRunnableWorkflow(workflow)) {
      for (const event of refusedRunEvents(workflow, Date.now())) onEvent(event);
      const [step] = unknownStepsOf(workflow);
      return refuseRun(workspaceId, workflow, environmentId, bypass, {
        stepId: step.id,
        reason: unknownStepMessage(step),
      });
    }
    // No Active-workspace guard (MWPT-FULL session #19). The chain
    // executor now threads `workspaceId` end-to-end: every store read
    // (request, env, vault, workspace-vars, vault TOTP, collection-vars,
    // live-registry) resolves against the per-workspace cache for the
    // dispatch's workspaceId rather than the runtime-Active mirror. A
    // per-tab MWPT workspace's chain therefore fires correctly even
    // when a different workspace is runtime-Active in DNR.
    const places = runPlaces;
    const place = asked ?? (await places?.placeFor(workspaceId, workflow));
    const placeFault = place === undefined ? null : workflowRunPlaceFault(place);
    if (placeFault !== null) {
      // The place is the whole workflow's: its refusal is named on the first step.
      const refusal: RunRefusal = { stepId: workflow.steps[0].id, reason: placeFault };
      for (const event of runRefusalEvents(workflow, Date.now(), [refusal])) onEvent(event);
      return refuseRun(workspaceId, workflow, environmentId, bypass, refusal);
    }
    const target = place?.target ?? null;
    const placeTransport =
      places !== null && target !== null ? places.requestTransportAt(target.backendId, workspaceId) : undefined;
    const chain: RunChainArgs = {
      workflow,
      adapter: buildFetchAdapter(workspaceId, workflow.uid, environmentId, undefined, placeTransport),
      context: { workflowUid: workflow.uid, workspaceId, environmentId },
      onEvent,
      resolveTemplate: createChainTemplateResolver(),
    };
    const outcome = stop === undefined ? await runChain(chain) : await runChain({ ...chain, stop });
    // A run the person stopped commits nothing: no capture, no error, the circuit and the health as they were.
    if ('stopped' in outcome) {
      const where = outcome.stoppedStepId === null ? 'between two steps' : `at step ${outcome.stoppedStepId}`;
      logger.info('LiveChainAdapter', `Workflow ${workflow.uid} was stopped ${where}`);
      throw new ManualRunStopped();
    }

    if (outcome.ok) return commitSuccess(workspaceId, workflow, environmentId, passedRunOf(outcome));
    await commitFailure(workspaceId, workflow, environmentId, outcome, bypass);
  },
};

/** What a run that passed commits — the plain shape the cache blob stores. */
type PassedRun = Extract<LiveWorkflowRunOutcomeWire, { kind: 'passed' }>;

/** What a run that failed commits. */
type FailedRun = Pick<
  ChainRunFailure,
  'failedStepId' | 'failedPhase' | 'failedReason' | 'partialStepStatuses' | 'serverWaitUntil'
>;

/**
 * Project core Maps → the plain-object shape the cache blob stores.
 * Round-tripping through plain records is deliberate — the cache lives
 * in `chrome.storage.local` which serializes JSON, not Map instances;
 * crossing the boundary here keeps the store naive.
 */
function passedRunOf(outcome: ChainRunSuccess): PassedRun {
  const stepCaptures: Record<string, Record<string, string>> = {};
  for (const [stepId, captures] of outcome.stepCaptures) {
    stepCaptures[stepId] = Object.fromEntries(captures);
  }
  return {
    kind: 'passed',
    stepCaptures,
    stepResponseBytes: Object.fromEntries(outcome.stepResponseBytes),
    stepAttempts: Object.fromEntries(outcome.stepAttempts),
    skippedStepIds: outcome.skippedStepIds,
    completedAt: outcome.completedAt,
    ...(outcome.serverWaitUntil !== undefined ? { serverWaitUntil: outcome.serverWaitUntil } : {}),
  };
}

/**
 * Commit a run that lived in the workbench page (the workflow runs plan,
 * Laws — "The run lives with its session"): the one write a run of this
 * worker's own makes at its end, over the outcome the page hands back.
 * Throws as {@link liveChainAdapter}'s `refreshWorkflow` does when the run
 * did not pass.
 */
export async function commitPageRun(args: {
  workspaceId: string;
  workflow: LiveWorkflow;
  /** `null` = "No environment". */
  environmentId: string | null;
  bypass: boolean;
  outcome: LiveWorkflowRunOutcomeWire;
}): Promise<void> {
  const { workspaceId, workflow, environmentId, bypass, outcome } = args;
  if (outcome.kind === 'refused') {
    return refuseRun(workspaceId, workflow, environmentId, bypass, { stepId: outcome.stepId, reason: outcome.reason });
  }
  if (outcome.kind === 'passed') return commitSuccess(workspaceId, workflow, environmentId, outcome);
  const { failedStepId, failedPhase, failedReason, failedStepStatus, serverWaitUntil } = outcome;
  await commitFailure(
    workspaceId,
    workflow,
    environmentId,
    {
      failedStepId,
      failedPhase,
      failedReason,
      partialStepStatuses: new Map(failedStepStatus !== undefined ? [[failedStepId, failedStepStatus]] : []),
      serverWaitUntil,
    },
    bypass,
  );
}

/**
 * A run that cannot run every step runs none (the workflow runs plan,
 * Laws). The workflow holds a step its host refuses: nothing is sent,
 * nothing is published, and the cache row records that step and the
 * sentence. No health is passed — a refusal is neither the source nor
 * the credential failing, and nothing rides to a peer.
 */
async function refuseRun(
  workspaceId: string,
  workflow: LiveWorkflow,
  environmentId: string | null,
  bypass: boolean,
  refusal: RunRefusal,
): Promise<never> {
  const { stepId, reason } = refusal;
  logger.warn('LiveChainAdapter', `Workflow ${workflow.uid} was not run: ${reason}`);
  const errorInput = {
    workflowUid: workflow.uid,
    environmentId,
    message: reason,
    failedStepId: stepId,
    extractorOk: true,
  };
  if (bypass) await recordManualBypassFailureForRun(errorInput, workspaceId);
  else await recordRefreshError(errorInput, workspaceId);
  throw new ChainRefreshError(reason, { failedStepId: stepId, failedPhase: UNKNOWN_STEP_PHASE });
}

async function commitSuccess(
  workspaceId: string,
  workflow: LiveWorkflow,
  environmentId: string | null,
  run: PassedRun,
): Promise<void> {
  // `run.stepCaptures` contains only COMPLETED steps. Skipped steps ride
  // `skippedStepIds` into the cache write, where the skip-merge
  // preserves their prior captures (resolvable by `{{live.X}}`) and
  // stamps the per-step outcome map. Per-step skip entries land on the
  // observability log below so exports carry the full branch-taken
  // picture.
  if (run.skippedStepIds.length > 0) {
    logger.info(
      'LiveChainAdapter',
      `Workflow ${workflow.uid} refresh skipped ${run.skippedStepIds.length} step(s): ${run.skippedStepIds.join(', ')}`,
    );
    emitSkipEntries(workspaceId, workflow, environmentId, run.skippedStepIds);
  }

  for (const [stepId, attempts] of Object.entries(run.stepAttempts)) {
    if (attempts > 1) {
      logger.info(
        'LiveChainAdapter',
        `Workflow ${workflow.uid} step "${stepId}" recovered on attempt ${attempts} of its retry policy`,
      );
    }
  }

  await putWorkflowRunCache(
    {
      workflowUid: workflow.uid,
      environmentId,
      stepCaptures: run.stepCaptures,
      stepResponseBytes: run.stepResponseBytes,
      extractedAt: run.completedAt,
      expiresAt: deriveExpiresAt(workflow, run.stepCaptures, run.completedAt),
      skippedStepIds: run.skippedStepIds,
      serverWaitUntil: run.serverWaitUntil,
    },
    workspaceId,
  );

  // A successful run is what brings an exposed binding live: publish any
  // draft live var bound to this workflow whose capture just produced a
  // value. This is the user-facing contract — the workflow's trigger
  // (manual Refresh or an auto policy) produces the live var; Save only
  // activates the workflow.
  await publishLiveVariablesProducedByRun(workspaceId, workflow.uid, run.stepCaptures);
  trackProductTelemetryEvent({ name: 'workflow_run', ok: true });
}

/**
 * Emit one `step-skipped` entry per skipped step, classifying the cause:
 *
 *   - `gate`     — the step's own `runIf` evaluated to false because a
 *                  completed ancestor's captures/status didn't match.
 *                  Expected, design-intended non-run.
 *   - `cascade`  — a clause referenced an ancestor that was itself
 *                  skipped. The skip propagates through absence.
 *
 * Classification is post-hoc but deterministic: we walk each skipped
 * step's gate clauses and check whether any reference another skipped
 * step. That's the only way a clause can evaluate false WITHOUT the
 * ancestor completing (completed ancestors produce captures/status that
 * either match or don't — both count as `gate`). The runner doesn't
 * carry a reason field on the outcome; doing the classification here
 * keeps the core return shape narrow.
 *
 * Values never appear in the emitted message — only step ids + counts +
 * the cascade upstream id (itself a step id, not a captured value).
 */
function emitSkipEntries(
  workspaceId: string,
  workflow: LiveWorkflow,
  environmentId: string | null,
  skippedStepIds: readonly string[],
): void {
  const skippedSet = new Set(skippedStepIds);
  const stepIndex = new Map(workflow.steps.filter(isKnownStep).map((s) => [s.id, s]));
  for (const stepId of skippedStepIds) {
    const step = stepIndex.get(stepId);
    const gate = step?.runIf;
    let reason: 'gate' | 'cascade' = 'gate';
    let upstream: string | undefined;
    if (gate) {
      for (const clause of gate.all) {
        if (skippedSet.has(clause.stepId)) {
          reason = 'cascade';
          upstream = clause.stepId;
          break;
        }
      }
    }
    recordLog({
      subsystem: 'live',
      op: 'step-skipped',
      level: 'info',
      message:
        reason === 'cascade'
          ? `Workflow ${workflow.uid} step "${stepId}" skipped (cascade from "${upstream}")`
          : `Workflow ${workflow.uid} step "${stepId}" skipped (gate)`,
      context: {
        workspaceId,
        workflowUid: workflow.uid,
        environmentId,
      },
    });
  }
}

async function commitFailure(
  workspaceId: string,
  workflow: LiveWorkflow,
  environmentId: string | null,
  outcome: FailedRun,
  bypass: boolean,
): Promise<void> {
  // Recorded first — this function re-throws to the scheduler. The
  // step-failure beacon lands here (the chain actually ran and a step
  // failed); scheduler-level failures beacon `source-refresh-failed`
  // in the provider's `onFailed` instead.
  trackProductTelemetryEvent({ name: 'workflow_run', ok: false });
  trackProductTelemetryEvent({ name: 'error_beacon', code: 'workflow-step-failed' });
  // `'extract'` failures point at a user misconfiguration (JSON path /
  // regex wrong against the real response) — surface as extractor-not-ok
  // for the Status yellow path. `'fetch'` and `'graph'` are both
  // upstream / structural failures; mark extractor-ok so Status uses
  // its red path when failures compound.
  const extractorOk = outcome.failedPhase !== 'extract';
  const message = outcome.failedReason;
  logger.warn(
    'LiveChainAdapter',
    `Workflow ${workflow.uid} refresh failed at step ${outcome.failedStepId} (${outcome.failedPhase}): ${message}`,
  );
  // Manual-bypass failures MUST NOT advance the circuit state — matches
  // v4 `AdaptiveCircuitBreaker.executeWithBypass` semantics: the user's
  // clarifying click shouldn't push `nextAttemptAt` forward or bump
  // `consecutiveOpenings`. `recordManualBypassFailureForRun` writes
  // only the error-detail fields; the circuit snapshot is preserved.
  const errorInput = {
    workflowUid: workflow.uid,
    environmentId,
    message,
    failedStepId: outcome.failedStepId,
    extractorOk,
    serverWaitUntil: outcome.serverWaitUntil,
  };
  if (bypass) {
    // A manual "Retry now" doesn't advance the circuit and isn't a natural
    // producer tick — leave the synced health untouched too.
    await recordManualBypassFailureForRun(errorInput, workspaceId);
  } else {
    // Classify the failure (WS-C C7) so a deferring peer can tell the
    // backend's source from its credential. `credentialStepIds` is a free
    // byproduct of the execution-policy scan.
    const { credentialStepIds } = deriveExecutionPolicyForWorkflow(workspaceId, workflow, environmentId);
    await recordRefreshError(
      { ...errorInput, refreshHealth: classifyRefreshHealth(outcome, credentialStepIds) },
      workspaceId,
    );
  }
  // Re-throw so the scheduler's `handleLiveAlarm` records a
  // `refresh-failed` observability entry with the failure message.
  // `recordRefreshError` above is the authoritative cache write; the
  // scheduler's catch defers to the adapter's record and only reports
  // if the adapter didn't. Throwing keeps the two paths consistent.
  throw new ChainRefreshError(message, {
    failedStepId: outcome.failedStepId,
    failedPhase: outcome.failedPhase,
  });
}

/**
 * Structured refresh failure carried back to the scheduler. `name`
 * sets up a stable `errorClass` for the observability log; `cause`
 * carries the chain's phase + step metadata for Phase G aggregation.
 *
 * Phases:
 *   - `'fetch'`  — step's HTTP request errored (network / DNS / abort).
 *   - `'extract'` — extractor couldn't produce a value from a successful
 *                   response (misconfigured json-path / regex / etc.).
 *   - `'graph'`  — runtime DAG walk found an orphaned pending set
 *                   (cycle / unknown dep slipped past save-time
 *                   validation). Defensive — save-time validators
 *                   should catch this.
 *   - `'criteria'` — the response came and a success criterion did not
 *                   hold, after the last send of a poll.
 *   - `'unsupported'` — the workflow holds a step this host cannot run;
 *                   refused before its first step.
 *
 * The phases are the runner's: a session step's are its own action's.
 */
export type ChainRefreshPhase = ChainRunFailure['failedPhase'];

export class ChainRefreshError extends Error {
  readonly failedStepId: string;
  readonly failedPhase: ChainRefreshPhase;
  constructor(message: string, context: { failedStepId: string; failedPhase: ChainRefreshPhase }) {
    super(message);
    this.name = 'ChainRefreshError';
    this.failedStepId = context.failedStepId;
    this.failedPhase = context.failedPhase;
  }
}

// ── Register with the scheduler at module load ─────────────────────

__setLiveRefreshAdapter(liveChainAdapter);

export type { ExecutedRequestSnapshot };
// Re-export for tests — lets them flip the adapter for controlled
// injection without reaching into the scheduler's private setter.
export { __setLiveRefreshAdapter };
