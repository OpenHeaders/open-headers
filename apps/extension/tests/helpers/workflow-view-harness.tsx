/**
 * A saved workflow in its one view, as the editor mounts it: the draft
 * primed from the workflow, the selection held beside it, the run this
 * page last saw, and the active environment's cache row where a suite
 * hands one.
 */

import type { LiveWorkflowRunSnapshot } from '@openheaders/core/bridge';
import { draftFromWorkflow } from '@openheaders/core/live';
import type { LiveWorkflow } from '@openheaders/core/types';
import { useArrangedDraft } from '@openheaders/ui/workbench/components/live/use-arranged-draft';
import { useShownWorkflowRun } from '@openheaders/ui/workbench/components/live/use-workflow-run';
import WorkflowView from '@openheaders/ui/workbench/components/live/WorkflowView';
import type React from 'react';
import { useState } from 'react';

export const SavedWorkflowView: React.FC<{
  workflow: LiveWorkflow;
  needsUpdate?: boolean;
  cacheRun?: LiveWorkflowRunSnapshot | null;
}> = ({ workflow, needsUpdate = false, cacheRun = null }) => {
  const { draft, places, edit, move, history } = useArrangedDraft(() => draftFromWorkflow(workflow, []));
  const [selectedStepUid, setSelectedStepUid] = useState<string | null>(null);
  const run = useShownWorkflowRun(workflow, needsUpdate);
  return (
    <WorkflowView
      draft={draft}
      setDraft={edit}
      history={history}
      places={places}
      onMovePlaces={move}
      readOnly={needsUpdate}
      selectedStepUid={selectedStepUid}
      onSelectStep={setSelectedStepUid}
      workflow={workflow}
      run={run}
      cacheRun={cacheRun}
    />
  );
};
