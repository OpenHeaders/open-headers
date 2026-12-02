/**
 * Workflow completeness + effectiveness checks — shared vocabulary
 * across extension + (future) desktop. Parallels
 * `@openheaders/core/utils → isRuleComplete / isRuleEffective`.
 *
 * Workflows are flat (no collection/folder hierarchy), so unlike rules
 * there's no path-scoped pause cascade here. `enabled` is the single
 * on/off axis; `isWorkflowEffective` just gates on enabled + complete.
 *
 * These are pure functions with no bridge or storage calls. UI + SW
 * call them to derive badge state and scheduler-eligibility without
 * duplicating the predicates.
 */

import type { LiveWorkflow, WorkflowStep } from '../types/live';
import { validateSessionSteps } from './session-step-validation';
import { isCallStep, isKnownStep, isListenStep, isSessionStep } from './step-actions';
import { validateStepRequestsExist, validateWorkflowShape } from './step-validation';

/** A step whose request was never picked — the editor's in-progress placeholder. */
function lacksItsRequest(step: WorkflowStep): boolean {
  if (isCallStep(step)) return !step.requestUid || step.requestUid.length === 0;
  return isListenStep(step) && (!step.sessionRequestUid || step.sessionRequestUid.length === 0);
}

/**
 * Is this workflow complete enough to actually run? An incomplete
 * workflow is kept in storage (so it stays in the editor + sidebar),
 * but the refresh scheduler won't schedule it and the sidebar marks
 * it with a "draft" badge the same way rules mark incomplete rules.
 *
 * Completeness rules:
 *   - At least one step (empty workflows have nothing to fetch).
 *   - Every step is of an action the model knows —
 *     {@link workflowNeedsUpdate} says when that is why.
 *   - Every call has a `requestUid` and every listen a
 *     `sessionRequestUid` (empty-string is the in-progress placeholder
 *     the editor emits before the user picks a request).
 *   - `validateWorkflowShape` returns no structural errors. This covers
 *     duplicate step ids, cycles, gate refs to unreachable steps,
 *     priority refs to missing captures, no-root-step, and the full
 *     Phase I-A validator surface.
 *   - `validateSessionSteps` returns none either: what a listen, a send
 *     and an expect must hold for the run to mean what it says.
 */
export function isWorkflowComplete(wf: LiveWorkflow): boolean {
  // Trust boundary: same contract as `isRequestResolvable` — persisted
  // rows the renderer reads raw can be malformed (non-array `steps`
  // would throw here); answer "incomplete" (draft badge, scheduler
  // skips) instead of throwing into the render path.
  try {
    if (!Array.isArray(wf.steps) || wf.steps.length === 0) return false;
    if (wf.steps.some((s) => !isKnownStep(s) || lacksItsRequest(s))) return false;
    if (validateWorkflowShape(wf).length > 0) return false;
    if (validateSessionSteps(wf).length > 0) return false;
    return true;
  } catch {
    return false;
  }
}

/**
 * Does this workflow hold a step of an action the model does not know
 * (the workflow runs plan, Laws)? Such a workflow is read-only here: it
 * can be renamed, moved, switched off and deleted, and is neither edited
 * nor run. It is never complete, and this is the answer that says why —
 * "needs update" where an unfinished workflow reads "incomplete".
 *
 * Same trust boundary as {@link isWorkflowComplete}: a malformed row
 * answers false instead of throwing into the render path.
 */
export function workflowNeedsUpdate(wf: LiveWorkflow): boolean {
  try {
    return Array.isArray(wf.steps) && wf.steps.some((step) => !isKnownStep(step));
  } catch {
    return false;
  }
}

/**
 * Does this workflow hold a session step — a `listen`, a `send` or an
 * `expect`? Such a workflow gives a verdict and publishes no live
 * variable (the workflow runs plan, Decisions log, S16). It is scheduled
 * like any other (S86); a host whose schedule cannot run it whole asks
 * here. A malformed row answers false.
 */
