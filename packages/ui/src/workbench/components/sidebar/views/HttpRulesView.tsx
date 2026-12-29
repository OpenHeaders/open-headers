/**
 * HttpRulesView — the HTTP Rules sidebar: RULES, TEMPLATES and the
 * shared ENVIRONMENTS. It reads and builds these three and nothing of
 * another view.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { useRules } from '@openheaders/ui/shared/hooks/readers/useRules';
import { useVariableResolver } from '@openheaders/ui/shared/hooks/variables/useVariableResolver';
import type React from 'react';
import { memo, useMemo } from 'react';
import { buildCreateMenuItems } from '../build-sidebar-menus';
import EnvironmentsSection from '../EnvironmentsSection';
import { SidebarFrame } from '../frame/SidebarFrame';
import { NO_TREES, useFrameRows } from '../frame/use-frame-rows';
import { useFrameState } from '../frame/use-frame-state';
import RulesSection from '../RulesSection';
import { ENVIRONMENTS_TREE } from '../trees/environments/environment-rows';
import { RULES_TREE } from '../trees/rules/rule-rows';
import { useRulesTree } from '../trees/rules/use-rules-tree';
import { TEMPLATES_TREE } from '../trees/templates/template-rows';
import { useTemplateTrees } from '../trees/templates/use-template-trees';
import { useSidebarExpansion } from '../useSidebarExpansion';
import { useSidebarOffers } from '../useSidebarOffers';
import { useTreeDndConfigs } from '../useTreeDndConfigs';
import { useNewRuleCollection, useNewTemplateCollection } from '../writes/use-creates';
import { useRuleToggle } from '../writes/use-rule-toggle';
import { useEnvironmentsSection } from './use-environments-section';
import { NO_UIDS, type SidebarViewProps } from './view-props';

const noSpecRows = (): string[] => [];

const HttpRulesView: React.FC<SidebarViewProps> = ({
  view,
  info,
  activeTabId,
  dirtyRuleUids,
  unresolvableRuleUids = NO_UIDS,
  expandedKeys,
  sectionsExpanded,
  actions,
}) => {
  const t = useT();
  const {
    rules,
    activeWorkspaceId,
    localCollections,
    localCollectionTrees,
    pauseMarkers,
    pausedUids,
    togglePause,
    clearPauseOverride,
    clearNestedPauseOverrides,
    updateLocalRule,
    deleteLocalCollection,
    createLocalFolder,
    renameLocalFolder,
    deleteLocalFolder,
    renameLocalCollection,
    createLocalCollection,
    templateCollections,
    templateCollectionTrees,
    deleteTemplate,
    updateTemplate,
    createTemplateCollection,
    renameTemplateCollection,
    deleteTemplateCollection,
    createTemplateFolder,
    renameTemplateFolder,
    deleteTemplateFolder,
  } = useRules();

  // What the person is offered in the shown workspace: read once here,
  // handed to every builder, menu and section below.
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

  const mayMove = useMemo(
    () => ({
      rules: offers.rows.rules.move,
      requests: offers.rows.requests.move,
      templates: offers.rows.templates.move,
    }),
    [offers.rows],
  );
  const { rulesDndConfig, templateDndConfig } = useTreeDndConfigs({ activeWorkspaceId, mayMove });
  const dndConfigs = useMemo(
    () => [rulesDndConfig, templateDndConfig].filter((config) => config !== null),
    [rulesDndConfig, templateDndConfig],
  );

  const handleToggleRule = useRuleToggle(activeWorkspaceId, offers.rows.rules.rule.switchOnOff);
  const resolver = useVariableResolver();

  const rulesTree = useRulesTree(
    {
      offers: offers.rows.rules,
      sectionOpen: sectionsExpanded.rules === true,
      rules,
      localCollectionTrees,
      localCollections,
      pauseMarkers,
      pausedUids,
      unresolvableRuleUids,
      resolver,
      dirtyRuleUids,
      isExpandedKey: frame.isExpandedKey,
      filterText: frame.filterText,
    },
    {
      setExpandedKeys: actions.setExpandedKeys,
      toggleExpand: frame.toggleExpand,
      setRenamingId: frame.setRenamingId,
      confirmDelete: frame.confirmDelete,
      handleToggleRule,
      togglePause,
      clearPauseOverride,
      clearNestedPauseOverrides,
      updateLocalRule,
      createLocalFolder,
      renameLocalFolder,
      deleteLocalFolder,
      renameLocalCollection,
      deleteLocalCollection,
      onCreateRule: actions.onCreateRule,
      onSelectRule: actions.onSelectRule,
      onDeleteRule: actions.onDeleteRule,
      onExportEntity: actions.onExportEntity,
      onOpenCollectionOverview: actions.onOpenCollectionOverview,
      onOpenFolderOverview: actions.onOpenFolderOverview,
      onOpenCollectionVariables: actions.onOpenCollectionVariables,
    },
  );

  const templates = useTemplateTrees(
    {
      offers: offers.rows.templates,
      sectionOpen: sectionsExpanded.templates === true,
      templateCollectionTrees,
      isExpandedKey: frame.isExpandedKey,
      filterText: frame.filterText,
    },
    {
      setExpandedKeys: actions.setExpandedKeys,
      toggleExpand: frame.toggleExpand,
      setRenamingId: frame.setRenamingId,
      confirmDelete: frame.confirmDelete,
      createTemplateFolder,
      renameTemplateFolder,
      deleteTemplateFolder,
      renameTemplateCollection,
      deleteTemplateCollection,
      updateTemplate,
      deleteTemplate,
      onCreateRule: actions.onCreateRule,
      onSelectTemplate: actions.onSelectTemplate,
      onOpenTemplateCollectionOverview: actions.onOpenTemplateCollectionOverview,
      onOpenTemplateFolderOverview: actions.onOpenTemplateFolderOverview,
      onExportEntity: actions.onExportEntity,
      onOpenCollectionVariables: actions.onOpenTemplateCollectionVariables,
    },
  );

  const { environments, createNewEnvironment } = useEnvironmentsSection(
    offers,
    frame,
    sectionsExpanded.environments === true,
    actions,
  );

  const createNewCollection = useNewRuleCollection({
    offered: offers.creates.ruleCollection,
    localCollections,
    createLocalCollection,
    setSectionsExpanded: actions.setSectionsExpanded,
    onOpenCollectionOverview: actions.onOpenCollectionOverview,
  });
  const createNewTemplateCollection = useNewTemplateCollection({
    offered: offers.creates.templateCollection,
    templateCollections,
    createTemplateCollection,
    setSectionsExpanded: actions.setSectionsExpanded,
    onOpenTemplateCollectionOverview: actions.onOpenTemplateCollectionOverview,
  });

  // The Templates section is one list: the system rows, then the workspace's own.
  const templateRows = useMemo(
    () => [...templates.systemRows, ...templates.rows],
    [templates.systemRows, templates.rows],
  );
  // The rows this view shows, in display order — a folded section's list is empty.
  const flatItems = useMemo(
    () => [...rulesTree.rows, ...templateRows, ...environments.rows],
    [rulesTree.rows, templateRows, environments.rows],
  );
  const faces = useMemo(
    () => ({
      [RULES_TREE]: rulesTree.faceOf,
      [TEMPLATES_TREE]: templates.faceOf,
      [ENVIRONMENTS_TREE]: environments.faceOf,
    }),
    [rulesTree.faceOf, templates.faceOf, environments.faceOf],
  );

  const rows = useFrameRows({
    frame,
    view,
    activeTabId,
    flatItems,
    faces,
    dndConfigs,
    localCollectionTrees,
    templateCollectionTrees,
    requestCollectionTrees: NO_TREES,
    setExpandedKeys: actions.setExpandedKeys,
    setSectionsExpanded: actions.setSectionsExpanded,
    onExportSelection: actions.onExportSelection,
    takeSearchHandle: actions.takeSearchHandle,
  });

  // The road to a new rule is kept only where the person is offered one.
  const createRule = offers.creates.rule ? actions.onCreateRule : undefined;
  const createMenuItems = buildCreateMenuItems(
    { ...(createRule ? { onCreateRule: createRule } : {}), ...(createNewCollection ? { createNewCollection } : {}) },
    t,
  );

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
      createMenuItems={createMenuItems}
    >
      <RulesSection
        sectionsExpanded={sectionsExpanded}
        toggleSection={expansion.toggleSection}
        createMenuItems={createMenuItems}
        rulesNodes={rulesTree.rows}
        rulesDndConfig={rulesDndConfig}
        createNewCollection={createNewCollection}
        templateNodes={templateRows}
        templateDndConfig={templateDndConfig}
        createNewTemplateCollection={createNewTemplateCollection}
        list={rows.list}
      />
      <EnvironmentsSection
        sectionsExpanded={sectionsExpanded}
        toggleSection={expansion.toggleSection}
        createNewEnvironment={createNewEnvironment}
        environmentNodes={environments.rows}
        list={rows.list}
      />
    </SidebarFrame>
  );
};

export default memo(HttpRulesView);
