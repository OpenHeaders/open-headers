/**
 * Where the workspace's `{{live.<name>}}` references stand on this
 * surface, from the stores a send reads: the variables, the workflows
 * that fill them and those workflows' runs. Every surface that shows a
 * live value or says why there is none reads it here, so no two of them
 * can disagree — the resolver's registry is made from the same states.
 */

import {
  type LiveReferenceState,
  liveNamesWithoutValue,
  liveReferenceStates,
  liveRegistryOf,
} from '@openheaders/core/live';
import type { LiveRegistry } from '@openheaders/core/variables';
import { useMemo } from 'react';
import { useEnvVarVault } from '../readers/useEnvVarVault';
import { useAllLiveCaches } from '../readers/useLiveCache';
import { useLiveVariables } from '../readers/useLiveVariables';
import { useLiveWorkflows } from '../readers/useLiveWorkflows';

const NO_VARIABLE: LiveReferenceState = { kind: 'no-variable' };

export interface LiveReferences {
  /** Every live variable's state by its name. */
  states: ReadonlyMap<string, LiveReferenceState>;
  /** The references that hold a value — what a resolver is fed. */
  registry: LiveRegistry;
  /** The live variables that exist and hold no value — what a surface's resolver marks apart from a miss. */
  namesWithoutValue: ReadonlySet<string>;
  activeEnvironmentId: string | null;
  /** `null` with no environment selected. */
  activeEnvironmentName: string | null;
  /** The variables, the workflows and their runs have all been read. */
  isReady: boolean;
}

export interface LiveReference extends Omit<LiveReferences, 'states' | 'registry' | 'namesWithoutValue'> {
  state: LiveReferenceState;
}

export function useLiveReferences(): LiveReferences {
  const { environments, activeEnvironmentId } = useEnvVarVault();
  const { variables, isReady: variablesReady } = useLiveVariables();
  const { workflows, isReady: workflowsReady } = useLiveWorkflows();
  const workflowUids = useMemo(() => workflows.map((workflow) => workflow.uid), [workflows]);
  const { byWorkflowUid, isReady: runsReady } = useAllLiveCaches(workflowUids);

  const states = useMemo(
    () =>
      liveReferenceStates({
        variables,
        workflows,
        runsByWorkflow: byWorkflowUid,
        activeEnvironmentId,
        knownRequestUids: null,
        nowMs: Date.now(),
      }),
    [variables, workflows, byWorkflowUid, activeEnvironmentId],
  );
  const registry = useMemo(() => liveRegistryOf(states), [states]);
  const namesWithoutValue = useMemo(() => liveNamesWithoutValue(states), [states]);
  const activeEnvironmentName =
    environments.find((environment) => environment.uid === activeEnvironmentId)?.name ?? null;
  const isReady = variablesReady && workflowsReady && runsReady;

  return useMemo(
    () => ({ states, registry, namesWithoutValue, activeEnvironmentId, activeEnvironmentName, isReady }),
    [states, registry, namesWithoutValue, activeEnvironmentId, activeEnvironmentName, isReady],
  );
}

export function useLiveReference(name: string): LiveReference {
  const { states, activeEnvironmentId, activeEnvironmentName, isReady } = useLiveReferences();
  return { state: states.get(name) ?? NO_VARIABLE, activeEnvironmentId, activeEnvironmentName, isReady };
}
