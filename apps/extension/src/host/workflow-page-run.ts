/**
 * A workflow run that lives in the workbench page (the workflow runs
 * plan, Laws — "The run lives with its session"). A run that holds a
 * session runs here, beside it: the pure runner, the window and the
 * captures in one realm. Each `call` step crosses to the service worker
 * and runs through the adapter the worker's own runs use; one call at
 * the end commits the outcome. An HTTP-only workflow never comes here —
 * its press goes to the worker untouched.
 *
 * A {@link HostBridge} DECORATOR, the session hosts' shape:
 *   - `refreshLiveWorkflowNow` for a workflow with a session step is
 *     answered here; every Refresh already calls that one channel.
 *   - `liveWorkflowRunEvent` subscribers are fed this page's runs
 *     directly — a broadcast never reaches the page that sent it.
 *   - `getLiveWorkflowRunProduct` answers from this page for a run it
 *     ran, from the worker for any other.
 *   - `stopLiveWorkflowRun` stops a run this page holds — the call in
 *     flight is ended in the worker by its id — and goes to the worker
 *     for any other.
 *
 * The scopes a run resolves from are the workbench shell's
 * (`workflow-run-scope.ts`), read as the run begins — no editor is
 * needed open.
 *
 * A run has one place: asked once, after the check that the workflow can
 * run, and kept to the run's end. A place on another backend is named on
 * every `call` that crosses to the worker and opens every session; a
 * place that is not ready refuses the run, and nothing opens from here
 * instead.
 */

import type {
  BridgeBroadcastPayload,
  BridgeBroadcastType,
  BridgeRpcRequest,
  BridgeRpcResponse,
  BridgeRpcType,
  ExecutionPlaceTarget,
  HostBridge,
  LiveWorkflowRunEventWire,
  LiveWorkflowRunOutcomeWire,
} from '@openheaders/core/bridge';
import {
  type ExecutionPlaceReason,
  mqttTransportOf,
  type WorkflowRunPlace,
  workflowRunPlaceFault,
} from '@openheaders/core/execution-place';
import {
  type ChainRunOutcome,
  type ChainRunStopped,
  type FetchAdapter,
  HeldTemplateError,
  isListenStep,
  isSessionStep,
  type RunRefusal,
  type RunSession,
  runChain,
  runRefusalEvents,
  type SessionHost,
  StepExecutionError,
  type TemplateResolver,
} from '@openheaders/core/live';
import type { ChainWorkflow } from '@openheaders/core/types';
import { generateUid } from '@openheaders/core/utils';
import { unresolvedReferenceLines } from '@openheaders/oracle/live/request-exec/unresolved-references';
import { checkWorkflowRun } from '@openheaders/oracle/live/run-check';
import {
  getWorkflowRunProduct,
  openWorkflowRunFeed,
  setWorkflowRunEventSink,
} from '@openheaders/oracle/live/workflow-run-feed';
import { registerStoppableRun, stopWorkflowRun } from '@openheaders/oracle/live/workflow-run-stops';
import type { WorkflowRunScope } from '@openheaders/ui/workbench/components/live/workflow-run-scope';
import type { PageLeafHeld } from '@openheaders/ui/workbench/components/shared/page-session-hold';

export interface WorkflowPageRunHost {
  /** The bridge beneath — the worker answers every channel this page does not. */
  base: HostBridge;
  /** The scopes the workbench shell publishes; `null` while it shows no workspace. */
  getScope(): WorkflowRunScope | null;
  /**
   * Opens one run's sessions: over this page's own transport, or — with
   * the `target` of a run whose place is another backend — over that
   * backend's. `null` environment = "No environment".
   */
  sessionsFor(scope: WorkflowRunScope, environmentId: string | null, target: ExecutionPlaceTarget | null): SessionHost;
  /** This page has a script runtime for a run's session. */
  runsScripts: boolean;
  /** The device's word on a leaf (trust at arrival): a workflow lives in no collection, so a run asks it of its workspace alone. */
  leafHeld: PageLeafHeld;
}

