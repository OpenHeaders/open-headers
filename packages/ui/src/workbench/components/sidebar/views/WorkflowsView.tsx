/**
 * WorkflowsView — the Workflows sidebar: WORKFLOWS (the scheduled value
 * producers) and the shared ENVIRONMENTS. It reads and builds these two
 * and nothing of another view.
 */

import { useEnvironments } from '@openheaders/ui/shared/hooks/readers/useEnvironments';
import { useAllLiveCaches } from '@openheaders/ui/shared/hooks/readers/useLiveCache';
import { useLiveVariables } from '@openheaders/ui/shared/hooks/readers/useLiveVariables';
import { useLiveWorkflows } from '@openheaders/ui/shared/hooks/readers/useLiveWorkflows';
import { useRules } from '@openheaders/ui/shared/hooks/readers/useRules';
import type React from 'react';
import { memo, useMemo } from 'react';
import EnvironmentsSection from '../EnvironmentsSection';
import { SidebarFrame } from '../frame/SidebarFrame';
import { NO_TREES, useFrameRows } from '../frame/use-frame-rows';
import { useFrameState } from '../frame/use-frame-state';
import type { TreeDndConfig } from '../tree-dnd/tree-dnd-config';
import { ENVIRONMENTS_TREE } from '../trees/environments/environment-rows';
import { useWorkflowTree } from '../trees/workflows/use-workflow-tree';
import { WORKFLOWS_TREE } from '../trees/workflows/workflow-rows';
import { useSidebarExpansion } from '../useSidebarExpansion';
import { useSidebarOffers } from '../useSidebarOffers';
import WorkflowsSection from '../WorkflowsSection';
import { useEnvironmentsSection } from './use-environments-section';
import type { SidebarViewProps } from './view-props';

const noSpecRows = (): string[] => [];
/** No tree of this view is moved by a drag. */
const NO_DND: readonly TreeDndConfig[] = [];

const WorkflowsView: React.FC<SidebarViewProps> = ({
  view,
  info,
  activeTabId,
  dirtyWorkflowUids,
  unresolvableWorkflowUids,
  expandedKeys,
  sectionsExpanded,
  actions,
}) => {
  // An opened rule's or template's tab opens the rows above its own in
  // the kept expansion from whichever sidebar is showing: their trees
  // are read for that alone.
  const { activeWorkspaceId, localCollectionTrees, templateCollectionTrees } = useRules();
  const offers = useSidebarOffers(activeWorkspaceId);

  const expansion = useSidebarExpansion({
    view,
    sectionsExpanded,
    localCollectionTrees,
    templateCollectionTrees,
    requestCollectionTrees: NO_TREES,
    specExpandableRowIds: noSpecRows,
    setSectionsExpanded: actions.setSectionsExpanded,
    setExpandedKeys: actions.setExpandedKeys,
  });
  const frame = useFrameState({ view, expandedKeys, toggleExpandPersistent: expansion.toggleExpand });

  const { activeEnvironmentId } = useEnvironments();
  const { variables: liveVariables } = useLiveVariables();
  const { workflows: liveWorkflows, updateWorkflow, deleteWorkflow } = useLiveWorkflows();
  const liveWorkflowUids = useMemo(() => liveWorkflows.map((workflow) => workflow.uid), [liveWorkflows]);
  const { byWorkflowUid: liveCaches } = useAllLiveCaches(liveWorkflowUids);

  const workflows = useWorkflowTree(
    {
      offers: offers.rows.workflows,
      sectionOpen: sectionsExpanded.workflows === true,
      liveWorkflows,
      liveVariables,
      liveCaches,
      activeEnvironmentId,
      filterText: frame.filterText,
      dirtyWorkflowUids,
      unresolvableWorkflowUids,
    },
    {
      onSelectLiveWorkflow: actions.onSelectLiveWorkflow,
      renameWorkflow: (uid, name) => updateWorkflow(uid, { name }),
      deleteWorkflow,
      confirmDelete: frame.confirmDelete,
      onExportEntity: actions.onExportEntity,
    },
  );

  const { environments, createNewEnvironment } = useEnvironmentsSection(
    offers,
    frame,
    sectionsExpanded.environments === true,
    actions,
  );
  const faces = useMemo(
    () => ({ [WORKFLOWS_TREE]: workflows.faceOf, [ENVIRONMENTS_TREE]: environments.faceOf }),
    [workflows.faceOf, environments.faceOf],
  );

  const rows = useFrameRows({
    frame,
    view,
    activeTabId,
    // The keys walk the workflows; an environment's row is reached by the pointer.
    flatItems: workflows.rows,
    faces,
    dndConfigs: NO_DND,
    localCollectionTrees,
    templateCollectionTrees,
    requestCollectionTrees: NO_TREES,
    setExpandedKeys: actions.setExpandedKeys,
    setSectionsExpanded: actions.setSectionsExpanded,
    onExportSelection: actions.onExportSelection,
    takeSearchHandle: actions.takeSearchHandle,
  });

  // The road to a new workflow is kept only where the person is offered one.
  const createWorkflow = offers.creates.workflow ? actions.onCreateWorkflow : undefined;

  return (
    <SidebarFrame
      view={view}
      info={info}
      frame={frame}
      rows={rows}
      onHide={actions.onHide}
      onExportSelection={actions.onExportSelection}
      expandAll={expansion.expandAll}
      collapseAll={expansion.collapseAll}
      onCreateWorkflow={createWorkflow}
    >
      <WorkflowsSection
        sectionsExpanded={sectionsExpanded}
        toggleSection={expansion.toggleSection}
        setSectionsExpanded={actions.setSectionsExpanded}
        onCreateWorkflow={createWorkflow}
        workflowNodes={workflows.rows}
        renderNodes={rows.renderNodes}
      />
      <EnvironmentsSection
        sectionsExpanded={sectionsExpanded}
        toggleSection={expansion.toggleSection}
        createNewEnvironment={createNewEnvironment}
        environmentNodes={environments.rows}
        renderNodes={rows.renderNodes}
      />
    </SidebarFrame>
  );
};

export default memo(WorkflowsView);
