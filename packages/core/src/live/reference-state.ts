/**
 * Where a `{{live.<name>}}` reference stands: the one answer a surface
 * reads to say what fills the reference and why it holds a value or
 * holds none.
 *
 * The gates are the executor's own, in its order — a variable that is
 * on, an override typed by hand, a workflow that can run, the run kept
 * for the active environment alone — so a surface never shows a value a
 * send would not use. A state with no value names the one thing between
 * the reference and its value.
 */

import type { LiveVariable, LiveWorkflow } from '../types/live';
import type { WorkflowRunCache } from '../types/live-cache';
import { parseReference } from '../variables/namespaces';
import type { LiveRegistry, ResolvedLiveValue } from '../variables/resolver/registries';
import { isLiveVariableDraft } from './variable-state';
import { isWorkflowComplete, isWorkflowDraft, workflowStepsResolvable } from './workflow-state';

/** Why a reference stays without a value however often its workflow is run. */
export type LiveReferenceIdleCause = 'variable-off' | 'workflow-missing' | 'workflow-off' | 'workflow-unfinished';

export type LiveReferenceState =
  /** No live variable has the name. */
  | { kind: 'no-variable' }
  | { kind: 'idle'; variable: LiveVariable; workflow: LiveWorkflow | null; cause: LiveReferenceIdleCause }
  /** No run filled it in the active environment; `ranElsewhere` when another environment holds one. */
  | { kind: 'not-run'; variable: LiveVariable; workflow: LiveWorkflow; ranElsewhere: boolean }
  /** The last attempt failed and no earlier run left a value. */
  | { kind: 'failed'; variable: LiveVariable; workflow: LiveWorkflow; stepId: string | null; message: string | null }
  /** The last run passed and its capture held nothing. */
  | { kind: 'no-value'; variable: LiveVariable; workflow: LiveWorkflow }
  | {
      kind: 'value';
      variable: LiveVariable;
      /** `null` only under an override: a value typed by hand needs no workflow. */
      workflow: LiveWorkflow | null;
      value: string;
      overridden: boolean;
      /** Past the run's own expiry. */
      expired: boolean;
      /** The workflow or an input changed since the value was made. */
      needsRerun: boolean;
      /** When the run made the value — `null` under an override. */
      extractedAt: number | null;
      expiresAt: number | null;
    };

export interface LiveReferenceInput {
  variables: readonly LiveVariable[];
  workflows: readonly LiveWorkflow[];
  /** Every kept run of a workflow, by its uid — one per environment. */
  runsByWorkflow: Readonly<Record<string, readonly WorkflowRunCache[] | undefined>>;
  activeEnvironmentId: string | null;
  /** The workspace's request uids, or `null` while they are not known: a workflow is then not held to them. */
  knownRequestUids: ReadonlySet<string> | null;
  nowMs: number;
}

function idleCauseOf(
  workflow: LiveWorkflow,
  knownRequestUids: ReadonlySet<string> | null,
): LiveReferenceIdleCause | null {
  if (workflow.enabled !== true) return 'workflow-off';
  if (isWorkflowDraft(workflow) || !isWorkflowComplete(workflow)) return 'workflow-unfinished';
  if (knownRequestUids !== null && !workflowStepsResolvable(workflow, knownRequestUids)) return 'workflow-unfinished';
  return null;
}

/** The live variable's name a reference reads, as written between the braces — `null` for any other reference. */
export function liveNameOfReference(reference: string): string | null {
  const parsed = parseReference(reference);
  return parsed.ok && parsed.ref.namespace === 'live' ? parsed.ref.name : null;
}

export function liveReferenceState(name: string, input: LiveReferenceInput): LiveReferenceState {
  const variable = input.variables.find((each) => each.name === name);
  if (variable === undefined) return { kind: 'no-variable' };
  const workflow = input.workflows.find((each) => each.uid === variable.workflowUid);
  return stateOfVariable(variable, workflow === undefined ? null : standingOf(workflow, input), input);
}

