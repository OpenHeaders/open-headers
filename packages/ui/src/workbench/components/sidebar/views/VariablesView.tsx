/**
 * VariablesView — the Variables sidebar: the Vault, Workspace Variables
 * and Live Variables opener rows and the shared ENVIRONMENTS. It reads
 * and builds these and nothing of another view.
 */

import { useRules } from '@openheaders/ui/shared/hooks/readers/useRules';
import type React from 'react';
import { memo, useMemo } from 'react';
import EnvironmentsSection from '../EnvironmentsSection';
import { SidebarFrame } from '../frame/SidebarFrame';
import { NO_TREES, useFrameRows } from '../frame/use-frame-rows';
import { useFrameState } from '../frame/use-frame-state';
import type { TreeDndConfig } from '../tree-dnd/tree-dnd-config';
import { ENVIRONMENTS_TREE } from '../trees/environments/environment-rows';
import { useSidebarExpansion } from '../useSidebarExpansion';
import { useSidebarOffers } from '../useSidebarOffers';
import { useVariableSingletonNodes } from '../useVariableSingletonNodes';
import VariablesSection from '../VariablesSection';
import { useEnvironmentsSection } from './use-environments-section';
import type { SidebarViewProps } from './view-props';

const noSpecRows = (): string[] => [];
/** No tree of this view is moved by a drag. */
const NO_DND: readonly TreeDndConfig[] = [];

const VariablesView: React.FC<SidebarViewProps> = ({
  view,
  info,
  activeTabId,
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

  const { vaultNode, workspaceVarsNode, liveVarsNode } = useVariableSingletonNodes({
    onOpenVault: actions.onOpenVault,
    onOpenWorkspaceVariables: actions.onOpenWorkspaceVariables,
    onOpenLiveVariables: actions.onOpenLiveVariables,
  });

  const { environments, createNewEnvironment } = useEnvironmentsSection(
    offers,
    frame,
    sectionsExpanded.environments === true,
    actions,
  );
  const faces = useMemo(() => ({ [ENVIRONMENTS_TREE]: environments.faceOf }), [environments.faceOf]);

  const rows = useFrameRows({
    frame,
    view,
    activeTabId,
    flatItems: environments.rows,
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
      createNewEnvironment={createNewEnvironment}
    >
      <VariablesSection
        filterText={frame.filterText}
        vaultNode={vaultNode}
        workspaceVarsNode={workspaceVarsNode}
        liveVarsNode={liveVarsNode}
        isSelected={rows.interaction.isSelected}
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

export default memo(VariablesView);
