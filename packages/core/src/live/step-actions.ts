/**
 * The session actions of a step (the workflow runs plan, The model).
 *
 * The model knows four actions: a call, and `listen`, `send` and `expect`
 * on a session. A reader that knows only calls asks `isUnknownStep` and
 * passes every other step by; the validator and the runner ask here and
 * read a session step's own keys.
 */

import { SESSION_STEP_ACTIONS } from '../schemas/live';
import type {
  CallWorkflowStep,
  ChainWorkflow,
  ExpectWorkflowStep,
  KnownWorkflowStep,
  ListenWorkflowStep,
  LiveWorkflow,
  SendWorkflowStep,
  SessionWorkflowStep,
  WorkflowStep,
} from '../types/live';
import { isUnknownStep } from './unknown-step';

// Each guard narrows within the caller's own step type: asked of a
// stored step it answers the stored shape, asked of an editor's draft
// step it answers the draft's — whose captures carry more than a stored
// one's.

export function isCallStep<S extends WorkflowStep>(step: S): step is Extract<S, CallWorkflowStep> {
  return !isUnknownStep(step);
}

export function isListenStep<S extends WorkflowStep>(step: S): step is Extract<S, ListenWorkflowStep> {
  return isUnknownStep(step) && step.action === 'listen';
}

export function isSendStep<S extends WorkflowStep>(step: S): step is Extract<S, SendWorkflowStep> {
  return isUnknownStep(step) && step.action === 'send';
}

export function isExpectStep<S extends WorkflowStep>(step: S): step is Extract<S, ExpectWorkflowStep> {
  return isUnknownStep(step) && step.action === 'expect';
}

export function isSessionStep<S extends WorkflowStep>(step: S): step is Extract<S, SessionWorkflowStep> {
  return isUnknownStep(step) && SESSION_STEP_ACTIONS.some((action) => action === step.action);
}

/** A step of an action the model knows: a call or a session step. */
export function isKnownStep<S extends WorkflowStep>(step: S): step is Extract<S, KnownWorkflowStep> {
  return !isUnknownStep(step) || isSessionStep(step);
}

/**
 * The steps of a workflow that capture, in declared order — a call its
 * response, a send and an expect their message. A listen has nothing to
 * capture. What a live variable can be bound to.
 */
export function capturingStepsOf<S extends WorkflowStep>(workflow: {
  steps: readonly S[];
}): Exclude<Extract<S, KnownWorkflowStep>, ListenWorkflowStep>[] {
  return workflow.steps.filter(
    (step): step is Exclude<Extract<S, KnownWorkflowStep>, ListenWorkflowStep> =>
      isKnownStep(step) && !isListenStep(step),
  );
}

/** A workflow whose every step is of an action the model knows — what the runner takes. */
export function isChainWorkflow(workflow: LiveWorkflow): workflow is ChainWorkflow {
  return workflow.steps.every(isKnownStep);
}