export function workflowHoldsSession(wf: LiveWorkflow): boolean {
  try {
    return Array.isArray(wf.steps) && wf.steps.some(isSessionStep);
  } catch {
    return false;
  }
}

/**
 * Does every step still point at a request that exists? Unlike
 * {@link isWorkflowComplete}, this is deliberately NOT a pure function
 * of the workflow alone — runnability genuinely depends on the request
 * registry, and `isWorkflowComplete`'s `requestUid !== ''` check only
 * catches the never-picked case, not a request deleted out from under
 * a populated `requestUid`. Consumers that hold a request registry
 * (the SW scheduler, the rule-feed resolver) compose
 * `isWorkflowEffective(wf) && workflowStepsResolvable(wf, registry)`;
 * the registry dependency stays explicit at exactly those call sites.
 *
 * Callers MUST only invoke this once the request registry has
 * hydrated — see {@link validateStepRequestsExist}.
 */
export function workflowStepsResolvable(wf: LiveWorkflow, knownRequestUids: ReadonlySet<string>): boolean {
  return validateStepRequestsExist(wf, knownRequestUids).length === 0;
}

/**
 * Single source of truth for "is this workflow a still-drafting,
 * not-yet-published entity?". Drives every UI affordance that
 * distinguishes drafts from live workflows: gray pill on the tab strip,
 * `row-draft` styling in the sidebar, italic tab label, tab-close
 * discard prompt. Mirrors `isRuleDraft` in
 * `packages/core/src/utils/rule-validation.ts`.
 *
 * Reads `published === true` so both `false` and `undefined` collapse
 * to "draft" — matches `isWorkflowEffective`'s contract.
 */
export function isWorkflowDraft(wf: LiveWorkflow): boolean {
  return wf.published !== true;
}

/**
 * Did a person pause this workflow's schedule (the workflow runs plan,
 * Decisions log, S57 and S62)? While it is paused no host starts a run
 * nobody asked for; a press and an agent's run still run, and its last
 * value keeps feeding rules. The field being there is the answer,
 * whatever it holds.
 */
export function isWorkflowSchedulePaused(wf: LiveWorkflow): boolean {
  return wf.schedulePausedAt !== undefined;
}

/**
 * The workflow as it leaves its workspace — an export, an import's
 * create: a pause belongs to the hosts that sync the workflow, so what
 * is carried elsewhere is never paused.
 */
export function withoutSchedulePause(wf: LiveWorkflow): LiveWorkflow {
  const { schedulePausedAt: _paused, ...rest } = wf;
  return rest;
}

/**
 * Single source of truth for "will this workflow's refresh scheduler
 * actually fire?". Combines:
 *
 *   - `wf.published === true` — user committed this draft to live state
 *                               (Save = publish). New workflows from
 *                               `+ New Live Workflow` start
 *                               `published: false` so per-keystroke
 *                               edits don't fire scheduled requests
 *                               against the user's network.
 *   - `wf.enabled === true`   — user's explicit toggle
 *   - `isWorkflowComplete`    — incomplete workflows don't schedule
 *
 * The kinds of its steps are not asked: when a workflow runs is its own
 * setting (the workflow runs plan, Decisions log, S86). What a host's
 * schedule can run whole is that host's to say, at its scheduler.
 *
 * Every call site that needs "effective workflow set" — scheduler
 * enumeration, sidebar badge filter, DNR compile-time sync-warm
 * targeting — should use this instead of re-deriving the predicate.
 */
export function isWorkflowEffective(wf: LiveWorkflow): boolean {
  if (isWorkflowDraft(wf)) return false;
  if (wf.enabled !== true) return false;
  return isWorkflowComplete(wf);
}

/**
 * Does this workflow's kept run feed the live variables bound to it? An
 * effective workflow's does, unless it holds a session step: that one
 * gives a verdict and publishes no live variable (the workflow runs
 * plan, Decisions log, S16) — a binding it kept from before its first
 * session step reads nothing.
 */
export function workflowFeedsLiveVariables(wf: LiveWorkflow): boolean {
  return isWorkflowEffective(wf) && !workflowHoldsSession(wf);
}