interface PagePress {
  workflowUid: string;
  /** `null` = "No environment". */
  environmentId: string | null;
  /** The caller's id, or one minted for the press: the run's facts carry it, and its stop names it. */
  runId: string;
}

/**
 * A run whose place is not ready, refused before the run so nothing is
 * triggered that cannot be judged. The place is the whole workflow's: its
 * refusal is named on the first step, by the sentence every host says. A
 * `listen` this page is left to open itself on a raw TCP broker is named
 * on its own step — only a page knows that socket is the reason.
 */
function placeRefusal(workflow: ChainWorkflow, scope: WorkflowRunScope, place: WorkflowRunPlace): RunRefusal | null {
  const fault = workflowRunPlaceFault(place);
  if (fault === null) return null;
  const dial = leftToThisPage(place.reason) ? rawTcpRefusal(workflow, scope) : null;
  return dial ?? { stepId: workflow.steps[0].id, reason: fault };
}

/** No place is connected for the run, or the workflow is set to run here: this page would open every socket. */
function leftToThisPage(reason: ExecutionPlaceReason): boolean {
  return reason.kind === 'tcp-scheme' || (reason.kind === 'preference-unavailable' && reason.preferred === 'here');
}

/** The first `listen` on a raw TCP broker, by the socket a browser page cannot open. */
function rawTcpRefusal(workflow: ChainWorkflow, scope: WorkflowRunScope): RunRefusal | null {
  for (const step of workflow.steps) {
    if (!isListenStep(step)) continue;
    const request = scope.mqttRequests.find((each) => each.uid === step.sessionRequestUid);
    if (request === undefined || mqttTransportOf(request.url) !== 'tcp') continue;
    return {
      stepId: step.id,
      reason: `Step "${step.id}" cannot run here: "${request.name}" opens a raw TCP socket (mqtt:// or mqtts://), which a browser page cannot; the desktop app can run it.`,
    };
  }
  return null;
}

function recordsOf<V>(maps: ReadonlyMap<string, ReadonlyMap<string, V>>): Record<string, Record<string, V>> {
  const records: Record<string, Record<string, V>> = {};
  for (const [key, inner] of maps) records[key] = Object.fromEntries(inner);
  return records;
}

function outcomeWire(outcome: ChainRunOutcome): LiveWorkflowRunOutcomeWire {
  if (outcome.ok) {
    return {
      kind: 'passed',
      stepCaptures: recordsOf(outcome.stepCaptures),
      stepResponseBytes: Object.fromEntries(outcome.stepResponseBytes),
      stepAttempts: Object.fromEntries(outcome.stepAttempts),
      skippedStepIds: outcome.skippedStepIds,
      completedAt: outcome.completedAt,
      ...(outcome.serverWaitUntil !== undefined ? { serverWaitUntil: outcome.serverWaitUntil } : {}),
    };
  }
  const { failedStepId, failedPhase, failedReason } = outcome;
  const failedStepStatus = outcome.partialStepStatuses.get(failedStepId);
  return {
    kind: 'failed',
    failedStepId,
    failedPhase,
    failedReason,
    ...(failedStepStatus !== undefined ? { failedStepStatus } : {}),
    ...(outcome.serverWaitUntil !== undefined ? { serverWaitUntil: outcome.serverWaitUntil } : {}),
  };
}

