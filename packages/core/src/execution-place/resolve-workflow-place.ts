/**
 * The place reader for a workflow — "Run workflow on" with a request's
 * meaning: the run stays on the host that started it and every step's
 * connection opens at ONE place. Built on the request reader alone: a
 * step that opens a connection asks what its request would (a Call an
 * HTTP send, a Listen an MQTT session by its request's scheme), and the
 * workflow's answer is the meet of its steps' — a place runs the
 * workflow only where it runs every step.
 *
 * Automatic is the first place, in the reader's own order, that runs
 * them all. A pick is asked of every step and the first step that cannot
 * honour it answers, so a picked place is named as unavailable, never
 * replaced. With no place for them all, the first step that cannot run
 * by itself answers with its own state and rung.
 *
 * What a place away from here is handed — the secret-manager values the
 * steps' requests name, the cookie jar a delegated call leaves behind —
 * is the whole workflow's, so whichever step answers carries it.
 */

import { isCallStep, isListenStep } from '../live/step-actions';
import type { WorkflowStep } from '../types/live';
import {
  type ExecutionPlaceInput,
  type ExecutionPlacePreference,
  type ExecutionPlaceResolution,
  type ExecutionPlaceRole,
  type ExecutionPlaceRosterRow,
  type ExecutionRequestKind,
  type MqttTransport,
  mqttTransportOf,
  resolveExecutionPlace,
  resolveExecutionPlaceRoster,
} from './resolve-execution-place';

/** What one step asks of a place: the connection its action opens. */
export interface WorkflowStepNeed {
  kind: Exclude<ExecutionRequestKind, 'mock'>;
  /** A Listen's — its MQTT request's scheme. */
  mqttTransport?: MqttTransport;
}

export interface WorkflowPlaceInput
  extends Pick<
    ExecutionPlaceInput,
    | 'markers'
    | 'desktopApp'
    | 'desktopAppLaunchable'
    | 'workspaceServer'
    | 'serverAllowed'
    | 'serverSendOffered'
    | 'preference'
    | 'delegationKnobs'
    | 'secretManagerReferences'
  > {
  /** One a step that opens a connection, in the workflow's order (`workflowStepNeeds`). */
  needs: readonly WorkflowStepNeed[];
}

type Needs = readonly [WorkflowStepNeed, ...WorkflowStepNeed[]];
type Resolutions = readonly [ExecutionPlaceResolution, ...ExecutionPlaceResolution[]];

const CALL: WorkflowStepNeed = { kind: 'http' };

const ROLES: readonly ExecutionPlaceRole[] = ['here', 'desktop-app', 'workspace-server'];

/**
 * A Call opens an HTTP send; a Listen opens its MQTT request's session
 * (`mqttUrlOf` answers the request's URL by its uid); a Send and a Wait
 * ride the Listen's session and ask nothing.
 */
export function workflowStepNeeds(
  workflow: { steps: readonly WorkflowStep[] },
  mqttUrlOf: (requestUid: string) => string | undefined,
): WorkflowStepNeed[] {
  const needs: WorkflowStepNeed[] = [];
  for (const step of workflow.steps) {
    if (isCallStep(step)) {
      needs.push(CALL);
    } else if (isListenStep(step)) {
      needs.push({ kind: 'mqtt', mqttTransport: mqttTransportOf(mqttUrlOf(step.sessionRequestUid) ?? '') });
    }
  }
  return needs;
}

/** A workflow that opens no connection asks what a Call would — the one kind every place opens. */
function needsOf(input: WorkflowPlaceInput): Needs {
  const [first, ...rest] = input.needs;
  return first !== undefined ? [first, ...rest] : [CALL];
}

function stepInput(
  input: WorkflowPlaceInput,
  need: WorkflowStepNeed,
  preference: ExecutionPlacePreference,
): ExecutionPlaceInput {
  const { needs: _needs, ...device } = input;
  return { ...device, ...need, preference };
}

function runsAt(resolution: ExecutionPlaceResolution, place: ExecutionPlaceRole): boolean {
  return resolution.state === 'ready' && resolution.place === place;
}

/** The first step that does not run at `place`; the first step where they all do. */
function answerAt(each: Resolutions, place: ExecutionPlaceRole): ExecutionPlaceResolution {
  return each.find((one) => !runsAt(one, place)) ?? each[0];
}

export function resolveWorkflowExecutionPlace(input: WorkflowPlaceInput): ExecutionPlaceResolution {
  const [first, ...rest] = needsOf(input);
  const asked = (preference: ExecutionPlacePreference): Resolutions => [
    resolveExecutionPlace(stepInput(input, first, preference)),
    ...rest.map((need) => resolveExecutionPlace(stepInput(input, need, preference))),
  ];
  const available = ROLES.filter((role) => asked(role).every((each) => runsAt(each, role)));
  const preference = input.preference ?? 'auto';
  const answer = preference === 'auto' ? automatic(asked, available) : answerAt(asked(preference), preference);
  return { ...answer, alternatives: available.filter((role) => role !== answer.place) };
}

function automatic(
  asked: (preference: ExecutionPlacePreference) => Resolutions,
  available: readonly ExecutionPlaceRole[],
): ExecutionPlaceResolution {
  const [place] = available;
  if (place !== undefined) return answerAt(asked(place), place);
  const alone = asked('auto');
  // Where each step runs somewhere and no one place runs them all, the
  // first step's own place is named as the one another cannot honour.
  return alone.find((each) => each.state !== 'ready') ?? answerAt(asked(alone[0].place), alone[0].place);
}

/** A row is available only where every step's is; the first step whose row is not says why. */
export function resolveWorkflowExecutionPlaceRoster(input: WorkflowPlaceInput): readonly ExecutionPlaceRosterRow[] {
  const [first, ...rest] = needsOf(input);
  const rows = resolveExecutionPlaceRoster(stepInput(input, first, 'auto'));
  const others = rest.flatMap((need) => resolveExecutionPlaceRoster(stepInput(input, need, 'auto')));
  return rows.map((row) =>
    row.available ? (others.find((other) => other.role === row.role && !other.available) ?? row) : row,
  );
}