/** Every live variable's state by its name — the one a reference to that name reads. */
export function liveReferenceStates(input: LiveReferenceInput): ReadonlyMap<string, LiveReferenceState> {
  // A workflow is judged once, however many variables it fills.
  const standings = new Map<string, WorkflowStanding>();
  for (const workflow of input.workflows) {
    if (!standings.has(workflow.uid)) standings.set(workflow.uid, standingOf(workflow, input));
  }
  const states = new Map<string, LiveReferenceState>();
  for (const variable of input.variables) {
    if (states.has(variable.name)) continue;
    states.set(variable.name, stateOfVariable(variable, standings.get(variable.workflowUid) ?? null, input));
  }
  return states;
}

/** The registry a resolver is fed: the references that hold a value, and no other. */
export function liveRegistryOf(states: ReadonlyMap<string, LiveReferenceState>): LiveRegistry {
  const registry = new Map<string, ResolvedLiveValue>();
  for (const [name, state] of states) {
    if (state.kind !== 'value') continue;
    registry.set(name, {
      value: state.value,
      workflowUid: state.variable.workflowUid,
      ...(state.expired ? { stale: true } : {}),
      ...(state.needsRerun ? { definitionallyStale: true } : {}),
    });
  }
  return registry;
}

/**
 * The live variables that exist and hold no value — not run, a failed
 * run that left none, a capture that held nothing, a variable or a
 * workflow that cannot fill it. A surface's resolver is told them, so a
 * reference to one reads apart from a name no live variable has.
 */
export function liveNamesWithoutValue(states: ReadonlyMap<string, LiveReferenceState>): ReadonlySet<string> {
  const names = new Set<string>();
  for (const [name, state] of states) {
    if (state.kind !== 'value') names.add(name);
  }
  return names;
}

/** A workflow and what keeps its runs from filling a variable, if anything does. */
interface WorkflowStanding {
  workflow: LiveWorkflow;
  idleCause: LiveReferenceIdleCause | null;
}

function standingOf(workflow: LiveWorkflow, input: LiveReferenceInput): WorkflowStanding {
  return { workflow, idleCause: idleCauseOf(workflow, input.knownRequestUids) };
}

function stateOfVariable(
  variable: LiveVariable,
  standing: WorkflowStanding | null,
  input: LiveReferenceInput,
): LiveReferenceState {
  const workflow = standing?.workflow ?? null;
  if (variable.enabled !== true) return { kind: 'idle', variable, workflow, cause: 'variable-off' };

  const draft = isLiveVariableDraft(variable);
  const override = variable.manualOverride;
  if (!draft && override !== undefined && (override.until === undefined || override.until > input.nowMs)) {
    return {
      kind: 'value',
      variable,
      workflow,
      value: override.value,
      overridden: true,
      expired: false,
      needsRerun: false,
      extractedAt: null,
      expiresAt: override.until ?? null,
    };
  }

  if (standing === null) return { kind: 'idle', variable, workflow: null, cause: 'workflow-missing' };
  const { workflow: filler, idleCause } = standing;
  if (idleCause !== null) return { kind: 'idle', variable, workflow: filler, cause: idleCause };

  const runs = input.runsByWorkflow[filler.uid] ?? [];
  const run = runs.find((each) => each.environmentId === input.activeEnvironmentId);
  if (run === undefined) return { kind: 'not-run', variable, workflow: filler, ranElsewhere: runs.length > 0 };

  const value = run.stepCaptures[variable.stepId]?.[variable.captureName];
  if (value === undefined) {
    if (run.consecutiveFailures > 0) {
      return {
        kind: 'failed',
        variable,
        workflow: filler,
        stepId: run.lastErrorStepId ?? null,
        message: run.lastErrorMessage ?? null,
      };
    }
    return { kind: 'no-value', variable, workflow: filler };
  }
  // A variable goes live with the first run that fills it: one bound after the last run waits for the next.
  if (draft) return { kind: 'not-run', variable, workflow: filler, ranElsewhere: false };
  return {
    kind: 'value',
    variable,
    workflow: filler,
    value,
    overridden: false,
    expired: run.expiresAt !== null && run.expiresAt < input.nowMs,
    needsRerun: run.definitionallyStale === true,
    extractedAt: run.extractedAt,
    expiresAt: run.expiresAt,
  };
}
