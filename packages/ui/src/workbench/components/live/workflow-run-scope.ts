/**
 * The page's scopes for a workflow run that lives in this page (the
 * workflow runs plan, Laws — "The run lives with its session"): the
 * saved workflows and MQTT requests, the scopes of a session a run
 * opens, the one place a run opens its connections at, and a run's
 * resolver for a template outside a request. The
 * engine's own stores are empty in a page realm, so a run here resolves
 * from the renderer scopes, as a page session an editor connects does.
 *
 * Published by the workbench shell for as long as it is mounted — never
 * by an editor: a run needs neither its workflow's tab nor its request's
 * editor open. Single-publisher module slot (the page-session
 * factories' discipline); a run reads the CURRENT scope as it begins
 * and keeps that snapshot to its end.
 */

import { holdLookups } from '@openheaders/core/arrival-trust';
import {
  type ExecutionPlaceFacts,
  type ExecutionPlacePreference,
  resolveExecutionPlacePreference,
  resolveWorkflowRunPlaceFromFacts,
  type WorkflowRunPlace,
  workflowStepNeeds,
} from '@openheaders/core/execution-place';
import type { ScriptPackageModule } from '@openheaders/core/scripts';
import type { ExecutionPlaceRole, LiveWorkflow, MqttRequest } from '@openheaders/core/types';
import { type ResolutionError, resolveTemplate, tookSensitiveValue } from '@openheaders/core/variables';
import {
  buildRendererResolver,
  type RendererResolverInputs,
} from '@openheaders/ui/shared/hooks/variables/useVariableResolver';
import {
  type MqttPageSessionScope,
  makeMqttPageResolutionFactory,
  type PageSessionRun,
} from '../mqtt-request-editor/mqtt-page-session';
import type { RequestAncestryInputs } from '../request-container/ancestry';
import type { PageLeafHeld } from '../shared/page-session-hold';

export interface WorkflowRunScope {
  workspaceId: string;
  workflows: readonly LiveWorkflow[];
  mqttRequests: readonly MqttRequest[];
  /** The scopes of a session `run` opens on `request`; `leafHeld` is the host's read of trust at arrival. */
  mqttSession(request: MqttRequest, leafHeld: PageLeafHeld, run: PageSessionRun): Promise<MqttPageSessionScope>;
  /**
   * Where a run of `workflow` opens its connections on this device — one
   * place for every step, by the workflow's own pick over the global
   * row. A step's request's saved place is not read in a run.
   */
  workflowPlace(workflow: Pick<LiveWorkflow, 'uid' | 'steps'>): WorkflowRunPlace;
  /**
   * A run's resolver for a template outside a request — an `expect`'s
   * address, a criterion's value. A workflow lives in no collection, so
   * no collection scope answers; nothing is asked of a secret manager.
   * `held` is the host's read of trust at arrival for the workspace, the
   * one thing a workflow is held with: held, a template resolves through
   * the held lookups, and `heldBack` counts the references they took.
   */
  templates(run: PageSessionRun, held: boolean): (template: string) => ResolvedRunTemplate;
}

/** One template outside a request as a run reads it. */
export interface ResolvedRunTemplate {
  result: string;
  errors: ResolutionError[];
  /** How many of its references this device held back; 0 where the workspace is not held. */
  heldBack: number;
  /** Whether a value the scopes mark sensitive went into the result. */
  sensitive: boolean;
}

export interface WorkflowRunScopeInputs {
  workspaceId: string;
  resolver: RendererResolverInputs;
  ancestry: RequestAncestryInputs;
  workflows: readonly LiveWorkflow[];
  mqttRequests: readonly MqttRequest[];
  /** The workspace's Package Library — a session hook's `oh.require`. */
  packages: readonly ScriptPackageModule[];
  /** What the place reader takes: the device's facts, the place saved on this device by uid, the global row. */
  places: {
    facts: ExecutionPlaceFacts;
    placeOf(uid: string): ExecutionPlaceRole | undefined;
    global: ExecutionPlacePreference;
  };
}

export function makeWorkflowRunScope(inputs: WorkflowRunScopeInputs): WorkflowRunScope {
  const { workspaceId, workflows, mqttRequests, places } = inputs;
  const mqttSession = makeMqttPageResolutionFactory(inputs.resolver, inputs.ancestry, workspaceId, inputs.packages);
  return {
    workspaceId,
    workflows,
    mqttRequests,
    mqttSession,
    workflowPlace: (workflow) =>
      resolveWorkflowRunPlaceFromFacts(places.facts, {
        needs: workflowStepNeeds(workflow, (uid) => mqttRequests.find((request) => request.uid === uid)?.url),
        preference: resolveExecutionPlacePreference(places.placeOf(workflow.uid), places.global),
      }),
    templates: (run, held) => {
      const resolver = buildRendererResolver(
        { ...inputs.resolver, activeEnvironmentId: run.environmentId },
        held ? { deferredVaultMode: 'defer' } : undefined,
      );
      resolver.setStepCaptures(run.stepCaptures);
      if (!held) {
        return (template) => {
          const { result, errors, variables } = resolver.resolveTemplate(template);
          return { result, errors, heldBack: 0, sensitive: tookSensitiveValue(variables) };
        };
      }
      const hold = holdLookups({
        flat: (name) => resolver.resolve(name),
        scoped: (name, namespace) => resolver.resolveScopedWithDiagnostics(name, namespace),
      });
      const environments = {
        activeEnvironmentId: run.environmentId,
        defaultEnvironmentId: inputs.resolver.defaultEnvironmentId,
      };
      return (template) => {
        const { result, errors, variables } = resolveTemplate(template, hold.flat, hold.scoped, environments);
        const heldBack = errors.filter((error) => hold.took(error.namespace, error.variableName)).length;
        return { result, errors, heldBack, sensitive: tookSensitiveValue(variables) };
      };
    },
  };
}

let current: WorkflowRunScope | null = null;

/** `null` — the shell is gone, or shows no workspace: nothing runs in this page. */
export function publishWorkflowRunScope(scope: WorkflowRunScope | null): void {
  current = scope;
}

export function getWorkflowRunScope(): WorkflowRunScope | null {
  return current;
}
