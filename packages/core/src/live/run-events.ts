/**
 * Step events of a workflow run (the workflow runs plan, The Run view).
 *
 * What ran, in order, as the run goes: `begin`, then per step a
 * `step-start`, an `attempt-end` for each attempt another one follows,
 * and one `step-settle`; `end` closes the run on every path. Every step
 * settles exactly once — a skipped step and a step that never ran settle
 * without starting. A `listen` settles when its session is ready; how
 * that session closed rides `end`. A `step-hold` is there only for a
 * call made to wait before it is sent — behind another call to its
 * origin, for as long as a server asked, or for the workflow's own wait
 * between calls: once as it waits, once as the wait ends.
 *
 * A run a person stopped ends as any other does: the step in flight
 * settles as stopped, the steps it never reached as not run, and `end`
 * says the run was stopped.
 *
 * Events are additive: the run's outcome, its report and what the cache
 * is handed are the same with or without a listener.
 */

import type { ExecutedRequestSnapshot } from '../types';
import type { LiveWorkflow } from '../types/live';
import type { RunRefusal } from './run-requirements';
import type { RunExecutedOn, SessionMessage, SessionOpenFacts } from './session-port';
import { isUnknownStep, unknownStepMessage } from './unknown-step';

/** A message an `expect` held in its window, and what became of it. */
export interface WindowEntry {
  message: SessionMessage;
  /** `stored`: passed over as stored, not live. */
  outcome: 'matched' | 'not-matched' | 'stored';
}

/**
 * What a step produced, for whoever opens it. A call's is its exchange.
 * A `send`'s is the message as sent, with the reply where the kind
 * answers a send; an `expect`'s is the message it matched — `null` when
 * none did — and what its window held.
 */
export type StepProduct =
  | { kind: 'response'; snapshot: ExecutedRequestSnapshot }
  | { kind: 'message'; message: SessionMessage | null; reply?: SessionMessage; window?: WindowEntry[] };

/** Why an attempt is followed by another. */
export type AttemptRetryCause =
  | { kind: 'error'; message: string }
  | { kind: 'status'; status: number }
  /** A poll: the response came and a success criterion did not hold. */
  | { kind: 'criteria'; message: string };

/**
 * Why a call waits before it is sent, where it is not behind another
 * call to its origin. `server`: the server asked for the wait. `pace`:
 * the workflow's own wait between calls.
 */
export type StepHoldCause = { kind: 'server'; waitMs: number } | { kind: 'pace'; waitMs: number };

/**
 * The phase of a step this device held back (trust at arrival) — a call,
 * a `listen`'s session, a `send` on one — that went without a script or a
 * secret: what came of it has no verdict to take.
 */
export const HELD_STEP_PHASE = 'held';

/** Which part of a step broke: of a call, or the session action itself. */
export type StepFailurePhase =
  | 'fetch'
  | 'extract'
  | 'graph'
  | 'criteria'
  | 'listen'
  | 'send'
  | 'expect'
  | typeof HELD_STEP_PHASE;

/** How a session closed when its run ended. */
export interface SessionClose {
  /** The `listen` step that opened it. */
  stepId: string;
  /** How long it was open, from ready to closed. */
  openForMs: number;
  /** What did not go cleanly. A warning never changes a verdict. */
  warning?: string;
}

/** What an `expect` waits for as it starts. */
export interface StepAwaiting {
  /**
   * The address as resolved — as written where a value its resolver marks
   * sensitive went into it; `null` for a kind with one stream.
   */
  address: string | null;
  /** When its window opened — its trigger's start. */
  since: number;
  timeoutMs: number;
}

/**
 * How a step ended. Capture names only — a value never rides an event.
 *
 * `executedOn`, on a call that got its answer or failed and on a `listen`
 * that is ready: the host that answered in this device's place. Absent
 * where this device sent the call or opened the session itself.
 */
