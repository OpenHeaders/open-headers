/**
 * WorkbenchToolWindow — the per-slot tool-window body dispatcher. The
 * shell (`WorkbenchContent`) mounts one of these per dock slot via
 * `ShellLayout`'s `renderToolWindow` render prop; the `id` switch picks
 * the panel to mount and threads the openers, decoration sets, and
 * layout handlers down to it.
 *
 * The four sidebar-backed tool windows (`http-rules`, `api-requests`,
 * `variables`, `workflows`) share the same `Sidebar` component — a
 * `view` prop gates which sections render so keyboard nav, filter, and
 * toolbar stay shared behavior instead of four forks.
 *
 * Pure presentation glue: every input arrives as a prop so the shell
 * stays the single owner of the openers, the import/export ref, the
 * decoration sets, and the sidebar tree state. The `id` switch order
 * mirrors the dock's tool-window vocabulary — leave it alone.
 */

import type { LiveWorkflow } from '@openheaders/core/types';
import type React from 'react';
import { lazy, Suspense, useEffect, useMemo, useRef } from 'react';
import type { MutableRefObject, RefObject } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import WorkflowStatusPanel from '../live/WorkflowStatusPanel';
import ActivityFeedPanel from '../panels/ActivityFeedPanel';
import DocsPanel from '../panels/DocsPanel';
import ServerAdminPanel from '../server-admin/ServerAdminPanel';
import { NotificationsPanel } from '@openheaders/ui/shared/notifications';
import SpecPreviewPanel from '../panels/spec-preview/SpecPreviewPanel';
import VariablesPanel from '../panels/variables-panel';
import Sidebar from '../sidebar/Sidebar';

// Lazy: xterm only loads when a terminal actually renders — the window
// exists solely on hosts with the `terminal` capability (registry
// `requiresCapability` gate), so other hosts never fetch the chunk.
const TerminalPanel = lazy(() => import('../panels/terminal/TerminalPanel'));
// Pulls the panel-package network table (TrafficList + detail); lazy so
// browser workbenches that never register the observability capabilities
// don't bundle it.
const TrafficMonitorPanel = lazy(() => import('../panels/TrafficMonitorPanel'));
// Lazy for the same reason: the window exists solely on hosts with the
// `workspaceGit` capability (registry `requiresCapability` gate).
const GitLogPanel = lazy(() => import('../panels/git/GitLogPanel'));
const CommitToolPanel = lazy(() => import('../panels/git/commit/CommitToolPanel'));
// Lazy like the others: only hosts with the `activityMonitor` capability
// render the real panel — everywhere else the window is the teaser.
const ActivityMonitorPanel = lazy(() => import('../panels/activity-monitor/ActivityMonitorPanel'));
import { DesktopTeaser } from '@openheaders/ui/shared/desktop-teaser';
import type { SidebarView } from '../sidebar/types';
import type { SidebarSearchHandle } from '../sidebar/useTreeSearch';
import { buildEntityExportScope, buildSelectionExportScope } from '../workspace-export/build-export-scope';
import type { ImportExportModalsHandle } from '../workspace-export/ImportExportModals';
import type { UseEditorGroupsApi } from '../../hooks/useEditorGroups';
import type { EntityStatusSets } from '../../hooks/useEntityStatusSets';
import type { UseTabOpenersApi } from '../../hooks/useTabOpeners';
import type { RequestKind } from '../../request-kind-menu';
import type { ToolLayoutApi } from '../../hooks/useToolLayout';
import type { UseWorkbenchSidebarStateApi } from '../../hooks/useWorkbenchSidebarState';
import { getToolWindowInfo } from '../../tool-window-info';
import { isToolWindowTeased, TOOL_WINDOW_MAP } from '../../tool-windows';
import type { DockSlot, ToolWindowId, WorkbenchTab } from '../../types';
import { type GitEntityOpeners, registerGitEntityOpeners } from '../panels/git/git-entity-opener';
import { SERVICE_REVEAL_TARGETS } from '../panels/activity-monitor/service-reveal';
import { getWorkbenchTerminalTabs } from '../panels/terminal/terminal-instance';
import { useTerminalSessionLabel } from '../panels/terminal/terminal-tab-label';