export function createWorkflowRunBridge(host: WorkflowPageRunHost): {
  bridge: HostBridge;
  /** End every session a run of this page holds open — the page is going. */
  endOpenSessions(): void;
} {
  const { base } = host;
  const runEventSubscribers = new Set<(event: LiveWorkflowRunEventWire) => void>();
  const openSessions = new Set<RunSession>();

  setWorkflowRunEventSink((event) => {
    for (const handler of runEventSubscribers) handler(event);
  });

  /**
   * A `call` step, run by the worker. The worker tells this page when
   * the rate limit holds the call and when it is about to leave; the
   * leave is noted here — the runner stamps what opens at it — before
   * the worker is told to send. `place` is the run's, named on every
   * call when it is another backend.
   */
  function workerAdapter(
    target: { workspaceId: string; workflowUid: string; environmentId: string | null },
    place: ExecutionPlaceTarget | null,
  ): FetchAdapter {
    return {
      async executeStep(step, stepCaptures, _context, send) {
        const callId = generateUid();
        const unsubscribe = base.subscribe('liveWorkflowStepSignal', (frame) => {
          if (frame.callId !== callId) return;
          if (frame.signal === 'held') {
            send?.onHeld();
            return;
          }
          send?.onLeave();
          void base.call('ackLiveWorkflowStepLeave', { callId });
        });
        // The person stopped the run: the worker ends this call — unsent where it waits, cut where it is on the wire.
        const endCall = (): void => {
          void base.call('stopLiveWorkflowStep', { callId });
        };
        send?.signal?.addEventListener('abort', endCall, { once: true });
        try {
          const answer = await base.call('callLiveWorkflowStep', {
            callId,
            ...target,
            step,
            stepCaptures: recordsOf(stepCaptures),
            ...(place !== null ? { executionPlace: place } : {}),
          });
          if (answer.success) return answer.response;
          if (answer.snapshot !== undefined) throw new StepExecutionError(answer.error, answer.snapshot);
          throw new Error(answer.error);
        } finally {
          send?.signal?.removeEventListener('abort', endCall);
          unsubscribe();
        }
      },
    };
  }

  /** A press's run, registered under its id for as long as it goes, so the person can stop it. */
  async function runStoppable(
    scope: WorkflowRunScope,
    press: PagePress,
  ): Promise<BridgeRpcResponse<'refreshLiveWorkflowNow'>> {
    const stopping = new AbortController();
    const unregister = registerStoppableRun(
      {
        runId: press.runId,
        workspaceId: scope.workspaceId,
        workflowUid: press.workflowUid,
        environmentId: press.environmentId,
        trigger: 'manual',
      },
      () => stopping.abort(),
    );
    try {
      return await runInPage(scope, press, stopping.signal);
    } finally {
      unregister();
    }
  }

  async function runInPage(
    scope: WorkflowRunScope,
    press: PagePress,
    stop: AbortSignal,
  ): Promise<BridgeRpcResponse<'refreshLiveWorkflowNow'>> {
    const { workspaceId } = scope;
    const { workflowUid, environmentId, runId } = press;
    const begun = await base.call('beginLiveWorkflowRun', { workflowUid, environmentId, workspaceId });
    if (!begun.success) return { success: false, error: begun.error };
    const { workflow, bypass } = begun;

    // A run lives here only on a person's press.
    const onEvent = openWorkflowRunFeed({ workspaceId, workflowUid, environmentId, runId, trigger: 'manual' });
    const commit = (outcome: LiveWorkflowRunOutcomeWire) =>
      base.call('commitLiveWorkflowRun', { workflowUid, environmentId, workspaceId, bypass, outcome });

    const refuse = (refusals: readonly RunRefusal[]) => {
      for (const event of runRefusalEvents(workflow, Date.now(), refusals)) onEvent(event);
      return commit({ kind: 'refused', stepId: refusals[0].stepId, reason: refusals[0].reason });
    };

    const findMqttRequest = (uid: string) => scope.mqttRequests.find((request) => request.uid === uid) ?? null;
    const checked = checkWorkflowRun(workflow, { findMqttRequest, runsScripts: host.runsScripts });
    if (!checked.ok) return refuse(checked.refusals);
    const place = scope.workflowPlace(checked.workflow);
    const placeRefused = placeRefusal(checked.workflow, scope, place);
    if (placeRefused !== null) return refuse([placeRefused]);

    // Read once, at the run's first template outside a request: the run neither gains nor loses a trust while it goes.
    let resolve: Promise<ReturnType<WorkflowRunScope['templates']>> | null = null;
    const resolveTemplate: TemplateResolver = async (template, stepCaptures) => {
      resolve ??= host
        .leafHeld(workspaceId, undefined)
        .then((held) => scope.templates({ environmentId, stepCaptures }, held));
      const resolved = (await resolve)(template);
      // What this device holds back was not read: the step fails by the hold's own line.
      if (resolved.heldBack > 0) throw new HeldTemplateError(resolved.heldBack);
      // A reference no scope answers fails the step: a value compared as written would be a verdict on the wrong thing.
      if (resolved.errors.length > 0) throw new Error(unresolvedReferenceLines(resolved.errors).join(' '));
      return { value: resolved.result, sensitive: resolved.sensitive };
    };

    const inner = host.sessionsFor(scope, environmentId, place.target);
    const mine = new Set<RunSession>();
    const sessions: SessionHost = {
      async open(step, opening) {
        const opened = await inner.open(step, opening);
        if (opened.ok) {
          mine.add(opened.session);
          openSessions.add(opened.session);
        }
        return opened;
      },
    };

    let outcome: ChainRunOutcome | ChainRunStopped;
    try {
      outcome = await runChain({
        workflow: checked.workflow,
        adapter: workerAdapter({ workspaceId, workflowUid, environmentId }, place.target),
        context: { workflowUid, workspaceId, environmentId },
        onEvent,
        resolveTemplate,
        sessions,
        stop,
      });
    } finally {
      for (const session of mine) openSessions.delete(session);
    }
    // A run the person stopped neither passed nor failed: nothing of it is committed.
    if ('stopped' in outcome) return { success: false, stopped: true };
    return commit(outcomeWire(outcome));
  }

  /** The scope a press runs under in this page, or `null` — the worker runs it. */
  function scopeOfPagePress(payload: BridgeRpcRequest<'refreshLiveWorkflowNow'>): WorkflowRunScope | null {
    const scope = host.getScope();
    if (scope === null || payload.workspaceId !== scope.workspaceId) return null;
    const workflow = scope.workflows.find((each) => each.uid === payload.workflowUid);
    return workflow?.steps.some(isSessionStep) === true ? scope : null;
  }

  const bridge: HostBridge = {
    call<K extends BridgeRpcType>(
      type: K,
      ...args: BridgeRpcRequest<K> extends Record<string, never> ? [] : [payload: BridgeRpcRequest<K>]
    ): Promise<BridgeRpcResponse<K>> {
      if (type === 'refreshLiveWorkflowNow') {
        const payload = args[0] as BridgeRpcRequest<'refreshLiveWorkflowNow'>;
        const scope = scopeOfPagePress(payload);
        if (scope !== null) {
          return runStoppable(scope, {
            workflowUid: payload.workflowUid,
            environmentId: payload.environmentId ?? null,
            runId: payload.runId ?? generateUid(),
          }) as Promise<BridgeRpcResponse<K>>;
        }
      }
      if (type === 'stopLiveWorkflowRun') {
        const payload = args[0] as BridgeRpcRequest<'stopLiveWorkflowRun'>;
        if (stopWorkflowRun(payload.runId)) return Promise.resolve({ success: true }) as Promise<BridgeRpcResponse<K>>;
      }
      if (type === 'getLiveWorkflowRunProduct') {
        const payload = args[0] as BridgeRpcRequest<'getLiveWorkflowRunProduct'>;
        const product = getWorkflowRunProduct(payload.runId, payload.stepId);
        if (product !== null) return Promise.resolve({ product }) as Promise<BridgeRpcResponse<K>>;
      }
      return base.call(type, ...args);
    },
    broadcast: base.broadcast,
    subscribe<K extends BridgeBroadcastType>(
      subscribedType: K,
      handler: (payload: BridgeBroadcastPayload<K>) => void,
    ): () => void {
      if (subscribedType === 'liveWorkflowRunEvent') {
        const local = handler as (event: LiveWorkflowRunEventWire) => void;
        runEventSubscribers.add(local);
        // The worker's runs — an HTTP-only workflow, a scheduled fire — arrive on the base's broadcast.
        const unsubscribe = base.subscribe(subscribedType, handler);
        return () => {
          runEventSubscribers.delete(local);
          unsubscribe();
        };
      }
      return base.subscribe(subscribedType, handler);
    },
    presence: base.presence,
  };

  return {
    bridge,
    endOpenSessions() {
      for (const session of openSessions) void session.end();
    },
  };
}