export type StepSettlement =
  | {
      state: 'passed';
      status: number;
      /** The executor's own figure for the exchange, when the adapter has one. */
      durationMs?: number;
      responseBytes: number;
      attempts: number;
      maxAttempts: number;
      captureNames: string[];
      executedOn?: RunExecutedOn;
    }
  /** A `listen`: its session is ready to receive. `facts`: how it opened, where the kind says. */
  | { state: 'ready'; readyMs: number; captureNames: string[]; facts?: SessionOpenFacts; executedOn?: RunExecutedOn }
  /** A `send`: the message has left, acknowledged where the kind acknowledges. */
  | { state: 'sent'; ackMs?: number; captureNames: string[] }
  /** An `expect`: a message matched, `afterMs` from its trigger's start. */
  | { state: 'matched'; afterMs: number; captureNames: string[] }
  | {
      state: 'failed';
      phase: StepFailurePhase;
      /** One sentence that states the condition. */
      reason: string;
      attempts: number;
      maxAttempts: number;
      /** Present when a response head arrived before the failure. */
      status?: number;
      durationMs?: number;
      /** The step's own deadline passed: a `listen` not ready in time, an `expect` with no match in time. */
      timedOut?: true;
      executedOn?: RunExecutedOn;
    }
  /** Its run condition was not met. `unmet`: the clauses that did not hold, by uid, where the run says. */
  | { state: 'skipped'; unmet?: string[] }
  /** A person stopped the run while this step was going — neither passed nor failed. */
  | { state: 'stopped' }
  /** An earlier step failed, the run was stopped, or the run was refused before it. */
  | { state: 'not-run' }
  /** This build cannot run the step — an error, never a skip, never a failed test. */
  | { state: 'cannot-run'; reason: string };

interface StepSettleEvent {
  type: 'step-settle';
  at: number;
  stepId: string;
  settlement: StepSettlement;
  product?: StepProduct;
}

interface RunBeginEvent {
  type: 'begin';
  at: number;
  steps: Array<{ id: string; uid: string }>;
}

/** What started a run: a person's press, the scheduler's fire, an agent's tool call. */
export type RunTrigger = 'manual' | 'schedule' | 'agent';

export type WorkflowRunEvent =
  | RunBeginEvent
  | {
      type: 'step-start';
      at: number;
      stepId: string;
      maxAttempts: number;
      /** An `expect` alone: what it waits for, and the deadline it waits under. */
      awaiting?: StepAwaiting;
    }
  | {
      type: 'attempt-end';
      at: number;
      stepId: string;
      attempt: number;
      maxAttempts: number;
      cause: AttemptRetryCause;
      /** The wait before the next attempt starts. */
      retryInMs: number;
    }
  /** `held`: the call waits before it is sent; `false` when the wait ends. `cause`: absent for a call behind another. */
  | { type: 'step-hold'; at: number; stepId: string; held: boolean; cause?: StepHoldCause }
  | StepSettleEvent
  | {
      type: 'end';
      at: number;
      ok: boolean;
      durationMs: number;
      /** A person stopped the run. Present only then, beside `ok: false`: the run neither passed nor failed. */
      stopped?: true;
      /** Present only for a run that opened a session: each one's close, last opened first. */
      sessions?: SessionClose[];
    };

/**
 * An event as it crosses to a page: the same facts, the product left
 * with whoever ran the step and named by `hasProduct` alone — a body
 * travels on a call's answer, never on a broadcast. The first one also
 * says what started the run, where the realm that ran it names that.
 */
export type WorkflowRunFact =
  | Exclude<WorkflowRunEvent, RunBeginEvent | StepSettleEvent>
  | (RunBeginEvent & { trigger?: RunTrigger })
  | (Omit<StepSettleEvent, 'product'> & { hasProduct: boolean });

export function runFactOf(event: WorkflowRunEvent): WorkflowRunFact {
  if (event.type !== 'step-settle') return event;
  const { product, ...facts } = event;
  return { ...facts, hasProduct: product !== undefined };
}

/**
 * The events of a run refused before its first step: each refused step
 * cannot run, by its first sentence; no other step ran.
 */
export function runRefusalEvents(
  workflow: LiveWorkflow,
  at: number,
  refusals: readonly RunRefusal[],
): WorkflowRunEvent[] {
  return [
    { type: 'begin', at, steps: workflow.steps.map(({ id, uid }) => ({ id, uid })) },
    ...workflow.steps.map((step): WorkflowRunEvent => {
      const refusal = refusals.find((each) => each.stepId === step.id);
      return {
        type: 'step-settle',
        at,
        stepId: step.id,
        settlement: refusal === undefined ? { state: 'not-run' } : { state: 'cannot-run', reason: refusal.reason },
      };
    }),
    { type: 'end', at, ok: false, durationMs: 0 },
  ];
}

/**
 * The events of a run refused before its first step for a step this
 * build does not know: each such step cannot run, by its sentence; no
 * other step ran.
 */
export function refusedRunEvents(workflow: LiveWorkflow, at: number): WorkflowRunEvent[] {
  return runRefusalEvents(
    workflow,
    at,
    workflow.steps.filter(isUnknownStep).map((step) => ({ stepId: step.id, reason: unknownStepMessage(step) })),
  );
}