interface WorkbenchToolWindowProps {
  id: ToolWindowId;
  slot: DockSlot;

  // Layout state machine.
  tl: ToolLayoutApi;

  // Editor-groups slice.
  activeTabId: UseEditorGroupsApi['activeTabId'];

  // Tab openers (useTabOpeners).
  openEditTab: UseTabOpenersApi['openEditTab'];
  openCreateTab: UseTabOpenersApi['openCreateTab'];
  openCollectionOverview: UseTabOpenersApi['openCollectionOverview'];
  openFolderOverview: UseTabOpenersApi['openFolderOverview'];
  openRequestCollectionOverview: UseTabOpenersApi['openRequestCollectionOverview'];
  openRequestFolderOverview: UseTabOpenersApi['openRequestFolderOverview'];
  openTemplateEditTab: UseTabOpenersApi['openTemplateEditTab'];
  openTemplateCollectionOverview: UseTabOpenersApi['openTemplateCollectionOverview'];
  openTemplateFolderOverview: UseTabOpenersApi['openTemplateFolderOverview'];
  openEnvironmentEdit: UseTabOpenersApi['openEnvironmentEdit'];
  openSpecEdit: UseTabOpenersApi['openSpecEdit'];
  openRulesFile: UseTabOpenersApi['openRulesFile'];
  openMockEdit: UseTabOpenersApi['openMockEdit'];
  openDuplicateRequestScratch: UseTabOpenersApi['openDuplicateRequestScratch'];
  /** Handed in where an environment may be made in the shown workspace. */
  openCreateEnvironment?: () => void;
  openWorkspaceVariables: UseTabOpenersApi['openWorkspaceVariables'];
  openVault: UseTabOpenersApi['openVault'];
  openScriptPackages: UseTabOpenersApi['openScriptPackages'];
  openLiveVariables: UseTabOpenersApi['openLiveVariables'];
  openCollectionVariables: UseTabOpenersApi['openCollectionVariables'];
  openRequestCollectionVariables: UseTabOpenersApi['openRequestCollectionVariables'];
  openTemplateCollectionVariables: UseTabOpenersApi['openTemplateCollectionVariables'];
  openLiveWorkflowEdit: UseTabOpenersApi['openLiveWorkflowEdit'];
  openCreateLiveWorkflow: UseTabOpenersApi['openCreateLiveWorkflow'];
  openRequestEditTab: UseTabOpenersApi['openRequestEditTab'];
  openCreateRequestTab: UseTabOpenersApi['openCreateRequestTab'];
  /** Destination-less request create — the API Requests header `+`
   *  offers every protocol and resolves the collection itself. */
  onCreateRequestOfKind: (kind: RequestKind) => void;
  /** Adds the sample request collection — the API Requests section's own press. */
  onAddSampleCollection: () => Promise<void>;
  openGrpcRequestEditTab: UseTabOpenersApi['openGrpcRequestEditTab'];
  openCreateGrpcRequestTab: UseTabOpenersApi['openCreateGrpcRequestTab'];
  openWebSocketRequestEditTab: UseTabOpenersApi['openWebSocketRequestEditTab'];
  openCreateWebSocketRequestTab: UseTabOpenersApi['openCreateWebSocketRequestTab'];
  openMqttRequestEditTab: UseTabOpenersApi['openMqttRequestEditTab'];
  openCreateMqttRequestTab: UseTabOpenersApi['openCreateMqttRequestTab'];
  openGraphqlRequestEditTab: UseTabOpenersApi['openGraphqlRequestEditTab'];
  openCreateGraphqlRequestTab: UseTabOpenersApi['openCreateGraphqlRequestTab'];
  openResponseExampleTab: UseTabOpenersApi['openResponseExampleTab'];
  openGrpcResponseExampleTab: UseTabOpenersApi['openGrpcResponseExampleTab'];
  openWsResponseExampleTab: UseTabOpenersApi['openWsResponseExampleTab'];
  openMqttResponseExampleTab: UseTabOpenersApi['openMqttResponseExampleTab'];
  openLiveVariableEdit: UseTabOpenersApi['openLiveVariableEdit'];
  openProxyRequestInspect: UseTabOpenersApi['openProxyRequestInspect'];
  openLiveNetworkRequestInspect: UseTabOpenersApi['openLiveNetworkRequestInspect'];
  openLiveStorageDocInspect: UseTabOpenersApi['openLiveStorageDocInspect'];
  openSessionReplayRequestInspect: UseTabOpenersApi['openSessionReplayRequestInspect'];
  openSettingsTab: UseTabOpenersApi['openSettingsTab'];
  openServerAdmin: UseTabOpenersApi['openServerAdmin'];

