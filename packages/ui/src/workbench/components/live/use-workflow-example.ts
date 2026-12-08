/**
 * useWorkflowExample — the example a new workflow's start offers (the
 * workflow runs plan, Decisions log, S88): steps over the sample
 * collection that pass a value from one to the next
 * (`sample-workflow-example.ts`).
 *
 * The steps are made on the sample the workspace already holds, where one
 * still has the requests the example names; otherwise the press adds the
 * sample first — the same write, and the same notice, as "Add the sample
 * collection" — and makes them on that one. Where the workspace holds
 * none and the person may not add it there is no example to offer.
 */

import type { DraftStep } from '@openheaders/core/live';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useRequests } from '@openheaders/ui/shared/hooks/readers/useRequests';
import { useCallback, useMemo } from 'react';
import { useWorkbenchEditingScopeWorkspaceId } from '../../hooks/EditingScopeWorkspaceContext';
import { useSampleCollectionAdder } from '../../hooks/useAddSampleCollection';
import { buildSampleCollectionPlan } from '../../sample-collection';
import { buildExampleSteps, exampleRequestsOfAdded, findExampleCollection } from '../../sample-workflow-example';

export interface WorkflowExample {
  /** The example's name. */
  name: string;
  /** The sample collection the steps are made on — `null` where the press adds one first. */
  collectionName: string | null;
  /** The example's steps; `null` where the sample could not be added. */
  build: () => Promise<DraftStep[] | null>;
}

interface UseWorkflowExampleOptions {
  /** Whether the person may add the sample collection. */
  mayAddSample: boolean;
  /** Listen and Wait are offered: the example holds them. */
  sessionAuthoring: boolean;
}

export function useWorkflowExample({
  mayAddSample,
  sessionAuthoring,
}: UseWorkflowExampleOptions): WorkflowExample | null {
  const t = useT();
  const workspaceId = useWorkbenchEditingScopeWorkspaceId();
  const { collectionTrees } = useRequests();
  const plan = useMemo(() => buildSampleCollectionPlan(t), [t]);
  const found = useMemo(() => findExampleCollection(collectionTrees, plan), [collectionTrees, plan]);
  const addSample = useSampleCollectionAdder({ workspaceId, surfaceId: 'workbench', offered: mayAddSample });

  const build = useCallback(async () => {
    const added = found === null ? await addSample() : null;
    const requests = found?.requests ?? (added === null ? null : exampleRequestsOfAdded(added.requestUids));
    return requests === null ? null : buildExampleSteps(requests, { sessionAuthoring });
  }, [found, addSample, sessionAuthoring]);

  return useMemo(
    () =>
      found === null && !mayAddSample ? null : { name: plan.exampleName, collectionName: found?.name ?? null, build },
    [found, mayAddSample, plan, build],
  );
}