  // Shell-local handlers.
  handleDeleteRule: (uid: string) => void;
  handleViewActivityEntity: (entityType: string, entityId: string) => void;

  // Imperative refs.
  importExportRef: RefObject<ImportExportModalsHandle | null>;
  sidebarSearchRefs: MutableRefObject<Map<SidebarView, SidebarSearchHandle | null>>;

  // Decoration sets (useEntityStatusSets).
  dirtyRuleUids: EntityStatusSets['dirtyRuleUids'];
  unresolvableRuleUids: EntityStatusSets['unresolvableRuleUids'];
  dirtyRequestUids: EntityStatusSets['dirtyRequestUids'];
  dirtyWorkflowUids: EntityStatusSets['dirtyWorkflowUids'];
  dirtySpecUids: EntityStatusSets['dirtySpecUids'];
  rulesFileDirty: EntityStatusSets['rulesFileDirty'];
  unresolvableWorkflowUids: EntityStatusSets['unresolvableWorkflowUids'];

  // Sidebar tree-expansion state (useWorkbenchSidebarState).
  sidebarState: UseWorkbenchSidebarStateApi;

  // Panel context.
  activeTab: WorkbenchTab | undefined;
  liveWorkflows: LiveWorkflow[];
}

const WorkbenchToolWindow: React.FC<WorkbenchToolWindowProps> = ({
  id,
  slot,
  tl,
  activeTabId,
  openEditTab,
  openCreateTab,
  openCollectionOverview,
  openFolderOverview,
  openRequestCollectionOverview,
  openRequestFolderOverview,
  openTemplateEditTab,
  openTemplateCollectionOverview,
  openTemplateFolderOverview,
  openEnvironmentEdit,
  openSpecEdit,
  openRulesFile,
  openMockEdit,
  openDuplicateRequestScratch,
  openCreateEnvironment,
  openWorkspaceVariables,
  openVault,
  openScriptPackages,
  openLiveVariables,
  openCollectionVariables,
  openRequestCollectionVariables,
  openTemplateCollectionVariables,
  openLiveWorkflowEdit,
  openCreateLiveWorkflow,
  openRequestEditTab,
  openCreateRequestTab,
  onCreateRequestOfKind,
  onAddSampleCollection,
  openGrpcRequestEditTab,
  openCreateGrpcRequestTab,
  openWebSocketRequestEditTab,
  openCreateWebSocketRequestTab,
  openMqttRequestEditTab,
  openCreateMqttRequestTab,
  openGraphqlRequestEditTab,
  openCreateGraphqlRequestTab,
  openResponseExampleTab,
  openGrpcResponseExampleTab,
  openWsResponseExampleTab,
  openMqttResponseExampleTab,
  openLiveVariableEdit,
  openProxyRequestInspect,
  openLiveNetworkRequestInspect,
  openLiveStorageDocInspect,
  openSessionReplayRequestInspect,
  openSettingsTab,
  openServerAdmin,
  handleDeleteRule,
  handleViewActivityEntity,
  importExportRef,
  sidebarSearchRefs,
  dirtyRuleUids,
  unresolvableRuleUids,
  dirtyRequestUids,
  dirtyWorkflowUids,
  dirtySpecUids,
  rulesFileDirty,
  unresolvableWorkflowUids,
  sidebarState,
  activeTab,
  liveWorkflows,
}) => {
  const t = useT();
  const terminalSessionLabel = useTerminalSessionLabel();

  // Jump to Source (the git surfaces' changed-file trees): this host
  // offers its tab openers while mounted; the ref carries the latest
  // closures so the registration itself happens once.
  const entityOpeners: GitEntityOpeners = {
    openEditTab,
    openRequestEditTab,
    openGrpcRequestEditTab,
    openWebSocketRequestEditTab,
    openMqttRequestEditTab,
    openGraphqlRequestEditTab,
    openTemplateEditTab,
    openSpecEdit,
    openMockEdit,
    openLiveWorkflowEdit,
    openLiveVariables,
    openEnvironmentEdit,
    openWorkspaceVariables,
    openVault,
    openRulesFile,
    openCollectionOverview,
    openRequestCollectionOverview,
    openTemplateCollectionOverview,
    openFolderOverview,
    openRequestFolderOverview,
    openTemplateFolderOverview,
  };
  const entityOpenersRef = useRef(entityOpeners);
  entityOpenersRef.current = entityOpeners;
  useEffect(() => registerGitEntityOpeners(() => entityOpenersRef.current), []);
  // One object while the language stands — read by the windows whose
  // copy depends on nothing else (the four sidebars), so a sidebar
  // handed it at every render of the shell is handed nothing new.
  const steadyInfo = useMemo(() => getToolWindowInfo(id, t), [id, t]);
  // Capability-gated window on a host without the capability: render
  // the desktop teaser instead of the real panel. Checked BEFORE the
  // switch so the lazy chunks below (xterm, git, proxy table) are
  // never fetched on hosts that can't run them.
  const def = TOOL_WINDOW_MAP[id];
  if (isToolWindowTeased(def)) {
    return <DesktopTeaser feature={def.teaserWhenUnavailable} icon={def.icon} />;
  }
  switch (id) {
    case 'server-admin':
      return (
        <ServerAdminPanel
          activeSection={activeTab?.mode === 'server-admin' ? (activeTab.serverAdminSection ?? 'users') : null}
          onClose={() => tl.closeDock(slot)}
          onOpenSection={(section) => openServerAdmin(section)}
        />
      );
    case 'http-rules':
    case 'api-requests':
    case 'variables':
    case 'workflows':
      return (
        <Sidebar
          view={id}
          info={steadyInfo}
          activeTabId={activeTabId}
          onSelectRule={openEditTab}
          onCreateRule={openCreateTab}
          onDeleteRule={handleDeleteRule}
          onExportEntity={(args) => importExportRef.current?.openExportModal(buildEntityExportScope(args))}
          onExportSelection={(entities) =>
            importExportRef.current?.openExportModal(buildSelectionExportScope(entities))
          }
          onOpenCollectionOverview={openCollectionOverview}
          onOpenFolderOverview={openFolderOverview}
          onOpenRequestCollectionOverview={openRequestCollectionOverview}
          onOpenRequestFolderOverview={openRequestFolderOverview}
          onSelectTemplate={openTemplateEditTab}
          onOpenTemplateCollectionOverview={openTemplateCollectionOverview}
          onOpenTemplateFolderOverview={openTemplateFolderOverview}
          onSelectEnvironment={openEnvironmentEdit}
          onSelectSpec={openSpecEdit}
          onOpenRulesFile={openRulesFile}
          onSelectMock={openMockEdit}
          onOpenMockRequest={openDuplicateRequestScratch}
          onOpenWorkspaceVariables={openWorkspaceVariables}
          onOpenVault={openVault}
          onOpenLiveVariables={openLiveVariables}
          onOpenScriptPackages={openScriptPackages}
          onOpenCollectionVariables={openCollectionVariables}
          onOpenRequestCollectionVariables={openRequestCollectionVariables}
          onOpenTemplateCollectionVariables={openTemplateCollectionVariables}
          onSelectLiveWorkflow={openLiveWorkflowEdit}
          onCreateWorkflow={(context) => openCreateLiveWorkflow(context)}
          onSelectRequest={openRequestEditTab}
          onCreateRequest={openCreateRequestTab}
          onCreateRequestOfKind={onCreateRequestOfKind}
          onAddSampleCollection={onAddSampleCollection}
          onSelectGrpcRequest={openGrpcRequestEditTab}
          onCreateGrpcRequest={openCreateGrpcRequestTab}
          onSelectWebSocketRequest={openWebSocketRequestEditTab}
          onCreateWebSocketRequest={openCreateWebSocketRequestTab}
          onSelectMqttRequest={openMqttRequestEditTab}
          onCreateMqttRequest={openCreateMqttRequestTab}
          onSelectGraphqlRequest={openGraphqlRequestEditTab}
          onCreateGraphqlRequest={openCreateGraphqlRequestTab}
          onSelectResponseExample={openResponseExampleTab}
          onSelectGrpcResponseExample={openGrpcResponseExampleTab}
          onSelectWsResponseExample={openWsResponseExampleTab}
          onSelectMqttResponseExample={openMqttResponseExampleTab}
          onImport={(ctx) => importExportRef.current?.openImportSource(ctx)}
          searchRef={(handle: SidebarSearchHandle | null) => {
            if (handle) sidebarSearchRefs.current.set(id as SidebarView, handle);
            else sidebarSearchRefs.current.delete(id as SidebarView);
          }}
          dirtyRuleUids={dirtyRuleUids}
          unresolvableRuleUids={unresolvableRuleUids}
          dirtyRequestUids={dirtyRequestUids}
          dirtyWorkflowUids={dirtyWorkflowUids}
          dirtySpecUids={dirtySpecUids}
          rulesFileDirty={rulesFileDirty}
          unresolvableWorkflowUids={unresolvableWorkflowUids}
          onHide={() => tl.closeDock(slot)}
          expandedKeys={sidebarState.expandedKeys}
          setExpandedKeys={sidebarState.setExpandedKeys}
          sectionsExpanded={sidebarState.getSectionsForView(id)}
          setSectionsExpanded={(updater) => sidebarState.setSectionsForView(id, updater)}
        />
      );
    case 'workflow-status':
      return (
        <WorkflowStatusPanel
          info={getToolWindowInfo('workflow-status', t)}
          onClose={() => tl.toggleWindow('workflow-status')}
          // `openLiveWorkflowEdit` expects `(uid, name, seedSteps?)`.
          // The sidebar only knows the uid; look up the name from
          // the workflow list so the tab title renders correctly.
          onOpenWorkflow={(uid) => {
            const wf = liveWorkflows.find((w) => w.uid === uid);
            openLiveWorkflowEdit(uid, wf?.name ?? t('workbench.shell.fallback.workflow'));
          }}
          // Empty-state CTA — same action as the Workflows navigator's
          // Create button, revealing that navigator so the draft has a
          // visible home.
          onCreateWorkflow={() => {
            tl.activateWindow('workflows');
            openCreateLiveWorkflow();
          }}
        />
      );
    case 'activity':
      return (
        <ActivityFeedPanel
          info={getToolWindowInfo('activity', t)}
          onClose={() => tl.toggleWindow('activity')}
          onViewEntity={handleViewActivityEntity}
        />
      );
    case 'activity-monitor':
      return (
        <Suspense fallback={null}>
          <ActivityMonitorPanel
            info={getToolWindowInfo('activity-monitor', t)}
            active={tl.state.docks[slot].active === 'activity-monitor'}
            onHide={() => tl.closeDock(slot)}
            terminalLabel={terminalSessionLabel}
            onRevealService={(kind) => {
              const target = SERVICE_REVEAL_TARGETS[kind];
              if ('settingsCategory' in target) {
                openSettingsTab({ categoryId: target.settingsCategory });
                return;
              }
              if (tl.state.hidden.includes(target.toolWindow)) tl.restoreWindow(target.toolWindow);
              tl.activateWindow(target.toolWindow);
            }}
            onRevealTerminal={(sessionId) => {
              const tabs = getWorkbenchTerminalTabs();
              const tab = tabs?.tabForSession(sessionId) ?? null;
              if (tabs === null || tab === null) return;
              // The pane that holds the tab follows the registry's activation and takes the focus.
              tabs.activateTab(tab.id);
              if (tl.state.hidden.includes('terminal')) tl.restoreWindow('terminal');
              tl.activateWindow('terminal');
            }}
          />
        </Suspense>
      );
    case 'notifications':
      return (
        <NotificationsPanel
          info={getToolWindowInfo('notifications', t)}
          onClose={() => tl.toggleWindow('notifications')}
        />
      );
    case 'docs':
      return <DocsPanel info={getToolWindowInfo('docs', t)} onClose={() => tl.toggleWindow('docs')} />;
    case 'spec-preview':
      return (
        <SpecPreviewPanel
          info={getToolWindowInfo('spec-preview', t)}
          onClose={() => tl.toggleWindow('spec-preview')}
          activeTab={activeTab ?? null}
          active={tl.state.docks[slot].active === 'spec-preview'}
          onOpenSpec={openSpecEdit}
        />
      );
    case 'var-scope':
      return (
        <VariablesPanel
          info={getToolWindowInfo('var-scope', t)}
          onClose={() => tl.toggleWindow('var-scope')}
          activeTab={activeTab ?? null}
          onOpenVault={openVault}
          onOpenWorkspaceVariables={openWorkspaceVariables}
          onOpenLiveVariables={openLiveVariables}
          onOpenLiveVariableEdit={openLiveVariableEdit}
          onOpenEnvironmentEdit={openEnvironmentEdit}
          onCreateEnvironment={openCreateEnvironment}
          onOpenRuleCollectionVariables={openCollectionVariables}
          onOpenRequestCollectionVariables={openRequestCollectionVariables}
          onOpenTemplateCollectionVariables={openTemplateCollectionVariables}
        />
      );
    case 'traffic-monitor':
      return (
        <Suspense fallback={null}>
          <TrafficMonitorPanel
            info={getToolWindowInfo(id, t)}
            dockSlot={slot}
            onHide={() => tl.closeDock(slot)}
            onOpenProxyRequest={openProxyRequestInspect}
            onOpenLiveRequest={openLiveNetworkRequestInspect}
            onOpenStorageDoc={openLiveStorageDocInspect}
            onOpenProxySettings={() => openSettingsTab({ categoryId: 'proxyTrust' })}
            onOpenSessionRequest={openSessionReplayRequestInspect}
            activeTab={activeTab ?? null}
          />
        </Suspense>
      );
    case 'terminal':
      return (
        <Suspense fallback={null}>
          <TerminalPanel
            info={getToolWindowInfo('terminal', t)}
            dockSlot={slot}
            active={tl.state.docks[slot].active === 'terminal'}
            onHide={() => tl.closeDock(slot)}
          />
        </Suspense>
      );
    case 'git':
      return (
        <Suspense fallback={null}>
          <GitLogPanel
            info={getToolWindowInfo('git', t)}
            dockSlot={slot}
            onHide={() => tl.closeDock(slot)}
            onMoveTo={(target) => tl.moveWindow('git', target)}
            onRemoveFromSidebar={() => tl.hideWindow('git')}
          />
        </Suspense>
      );
    case 'commit':
      return (
        <Suspense fallback={null}>
          <CommitToolPanel info={getToolWindowInfo('commit', t)} onHide={() => tl.closeDock(slot)} />
        </Suspense>
      );
    default:
      return null;
  }
};

export default WorkbenchToolWindow;
