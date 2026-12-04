/**
 * Rules App — full-page rule management in its own browser tab.
 *
 * App.tsx is a thin wiring layer: data hooks (tabs, rules, templates)
 * flow into extracted module-hooks (useTabOpeners, useWorkspaceIntentRouter,
 * useTabSyncEffects, useCommandPaletteData, useTabLifecycle), and the
 * shell is rendered via ShellLayout + EditorGroupRenderer with
 * render-prop hooks for the editor body and tool-window content.
 */

import ErrorBoundary from '@openheaders/ui/components/ErrorBoundary';
import UnitErrorFallback from '@openheaders/ui/components/UnitErrorFallback';
import { EnvironmentProvider } from '@openheaders/ui/context';
import { FilesProvider } from '@openheaders/ui/context';
import { getActiveExtensionWorkspaceSyncMirror } from '@openheaders/ui/context';
import { LiveVariablesProvider } from '@openheaders/ui/context';
import { LiveWorkflowsProvider } from '@openheaders/ui/context';
import { OAuthBundlesProvider } from '@openheaders/ui/context';
import { PauseMarkersProvider } from '@openheaders/ui/context';
import { RequestsProvider } from '@openheaders/ui/context';
import { RuleProvider } from '@openheaders/ui/context';
import { useUiTheme } from '@openheaders/ui/context';
import { VaultProvider } from '@openheaders/ui/context';
import { WorkspaceVariablesProvider } from '@openheaders/ui/context';
import { FaultProbe, ROOT_FAULT_UNIT, settleFault } from '@openheaders/ui/shared/fault-injection';
import { useEnvironments } from '@openheaders/ui/shared/hooks/readers/useEnvironments';
import { useLiveVariables } from '@openheaders/ui/shared/hooks/readers/useLiveVariables';
import { useLiveWorkflows } from '@openheaders/ui/shared/hooks/readers/useLiveWorkflows';
import { useRequests } from '@openheaders/ui/shared/hooks/readers/useRequests';
import { useAllGrpcResponseExamples } from '@openheaders/ui/shared/hooks/readers/useGrpcResponseExamples';
import { useAllWsResponseExamples } from '@openheaders/ui/shared/hooks/readers/useWsResponseExamples';
import { useAllMqttResponseExamples } from '@openheaders/ui/shared/hooks/readers/useMqttResponseExamples';
import { useMocks } from '@openheaders/ui/shared/hooks/readers/useMocks';
import { useAllResponseExamples } from '@openheaders/ui/shared/hooks/readers/useResponseExamples';
import { useRules } from '@openheaders/ui/shared/hooks/readers/useRules';
import { useSpecs } from '@openheaders/ui/shared/hooks/readers/useSpecs';
import { useWorkspaces } from '@openheaders/ui/shared/hooks/readers/useWorkspaces';
import { pressOffered } from '@openheaders/ui/shared/permissions/press-acts';
import { useHeldActs } from '@openheaders/ui/shared/permissions/useHeldActs';
import { applyMockUpdate } from '@openheaders/ui/shared/sync/mock-write-client';
import { applySpecUpdate } from '@openheaders/ui/shared/sync/spec-write-client';
import {
  COLLECTION_ENTITY_TYPE,
  ENVIRONMENT_ENTITY_TYPE,
  LIVE_VARIABLE_ENTITY_TYPE,
  LIVE_WORKFLOW_ENTITY_TYPE,
  REQUEST_COLLECTION_ENTITY_TYPE,
  REQUEST_ENTITY_TYPE,
  RULE_ENTITY_TYPE,
  SPEC_RULES_ENTITY_TYPE,
  TEMPLATE_COLLECTION_ENTITY_TYPE,
  TEMPLATE_ENTITY_TYPE,
  VAULT_ENTITY_TYPE,
  WORKSPACE_VARIABLES_ENTITY_TYPE,
} from '@openheaders/core/sync';
import { hostBridge } from '@openheaders/core/bridge';
import { hasCapability } from '@openheaders/core/capabilities';
import type { PostmanImportSummary } from '@openheaders/core/import';
import type { CompanionRevealTarget } from '@openheaders/core/protocol';
import { App as AntApp, theme } from 'antd';
import type React from 'react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ActiveEditorDirtyProvider,
  ActiveEditorLifecycleProvider,
  ActiveFieldFocusProvider,
  ActiveTabEntityProvider,
  AwarenessIdentityProvider,
  type SurfaceIdentityHandle,
  SurfaceAwarenessPublisher,
  useSetActiveTabEntity,
} from '@openheaders/ui/shared/awareness';
import 'allotment/dist/style.css';
import { createShellEventBus, ShellEventBusContext } from '@openheaders/ui/shared/dock-layout';
import type { EditingScopeViewStateApi } from '@openheaders/ui/shared/editing-scope-view-state';
import { getCurrentHost, instanceLabel } from '@openheaders/ui/shared/host-vocabulary';
import { noteViewportSeen } from '@openheaders/ui/shared/product-telemetry';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { computeBreadcrumbs } from './breadcrumbs';
import CommandPalette from './components/shell/CommandPalette';
import EditorGroupRenderer, { type RenderLeafHeaderContext } from './components/shell/EditorGroupRenderer';
import EmptyState, { type VariableCreateScope, ZeroWorkspaceAdminEmptyState } from './components/shell/EmptyState';
import { viewActivityEntity } from './components/panels/activity-view-router';
import { getWorkbenchTerminalTabs } from './components/panels/terminal/terminal-instance';
import { toggleTerminalTabSearch } from './components/panels/terminal/terminal-tab-search-toggle';
import MigrationReportModal from './components/import/MigrationReportModal';
import { WorkflowRunScopePublisher } from './components/live/WorkflowRunScopePublisher';
import { useWatchRunningMocks } from './components/mock/use-running-mocks';
import SaveToCollectionModal from './components/save/SaveToCollectionModal';
import ShellLayout from './components/shell/ShellLayout';
import type { SidebarView } from './components/sidebar/types';
import type { SidebarSearchHandle } from './components/sidebar/useTreeSearch';
import StatusBar from './components/shell/StatusBar';
import { renderTabLabel, tabIcon } from './components/tabbar/tab-format';
import TopBar from './components/shell/TopBar';
import WorkbenchTabBody from './components/shell/WorkbenchTabBody';
import WorkbenchToolWindow from './components/shell/WorkbenchToolWindow';
import { VariablePopoverProvider } from './components/template-input/VariablePopoverHost';
import OrgWorkspaceAccessNotice from './components/workspace/OrgWorkspaceAccessNotice';
import { CapturePartitionHosts } from '../panel/components/CapturePartitionHosts';
import { renderWorkspacePrefix } from './components/workspace/workspace-prefix';
import ImportExportModals, { type ImportExportModalsHandle } from './components/workspace-export/ImportExportModals';
import { useDeveloperCommandSection } from './developer-diagnostics';
import { findLeaf } from './editor-groups';
import {
  EditingScopeWorkspaceProvider,
  useWorkbenchEditingScopeWorkspaceId,
} from './hooks/EditingScopeWorkspaceContext';
import { ImportTextProvider } from './hooks/ImportTextContext';
import { OpenRulesFileProvider } from './hooks/OpenRulesFileContext';
import { OpenServerAdminProvider } from './hooks/OpenServerAdminContext';
import { OpenSettingsProvider } from './hooks/OpenSettingsContext';
import { OpenVaultProvider } from './hooks/OpenVaultContext';
import { type WorkflowOpeners, WorkflowOpenersProvider } from './hooks/WorkflowOpenersContext';
import { useAddSampleCollection } from './hooks/useAddSampleCollection';
import { useCommandPaletteData } from './hooks/useCommandPaletteData';
import { useEditingScopeWorkspaceId } from './hooks/useEditingScopeWorkspaceId';
import { useOpenBeside } from './hooks/use-open-beside';
import { useEditorGroups } from './hooks/useEditorGroups';
import { useEditorRegistrations } from './hooks/useEditorRegistrations';
import { useEntityStatusSets } from './hooks/useEntityStatusSets';
import { useFocusRegion } from './hooks/useFocusRegion';
import { InspectorNavProvider, useInspectorNav } from './hooks/useInspectorNav';
import { type ResponsiveLayout, useResponsiveLayout } from './hooks/useResponsiveLayout';
import { useAdoptActiveWorkspaceIntoSurface } from './hooks/useAdoptActiveWorkspaceIntoSurface';
import { SurfaceWorkspaceAdoptProvider } from './hooks/SurfaceWorkspaceAdoptContext';
import { SwitchWorkspaceProvider } from './hooks/SwitchWorkspaceContext';
import { useRequestExecutionPlaces } from './execution-place/local-place';
import { useSaveRequestFlow } from './hooks/useSaveRequestFlow';
import { useSaveRuleFlow } from './hooks/useSaveRuleFlow';
import { useTabLifecycle } from './hooks/useTabLifecycle';
import { useTabOpeners } from './hooks/useTabOpeners';
import { createOffersOf, offersRequestWithNoPlace } from './offers/create-offers';
import { useTabSyncEffects } from './hooks/useTabSyncEffects';
import { useWhatsNewAutoOpen } from './hooks/useWhatsNewAutoOpen';
import { useWorkbenchActiveTab } from './hooks/useWorkbenchActiveTab';
import {
  readWorkspaceFallThrough,
  useToolLayout,
  useWorkbenchEditingScopeViewState,
  type WorkbenchViewState,
} from './hooks/useToolLayout';
import { useUrlWorkspaceBindingMirror } from './hooks/useUrlWorkspaceBindingMirror';
import { useWorkbenchShortcutActions } from './hooks/useWorkbenchShortcutActions';
import { useGitHeadNotice } from './hooks/useGitHeadNotice';
import { useWorkbenchSidebarState } from './hooks/useWorkbenchSidebarState';
import { useWorkbenchWorkspaceSlice } from './hooks/useWorkbenchWorkspaceSlice';
import { subscribeGitPanelReveal } from './data/git-panel-reveal';
import { takeServerAdminLanding } from './data/server-admin-landing';
import { subscribeServerAdminReveal } from './data/server-admin-reveal';
import { subscribeSettingsReveal } from './data/settings-reveal';
import { subscribeSpecsSectionReveal } from './data/specs-section-reveal';
import { subscribeTrafficStorageReveal } from './data/traffic-storage-reveal';
import { installMockCallsStore } from './data/mock-calls-store';
import { installMockStateStore } from './data/mock-state-store';
import { installRunningMocksStore } from './data/running-mocks-store';
import { installWorkflowRunStore } from './data/workflow-run-store';
import { subscribeWorkflowStatusReveal } from './data/workflow-status-reveal';
import { useWorkspaceIntentRouter } from './hooks/useWorkspaceIntentRouter';
import { useWorkspaceShortcuts } from './hooks/useWorkspaceShortcuts';
import { useWorkspaceTabTitle } from './hooks/useWorkspaceTabTitle';
import { useAppUpdateTask, useMigrationPullTask } from '@openheaders/ui/shared/background-tasks';
import {
  AppUpdateToast,
  DownloadFeedbackToast,
  SecurityUpdateBanner,
  useAppUpdateNotification,
  useDesktopAppSuggestion,
  usePackageDataNotices,
  useSecretsStorageNotice,
  useSeedNotifications,
  useUpdatedNotification,
} from '@openheaders/ui/shared/notifications';
import { UpdateDialog } from '@openheaders/ui/shared/updates';
import type { RequestKind } from './request-kind-menu';
import { TEMPLATES_BY_TYPE } from './rule-templates';
import { EnvSwitcherProvider } from './services/env-switcher';
import { ConnectionProvider } from './settings/ConnectionContext';
import { saveDiagnosticsBundle } from './settings/diagnostics-bundle';
import { get as getSetting } from './settings/store';
import { BackendRowOutcomeToast, SettingsModal } from './settings/ui';
import { openReportIssueDialog, ReportIssueDialog } from './support';
import { noteToolWindowFeatureUsed } from './feature-usage';
import { getFocusedDock } from './stores/focus-region-store';
import { isToolWindowTeased, TOOL_WINDOW_MAP } from './tool-windows';
import type { DockSlot, RequestContainerSection, ToolWindowId, WorkbenchTab } from './types';
import { findFolderByUid } from '@openheaders/ui/shared/variables';

// Companion-reveal targets → this surface's dock tool windows. The
// wire vocabulary names features; both observability features land on
// the unified Traffic Monitor window. `workbench` (bare focus) and
// `mcp` (a Settings category) are handled where the broadcast arrives.
const REVEAL_WINDOW_BY_TARGET: Partial<Record<CompanionRevealTarget, ToolWindowId>> = {
  terminal: 'terminal',
  git: 'git',
  commit: 'commit',
  proxy: 'traffic-monitor',
  liveNetwork: 'traffic-monitor',
  activityMonitor: 'activity-monitor',
};

// ── Shell loader ────────────────────────────────────────────────────

interface WorkbenchInnerProps {
  /**
   * Lifts the tab's editing-scope workspaceId up to {@link Workbench}'s
   * awareness identity provider mount so the lifeline `bind` message
   * carries the correct workspace ref. Resolved deep inside
   * {@link WorkbenchTabAware} (after `useWorkbenchWorkspaceSlice` has
   * corrected stale bindings) and propagated upward via this setter
   * (design § 4.0.7 lifeline trust contract). Lint #14 — slice resolver
   * before lifeline — stays satisfied because the slice still fires
   * lexically before the provider; the lifeline opens with `null` on
   * cold mount and re-binds when this setter fires.
   */
  onLifelineWorkspaceIdChange: (workspaceId: string | null) => void;
}

const WorkbenchInner: React.FC<WorkbenchInnerProps> = ({ onLifelineWorkspaceIdChange }) => {
  const { isDarkMode } = useUiTheme();
  const { token } = theme.useToken();
  const perTab = useWorkbenchEditingScopeViewState();

  if (!perTab.ready) {
    return (
      <div
        className="rules-shell rules-shell-loading"
        data-theme={isDarkMode ? 'dark' : 'light'}
        style={{ background: token.colorBgLayout }}
      />
    );
  }

  return <WorkbenchTabAware perTab={perTab} onLifelineWorkspaceIdChange={onLifelineWorkspaceIdChange} />;
};

/**
 * Tab-workspace-aware shell layer. Owns the slice owner (single
 * `workspaceChanged` subscriber per tab), the per-tab seam
 * (`useEditingScopeWorkspaceId`), and the per-workspace panel-ratio loader
 * (BC-MWPT-10). Mounting the layer inside-out — slice owner → tab
 * workspace id → layout → providers → RuleProvider with override —
 * gives every descendant a per-tab-correct view of "which workspace
 * is this tab editing right now" before the rule data binds.
 */
const WorkbenchTabAware: React.FC<{
  perTab: EditingScopeViewStateApi<WorkbenchViewState>;
  onLifelineWorkspaceIdChange: (workspaceId: string | null) => void;
}> = ({ perTab, onLifelineWorkspaceIdChange }) => {
  const { isDarkMode } = useUiTheme();
  const { token } = theme.useToken();
  useWorkbenchWorkspaceSlice(perTab);
  // After a back-end switch repoints the active workspace to the new
  // host's default, snap THIS surface (and its URL) onto it. Scoped to
  // the tab that ran the switch via context — other tabs keep their
  // bindings.
  const adoptActiveWorkspaceIntoSurface = useAdoptActiveWorkspaceIntoSurface(perTab);
  const editingScopeWorkspaceId = useEditingScopeWorkspaceId(perTab);
  // Mirror the editing-scope workspace into the URL hash via
  // history.replaceState. Cold mount: resolver already boots from
  // `/ws/<wsId>/` if present. Warm gestures (in-tab switcher,
  // cross-workspace inheritance, runtime deletion fallback): URL
  // catches up here so address bar / bookmarks / tab-restore always
  // reflect the actual binding.
  useUrlWorkspaceBindingMirror(editingScopeWorkspaceId);
  const layout = useResponsiveLayout(editingScopeWorkspaceId);

  // Push the editing-scope workspaceId up to {@link Workbench}'s
  // awareness identity provider so the lifeline binds (and rebinds on
  // tab-workspace divergence) to the right WorkspaceServiceState. The
  // slice resolver above has already corrected stale bindings, so the
  // lifeline trust contract (§ 4.0.7) holds.
  useEffect(() => {
    onLifelineWorkspaceIdChange(editingScopeWorkspaceId);
  }, [editingScopeWorkspaceId, onLifelineWorkspaceIdChange]);

  if (!layout.ready) {
    return (
      <div
        className="rules-shell rules-shell-loading"
        data-theme={isDarkMode ? 'dark' : 'light'}
        style={{ background: token.colorBgLayout }}
      />
    );
  }

  return (
    <SurfaceWorkspaceAdoptProvider adopt={adoptActiveWorkspaceIntoSurface}>
      <EditingScopeWorkspaceProvider workspaceId={editingScopeWorkspaceId}>
        <PauseMarkersProvider surfaceId="workbench" activeWorkspaceIdOverride={editingScopeWorkspaceId}>
          <RuleProvider surfaceId="workbench" activeWorkspaceIdOverride={editingScopeWorkspaceId}>
            <EnvironmentProvider surfaceId="workbench" activeWorkspaceIdOverride={editingScopeWorkspaceId}>
              <WorkspaceVariablesProvider surfaceId="workbench" activeWorkspaceIdOverride={editingScopeWorkspaceId}>
                <VaultProvider surfaceId="workbench" activeWorkspaceIdOverride={editingScopeWorkspaceId}>
                  <LiveVariablesProvider surfaceId="workbench" activeWorkspaceIdOverride={editingScopeWorkspaceId}>
                    <LiveWorkflowsProvider surfaceId="workbench" activeWorkspaceIdOverride={editingScopeWorkspaceId}>
                      <RequestsProvider surfaceId="workbench" activeWorkspaceIdOverride={editingScopeWorkspaceId}>
                        <FilesProvider activeWorkspaceIdOverride={editingScopeWorkspaceId}>
                          <OAuthBundlesProvider
                            surfaceId="workbench"
                            activeWorkspaceIdOverride={editingScopeWorkspaceId}
                          >
                            <InspectorNavProvider>
                              {/* A host whose page runs a session-step workflow resolves it from these scopes. */}
                              {hasCapability('workflowPageRun') && <WorkflowRunScopePublisher />}
                              <WorkbenchShell layout={layout} perTab={perTab} />
                            </InspectorNavProvider>
                          </OAuthBundlesProvider>
                        </FilesProvider>
                      </RequestsProvider>
                    </LiveWorkflowsProvider>
                  </LiveVariablesProvider>
                </VaultProvider>
              </WorkspaceVariablesProvider>
            </EnvironmentProvider>
          </RuleProvider>
        </PauseMarkersProvider>
      </EditingScopeWorkspaceProvider>
    </SurfaceWorkspaceAdoptProvider>
  );
};

// ── Workspace component (needs RuleContext + loaded layout) ─────────

interface WorkbenchShellProps {
  layout: ResponsiveLayout;
  perTab: EditingScopeViewStateApi<WorkbenchViewState>;
}

/**
 * Thin wrapper that owns the shell-event bus and publishes it via context
 * so `WorkbenchContent` (which calls useFocusRegion and
 * useWorkspaceShortcuts) can subscribe without the hooks reaching into the
 * DOM themselves. The attach side effect lives inside the content component
 * because that's where `shellRef` is populated on first paint.
 */
const WorkbenchShell: React.FC<WorkbenchShellProps> = ({ layout, perTab }) => {
  const busHandleRef = useRef<ReturnType<typeof createShellEventBus> | null>(null);
  if (!busHandleRef.current) busHandleRef.current = createShellEventBus();
  return (
    <ShellEventBusContext.Provider value={busHandleRef.current.bus}>
      <WorkbenchContent layout={layout} perTab={perTab} attachBus={busHandleRef.current.attach} />
    </ShellEventBusContext.Provider>
  );
};

interface WorkbenchContentProps {
  layout: ResponsiveLayout;
  perTab: EditingScopeViewStateApi<WorkbenchViewState>;
  attachBus: (root: HTMLElement | null) => () => void;
}

const WorkbenchContent: React.FC<WorkbenchContentProps> = ({ layout, perTab, attachBus }) => {
  const { isDarkMode } = useUiTheme();
  const { token } = theme.useToken();
  const t = useT();
  const {
    rules,
    isStatusLoaded,
    isConnected,
    deleteLocalRule,
    updateLocalRule,
    localCollections,
    localCollectionTrees,
    createLocalCollection,
    createLocalFolder,
    pausedUids,
    renameLocalCollection,
    renameLocalFolder,
    renameTemplateCollection,
    renameTemplateFolder,
    templates,
    templateCollections,
    templateCollectionTrees,
  } = useRules();
  const workspacesApi = useWorkspaces();
  // The zero-workspace (admin) posture: the shell is mounted with
  // NOTHING granted — only the role/system surfaces render, and every
  // workspace-bound affordance (creates, env selector, the org notice)
  // hides rather than erroring into a missing workspace. Only the web
  // admin mount reaches this; hosts with a workspace never flip it
  // (`isReady` keeps the pre-hydration beat on the normal path).
  const zeroWorkspaces = workspacesApi.isReady && workspacesApi.workspaces.length === 0;
  const envApi = useEnvironments();
  const requestsApi = useRequests();
  const liveVarsApi = useLiveVariables();
  const liveWorkflowsApi = useLiveWorkflows();
  const { modal, message } = AntApp.useApp();

  // Editing-scope workspace id — owned by `WorkbenchTabAware` above;
  // mirrored into context by `EditingScopeWorkspaceProvider` so every consumer
  // (here, child editors, mutator-options builders) reads from the
  // same seam. Equals the global default in global mode; the tab's
  // slice binding in per-tab mode (MWPT § 6.2).
  const editingScopeWorkspaceId = useWorkbenchEditingScopeWorkspaceId();
  // What the person may make in the shown workspace — the shell's one
  // read, handed to every road that leads to a create.
  const heldActs = useHeldActs(editingScopeWorkspaceId);
  const createOffers = useMemo(() => createOffersOf(heldActs), [heldActs]);
  // A request started from a "+" that names no place: which kinds that
  // "+" holds, and what the shell's own create answers before it writes.
  const hasRequestCollection = requestsApi.collections.length > 0;
  const offersRequestKind = useCallback(
    (kind: RequestKind) => offersRequestWithNoPlace(createOffers, kind, hasRequestCollection),
    [createOffers, hasRequestCollection],
  );
  // All examples in the editing-scope workspace — feeds the live tab
  // display-label lookup for response-example viewer tabs.
  const responseExamples = useAllResponseExamples(editingScopeWorkspaceId);
  // All gRPC examples in the editing-scope workspace — the sibling feed
  // for grpc-response-example viewer tabs.
  const grpcResponseExamples = useAllGrpcResponseExamples(editingScopeWorkspaceId);
  // All WebSocket examples in the editing-scope workspace — the sibling
  // feed for ws-response-example viewer tabs.
  const wsResponseExamples = useAllWsResponseExamples(editingScopeWorkspaceId);
  const mqttResponseExamples = useAllMqttResponseExamples(editingScopeWorkspaceId);
  // All specs in the editing-scope workspace — feeds the spec-edit tab
  // display-label lookup and the deleted-spec tab cleanup.
  const specs = useSpecs(editingScopeWorkspaceId);
  // All mocks in the editing-scope workspace — the same two feeds for
  // the mock-edit tab.
  const mocks = useMocks(editingScopeWorkspaceId);
  // ── Editor groups (recursive split tree) ──────────────────────
  const groups = useEditorGroups({ perTab });
  // ── Sidebar tree-expansion state (lifted into the per-tab snapshot) ─
  const sidebarState = useWorkbenchSidebarState(perTab);
  const {
    activeTabId,
    allTabs,
    addTab,
    closeTab: rawCloseTab,
    switchTab,
    updateTab,
    replaceTab,
    dirtyMap,
    saveRefMap,
  } = groups;

  const getLeafTabs = useCallback(
    (anchorTabId: string) => {
      const leafId = groups.findTabLeafId(anchorTabId);
      if (!leafId) return [];
      return findLeaf(groups.root, leafId)?.tabs ?? [];
    },
    [groups],
  );
  const getFocusedLeafTabs = useCallback(() => groups.focusedLeaf.tabs, [groups.focusedLeaf]);
  const openBeside = useOpenBeside(groups.moveShownTabBeside);

  // Decoration sets — greyed method tags (unresolvable refs), dirty dots,
  // and pending-script badges — the sidebar, editor group, and drag
  // preview mirror. Derived once here so no surface re-walks the entity
  // lists per pill render.
  const {
    unresolvableRuleUids,
    unresolvableRequestUids,
    dirtyRuleUids,
    dirtyRequestUids,
    scriptsReviewPendingUids,
    dirtyWorkflowUids,
    unresolvableWorkflowUids,
  } = useEntityStatusSets({
    rules,
    localCollections,
    requests: requestsApi.requests,
    requestCollections: requestsApi.collections,
    workflows: liveWorkflowsApi.workflows,
    allTabs,
    editingScopeWorkspaceId,
  });

  // ── Tab lifecycle (dirty confirmation, leaf-scoped batch ops) ──
  const {
    handleCloseTab,
    handleCloseOther,
    handleCloseAll,
    handleCloseUnmodified,
    handleCloseToLeft,
    handleCloseToRight,
  } = useTabLifecycle({
    allTabs,
    rules,
    workspaceId: editingScopeWorkspaceId,
    mayDiscardDraftRule: pressOffered(heldActs, 'rule.delete'),
    getLeafTabs,
    getFocusedLeafTabs,
    closeTab: rawCloseTab,
    switchTab,
    saveRefMap,
  });

  // ── Tool-window layout state machine ───────────────────────────
  const tl = useToolLayout(perTab);

  // Product telemetry: an active working-plane tool window is the
  // feature in use (S17) — the dock analog of the panel's observer.
  // Teased windows (browser hosts rendering the desktop teaser) are
  // not usage and stay silent; the teaser CTA carries its own signal.
  useEffect(() => {
    for (const dock of Object.values(tl.state.docks)) {
      if (!dock.active) continue;
      const def = TOOL_WINDOW_MAP[dock.active];
      if (def && !isToolWindowTeased(def)) noteToolWindowFeatureUsed(dock.active);
    }
  }, [tl.state.docks]);

  // "Reveal in Storage" from a storage-document editor tab: activate
  // the Traffic Monitor; the mounted panel consumes the parked intent.
  useEffect(() => subscribeTrafficStorageReveal(() => tl.activateWindow('traffic-monitor')), [tl]);

  // Commit-window gestures that land in the Git window (Compare with
  // Branch or Tag, Branches…) — tab state is already applied on the
  // git-panel registry; the shell only activates the window.
  useEffect(() => subscribeGitPanelReveal(() => tl.activateWindow('git')), [tl]);

  // A workflow header's "Stop in Workflow Status": front the window —
  // a hidden one is restored first; the mounted panel takes the parked row.
  useEffect(
    () =>
      subscribeWorkflowStatusReveal(() => {
        if (tl.state.hidden.includes('workflow-status')) tl.restoreWindow('workflow-status');
        tl.activateWindow('workflow-status');
      }),
    [tl],
  );

  // Each workflow's last run, kept from its step events for as long as
  // this page lives — started here so a run is seen whether or not its
  // workflow's tab is open.
  useEffect(() => installWorkflowRunStore(), []);

  // What runs in the shown workspace, read where a place can be asked
  // and again whenever the engine says its list changed — so a mock's
  // row and tab show it running whether or not its tab is open.
  useEffect(() => installRunningMocksStore(), []);
  useWatchRunningMocks(editingScopeWorkspaceId);

  // The calls of the mocks whose tabs are open, read again when the
  // engine tells of a call or of a change to what runs.
  useEffect(() => installMockCallsStore(), []);

  // The lists of a running mock whose State tab is shown, read again
  // when the engine tells of a call to it or of a change to what runs.
  useEffect(() => installMockStateStore(), []);

  // A Spec tab with no spec of its format to pick sends the user to
  // where one gets created: the API Requests window's SPECS section.
  useEffect(
    () =>
      subscribeSpecsSectionReveal(() => {
        if (tl.state.hidden.includes('api-requests')) tl.restoreWindow('api-requests');
        tl.activateWindow('api-requests');
        sidebarState.setSectionsForView('api-requests', (prev) => ({ ...prev, specs: true }));
      }),
    [tl, sidebarState],
  );

  // Host-reported app updates land in the Notifications timeline
  // (no-op on hosts without the getAppUpdate capability), and the
  // updater's busy phases drive the footer's background-task indicator.
  useAppUpdateNotification();
  useAppUpdateTask();
  useSeedNotifications();
  // Locked secrets storage (denied keychain / missing keyring) surfaces
  // as a standing suggestion with the relaunch remedy; the footer's
  // status pill carries the same fact as a red `secrets` row.
  useSecretsStorageNotice();
  // A Windows package says what became of the data a move from the
  // classic install handed over: taken in at this start, or left behind.
  usePackageDataNotices();
  // A consumed workspace's backend moved its checked-out branch between
  // two connects — one toast names the workspace and the branch.
  useGitHeadNotice();
  // Browser hosts without the companion desktop app get a standing
  // download suggestion; self-gates off on the desktop shell.
  useDesktopAppSuggestion();

  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsMaximized, setSettingsMaximized] = useState(false);
  const [settingsTarget, setSettingsTarget] = useState<{ settingKey?: string; categoryId?: string }>({});
  const closeSettings = useCallback(() => setSettingsOpen(false), []);

  // Auto-collapse sidebar on narrow viewports (first-open only).
  const sidebarAutoCollapsedRef = useRef(false);
  useEffect(() => {
    if (sidebarAutoCollapsedRef.current) return;
    sidebarAutoCollapsedRef.current = true;
    if (layout.shouldCollapseSidebar) {
      tl.closeDock('left-top');
      tl.closeDock('left-bottom');
    }
  }, [layout.shouldCollapseSidebar, tl]);

  // Shell root ref — attached to the bus here so the focus-region
  // tracker, shortcut loop, and future consumers see exactly one set of
  // listeners on the shell root and window.
  const shellRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => attachBus(shellRef.current), [attachBus]);

  // Imperative handle for the import/export modal farm — the sidebar,
  // top-bar menu, and command-palette intents fire openers on it. The
  // modal state and the shell-wide file drop target live inside the
  // component (mounted at the bottom of the shell); the shell owns only
  // the ref.
  const importExportRef = useRef<ImportExportModalsHandle>(null);

  // Text-import routing for deep components (ImportTextContext) — e.g.
  // the URL bar hands a pasted curl command to the curl import modal.
  const importText = useCallback((text: string) => importExportRef.current?.openImportText(text), []);

  const focus = useFocusRegion({
    shellRef,
    setFocusedRegion: tl.setFocusedRegion,
    setFocusedDock: tl.setFocusedDock,
  });

  // Right-pane-open callback for useInspectorNav.
  const { onOpenDocs, openDocs, currentSectionRef: docsCurrentSectionRef } = useInspectorNav();
  onOpenDocs.current = useCallback(() => {
    if (tl.state.hidden.includes('docs')) tl.restoreWindow('docs');
    tl.activateWindow('docs');
  }, [tl]);

  // ── Keyboard / command handlers ───────────────────────────────
  // Region cycling + panel toggles, save / tab-nav / close, show-
  // shortcuts, and the +create menu opener — all consumed by the two
  // shortcut/command registries below.
  const {
    cycleRegion,
    togglePanel,
    handleSave,
    handlePrevTab,
    handleNextTab,
    handleGoToTab,
    handleCloseActiveTab,
    handleShowShortcuts,
    openCreateMenu,
  } = useWorkbenchShortcutActions({
    tl,
    focus,
    switchTab,
    activeTabId,
    saveRefMap,
    tabs: groups.tabs,
    openDocs,
    docsCurrentSectionRef,
    handleCloseTab,
    setCreateMenuOpen,
  });

  // ── Tab openers ────────────────────────────────────────────────
  const openers = useTabOpeners({
    rules,
    templates,
    localCollections,
    requestCollections: requestsApi.collections,
    workspaceId: editingScopeWorkspaceId,
    surfaceId: 'workbench',
    createOffers,
    allTabs,
    addTab,
    switchTab,
    updateTab,
  });
  const {
    pendingRenameTabId,
    setPendingRenameTabId,
    openCreateTab,
    openEditTab,
    openCollectionOverview,
    openFolderOverview,
    openRequestCollectionOverview,
    openRequestFolderOverview,
    openTemplateEditTab,
    openTemplateCollectionOverview,
    openTemplateFolderOverview,
    openSettingsTab,
    openWhatsNew,
    openWorkspaceManager,
    openServerAdmin,
    openEnvironmentEdit,
    openSpecEdit,
    openRulesFile,
    openMockEdit,
    openWorkspaceVariables,
    openVault,
    openScriptPackages,
    openLiveVariables,
    openCollectionVariables,
    openRequestCollectionVariables,
    openRequestCollectionAuth,
    openRequestFolderAuth,
    openRequestCollectionSettings,
    openRequestFolderSettings,
    openRequestCollectionScripts,
    openRequestFolderScripts,
    openTemplateCollectionVariables,
    openRequestEditTab: openRequestEditTabRaw,
    openCreateRequestTab,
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
    openDuplicateRuleScratch,
    openDuplicateRequestScratch,
    openLiveVariableEdit,
    openLiveWorkflowEdit,
    openCreateLiveVariable,
    openCreateLiveWorkflow,
    openProxyRequestInspect,
    openLiveNetworkRequestInspect,
    openLiveStorageDocInspect,
    openSessionReplayRequestInspect,
  } = openers;

  // First workbench open after a feature release auto-opens the
  // bundled What's New tab (the updates plan; no-op off desktop).
  useWhatsNewAutoOpen(openWhatsNew);

  // Store-updated hosts (no in-app updater): the post-update timeline
  // entry, with "See what's new" landing on the What's New tab.
  useUpdatedNotification(openWhatsNew);

  // The post-claim landing the host parked before this mount: once the
  // admin probe has let the Server Admin window into the layout, open
  // the parked section's tab and bring the nav window forward. Consumed
  // once — a later sign-in parks nothing and lands on the workspace.
  const serverAdminDock = tl.dockOf('server-admin');
  useEffect(() => {
    if (serverAdminDock === null) return;
    const section = takeServerAdminLanding();
    if (section === null) return;
    openServerAdmin(section);
    if (tl.state.hidden.includes('server-admin')) tl.restoreWindow('server-admin');
    tl.activateWindow('server-admin');
  }, [serverAdminDock, openServerAdmin, tl]);

  // Opening a request in the inspector clears any post-import "scripts
  // review pending" reminder for that request — the user has now seen
  // the script content firsthand. Fire-and-forget; the SW arm is a
  // no-op when the uid isn't in the pending set.
  const openRequestEditTab = useCallback(
    (uid: string, name: string, method?: string, autoRename?: boolean) => {
      if (scriptsReviewPendingUids.has(uid)) {
        void hostBridge.call('clearRequestScriptsReviewPending', { uid });
      }
      openRequestEditTabRaw(uid, name, method, autoRename);
    },
    [openRequestEditTabRaw, scriptsReviewPendingUids],
  );

  // Same clearing gesture for the ancestor slots: viewing a collection's
  // or folder's Scripts section counts as reviewing its imported scripts.
  const markRequestScriptsReviewed = useCallback(
    (uid: string) => {
      if (scriptsReviewPendingUids.has(uid)) {
        void hostBridge.call('clearRequestScriptsReviewPending', { uid });
      }
    },
    [scriptsReviewPendingUids],
  );

  const setContainerSection = useCallback(
    (tabId: string, section: RequestContainerSection) => updateTab(tabId, { containerSection: section }),
    [updateTab],
  );

  const setMockRoute = useCallback(
    (tabId: string, routeUid: string) => updateTab(tabId, { mockRouteUid: routeUid }),
    [updateTab],
  );

  // Create-then-edit flow for the env selector. New envs are created
  // via the bridge RPC (which fires `environmentsChanged` → envApi
  // updates), then we open the editor in rename mode so the user can
  // name it. Quiet where an environment may not be made, whichever
  // control or other surface's ask led here.
  const mayCreateEnvironment = createOffers.environment;
  const handleCreateEnvironment = useCallback(async () => {
    if (!mayCreateEnvironment) return;
    const baseName = t('shared.defaults.newEnvironment');
    const existingNames = new Set(envApi.environments.map((e) => e.name));
    let name = baseName;
    let counter = 2;
    while (existingNames.has(name)) name = `${baseName} (${counter++})`;
    const env = await envApi.createEnvironment(name);
    if (!env) {
      message.error(t('workbench.shell.toast.createEnvironmentFailed'));
      return;
    }
    openEnvironmentEdit(env.uid, env.name, true);
  }, [mayCreateEnvironment, envApi, openEnvironmentEdit, message, t]);

  // Route the empty-state "Create variable" dropdown to each scope's
  // existing create/manage surface. Collection scope is disabled in the
  // menu (it can only be authored inside a collection), so it never
  // reaches here.
  const handleCreateVariable = useCallback(
    (scope: VariableCreateScope) => {
      switch (scope) {
        case 'environment':
          void handleCreateEnvironment();
          break;
        case 'workspace':
          openWorkspaceVariables();
          break;
        case 'live':
          openCreateLiveVariable();
          break;
        case 'vault':
          openVault();
          break;
      }
    },
    [handleCreateEnvironment, openWorkspaceVariables, openCreateLiveVariable, openVault],
  );

  // ── Workspace switch with dirty-draft guard ────────────────────
  //
  // If any editor tab has unsaved changes, confirm with the user
  // before switching. The dirty tracking already lives in
  // `dirtyMap` (populated by RuleEditor via onDirtyChange), so we
  // reuse it rather than threading a second source of truth.
  const handleSwitchWorkspace = useCallback(
    (targetId: string, opts?: { makeActive?: boolean }) => {
      // Source of truth is the LIVE tab list — `dirtyMap` accumulates
      // historical entries (it's never pruned on tab close), so reading
      // it gives false positives for closed tabs and triggers the
      // discard-drafts modal when zero tabs are actually open. Use the
      // current `allTabs` array's `dirty` flag instead.
      const hasDirty = allTabs.some((t) => t.dirty);
      // Named from the live list: a caller that waited for a workspace
      // the host just minted holds a switch from a render before it.
      const targetWs = getActiveExtensionWorkspaceSyncMirror()
        .liveWorkspaces()
        .find((w) => w.id === targetId);
      const targetName = targetWs?.name;
      // The workspace prefix glyph inline before its name, so the toast
      // reads with the same icon the switcher shows.
      const switchedContent = (suffix: string): React.ReactNode => (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          {t('workbench.shell.appGlue.switchedTo', { unit: instanceLabel() })}
          {renderWorkspacePrefix({ icon: targetWs?.icon, color: targetWs?.color }, token, { size: 16 })}
          {`${targetName ?? ''}${suffix}`}
        </span>
      );
      const doSwitch = async (): Promise<boolean> => {
        // Switch this tab's binding — the slice update flows through to
        // the URL via `useUrlWorkspaceBindingMirror`. ACTIVE is a
        // separate axis: only written when the caller opts in via
        // `opts.makeActive` (the dropdown's pin gesture or its
        // "switch + make active" combined affordance).
        const sameBinding = targetId === perTab.initial.workspace?.workspaceId;
        if (!sameBinding) {
          const data = await readWorkspaceFallThrough(targetId);
          perTab.onPersist((prev) => ({ ...prev, workspace: { workspaceId: targetId, data } }));
        }
        if (opts?.makeActive && targetId !== workspacesApi.activeWorkspaceId) {
          const ok = await workspacesApi.setActiveWorkspace(targetId);
          if (ok) {
            if (targetName) message.success(switchedContent(t('workbench.shell.appGlue.andMadeActive')));
            return true;
          }
          if (!sameBinding && targetName) message.success(switchedContent(''));
          return false;
        }
        if (!sameBinding && targetName) message.success(switchedContent(''));
        return true;
      };
      if (hasDirty) {
        return new Promise<boolean>((resolve) => {
          modal.confirm({
            title: t('workbench.shell.appGlue.discardTitle'),
            content: t('workbench.shell.appGlue.discardBody'),
            okText: t('workbench.shell.appGlue.discardOk'),
            cancelText: t('workbench.shell.appGlue.cancel'),
            okButtonProps: { danger: true },
            onOk: async () => resolve(await doSwitch()),
            onCancel: () => resolve(false),
          });
        });
      }
      return doSwitch();
    },
    [workspacesApi, modal, message, allTabs, perTab, t],
  );

  // ── Migration pull — background-task tenant ────────────────────
  //
  // The corner entry mirrors the host's pull run; its completion
  // click-through opens the run's per-workspace report IN PLACE — the
  // user's active workspace (and any unsaved drafts) stays untouched.
  const [migrationReportSummary, setMigrationReportSummary] = useState<PostmanImportSummary | null>(null);
  const handleViewMigrationReport = useCallback((summary: PostmanImportSummary) => {
    setMigrationReportSummary(summary);
  }, []);
  useMigrationPullTask({ onViewReport: handleViewMigrationReport });

  const openSettings = useCallback(
    (target?: { settingKey?: string; categoryId?: string }) => {
      const mode = getSetting('general.settingsOpenMode');
      setSettingsTarget(target ?? {});
      if (mode === 'tab') {
        openSettingsTab(target);
        return;
      }
      setSettingsMaximized(mode === 'modal-maximized');
      setSettingsOpen(true);
    },
    [openSettingsTab],
  );

  // Host-shell navigation: the desktop main process broadcasts
  // `openSettings` for its native menu items (application menu
  // "Settings…", tray update actions). Hosts without native chrome
  // never emit it.
  useEffect(() => hostBridge.subscribe('openSettings', (target) => openSettings(target)), [openSettings]);
  // In-page settings intents (the place picker's Open Backup and Sync)
  // — the same opener, no bridge hop.
  useEffect(() => subscribeSettingsReveal((target) => openSettings(target)), [openSettings]);

  // A live reveal of an administration domain (the peer-execute
  // refusal's Open Server Admin): the domain's tab plus the nav window
  // fronted, the post-claim landing's own three steps.
  useEffect(
    () =>
      subscribeServerAdminReveal((section) => {
        openServerAdmin(section);
        if (tl.state.hidden.includes('server-admin')) tl.restoreWindow('server-admin');
        tl.activateWindow('server-admin');
      }),
    [openServerAdmin, tl],
  );

  // Host-shell navigation: the desktop Window menu's "Next Tab" /
  // "Previous Tab" items drive the same focused-leaf cycling as the
  // in-app chords.
  useEffect(
    () =>
      hostBridge.subscribe('tabNavigate', ({ direction }) => {
        if (direction === 'next') handleNextTab();
        else handlePrevTab();
      }),
    [handleNextTab, handlePrevTab],
  );

  // The Activity Monitor's opener — the palette's command, the System
  // popover's link and the desktop Diagnostics menu share it: a hidden
  // window is restored, and one already open is fronted where it is.
  const openActivityMonitor = useCallback(() => {
    if (tl.state.hidden.includes('activity-monitor')) tl.restoreWindow('activity-monitor');
    tl.activateWindow('activity-monitor');
  }, [tl]);

  // Host-shell menu commands (desktop native menu) — each routes to
  // the same handler its in-app chord uses, so menu and keyboard stay
  // behaviorally identical.
  useEffect(
    () =>
      hostBridge.subscribe('menuCommand', ({ command }) => {
        // Create/import have no workspace to land in on the
        // zero-workspace admin posture — the gestures go quiet, like
        // their hidden in-app affordances.
        if (command === 'newItem' && !zeroWorkspaces) openCreateMenu();
        else if (command === 'newTab' && !zeroWorkspaces) openCreateRequestTab();
        else if (command === 'import' && !zeroWorkspaces) importExportRef.current?.openImportSource();
        else if (command === 'closeTab') handleCloseActiveTab();
        else if (command === 'saveDiagnostics') void saveDiagnosticsBundle();
        else if (command === 'reportIssue') openReportIssueDialog('bug');
        else if (command === 'requestFeature') openReportIssueDialog('feature');
        else if (command === 'openActivityMonitor') openActivityMonitor();
      }),
    [openCreateMenu, openCreateRequestTab, handleCloseActiveTab, openActivityMonitor, zeroWorkspaces],
  );

  // Host-shell navigation: a connected browser surface asked this app
  // to reveal a companion target (`companionReveal` peer RPC → the
  // main process fronts the window, then broadcasts). The target maps
  // onto this surface's own registries — dock tool windows for the
  // pty / git / observability features, the Settings category for MCP.
  useEffect(
    () =>
      hostBridge.subscribe('revealToolWindow', ({ target }) => {
        if (target === 'mcp') {
          openSettings({ categoryId: 'mcpAccess' });
          return;
        }
        // The peer-execute refusal hand-off: land on the exact opt-in
        // row the refusing wire message names. Only a loopback peer can
        // reveal, so the local tier's row is always the right target.
        if (target === 'peerExecuteSetting') {
          openSettings({ settingKey: 'backend.allowLocalPeerExecute' });
          return;
        }
        // The secret-manager teaser's hand-off: the connections live on
        // the desktop app — land on its Settings page.
        if (target === 'secretManagers') {
          openSettings({ settingKey: 'secretManagers.connections' });
          return;
        }
        // The server-admin teaser's hand-off: the console is a workbench
        // tab here — dismiss the settings overlay on the way so the
        // navigation lands on a visible surface.
        if (target === 'serverAdmin') {
          closeSettings();
          openServerAdmin();
          return;
        }
        const windowId = REVEAL_WINDOW_BY_TARGET[target];
        if (!windowId) return;
        if (tl.state.hidden.includes(windowId)) tl.restoreWindow(windowId);
        tl.activateWindow(windowId);
        // Land DOM focus inside the revealed panel: without it, the
        // window-fronting focus restoration re-commits whatever was
        // focused before and the dock highlight clears — only
        // self-focusing panels (the terminal's xterm) survived it.
        const slot = tl.dockOf(windowId) ?? TOOL_WINDOW_MAP[windowId].defaultSlot;
        focus.focusDock(slot);
      }),
    [tl, openSettings, closeSettings, openServerAdmin, focus],
  );

  // The console opens as a workbench tab — dismiss the settings overlay
  // on the way out so the navigation lands on a visible surface instead
  // of underneath the modal.
  const openServerAdminFromAnywhere = useCallback(() => {
    closeSettings();
    openServerAdmin();
  }, [closeSettings, openServerAdmin]);

  // Same dismissal on the way to the vault editor tab.
  const openVaultFromAnywhere = useCallback(() => {
    closeSettings();
    openVault();
  }, [closeSettings, openVault]);

  // The same on the way to a workflow's tab, from the popover on a live reference.
  const workflowOpeners = useMemo<WorkflowOpeners>(
    () => ({
      open: (uid, name) => {
        closeSettings();
        openLiveWorkflowEdit(uid, name);
      },
      create: () => {
        closeSettings();
        openCreateLiveWorkflow();
      },
    }),
    [closeSettings, openLiveWorkflowEdit, openCreateLiveWorkflow],
  );

  // ── Save-to-collection flow ────────────────────────────────────
  // Both rule-create and request-create scratch tabs hand their form
  // values to a save-flow hook that fast-paths to a preferred
  // destination or opens SaveToCollectionModal. Rule context-create
  // bypasses this entirely (immediate persist via `applyRuleCreate`).
  // A created request's place lands in this device's slot for the
  // editing scope's workspace, never on the synced entity.
  const requestPlaces = useRequestExecutionPlaces(editingScopeWorkspaceId);
  const requestSaveFlow = useSaveRequestFlow({
    allTabs,
    createRequest: requestsApi.createRequest,
    replaceTab,
    saveExecutionPlace: requestPlaces.setPlace,
  });
  const ruleSaveFlow = useSaveRuleFlow({
    allTabs,
    workspaceId: editingScopeWorkspaceId,
    surfaceId: 'workbench',
    localCollections,
    replaceTab,
  });

  // ── Editor mounting glue (dirty / save / duplicate registration) ─
  // Every editor `renderTabBody` mounts registers its imperative
  // handles here; the tab-bar's Duplicate reads the snapshot refs.
  const {
    handleDirtyChange,
    handleSaved,
    registerSaveRef,
    unregisterSaveRef,
    registerSaveAsTemplateRef,
    registerRuleDuplicateRef,
    registerRequestDuplicateRef,
    handleDuplicateTab,
  } = useEditorRegistrations({
    dirtyMap,
    saveRefMap,
    updateTab,
    allTabs,
    rules,
    openDuplicateRuleScratch,
    openDuplicateRequestScratch,
  });

  // Clear stale rename state on tab switch.
  useEffect(() => {
    if (pendingRenameTabId && pendingRenameTabId !== activeTabId) {
      setPendingRenameTabId(null);
    }
  }, [activeTabId, pendingRenameTabId, setPendingRenameTabId]);

  // ── Workspace Intent routing (cold-hash + warm-message) ────────
  useWorkspaceIntentRouter({
    // Data-dependent intents also wait for the workspace mirror — a
    // create dispatched while the host is still booting would hit a
    // null workspaceId and surface an error toast instead of quietly
    // running once hydration lands. They wait for what the person may
    // make too: an opener is quiet while that is not known, and an ask
    // that reached it then would be lost.
    isStatusLoaded: isStatusLoaded && editingScopeWorkspaceId !== null && heldActs.known,
    // An external surface routed the user here to look at something —
    // drop the settings modal so it doesn't cover the destination.
    // `open-settings` is the one intent whose destination IS the modal.
    onIntentDispatch: (intent) => {
      if (intent.kind !== 'open-settings') setSettingsOpen(false);
    },
    openCreateTab,
    openEditTab,
    openDocs,
    openNotifications: () => {
      if (tl.state.hidden.includes('notifications')) tl.restoreWindow('notifications');
      tl.activateWindow('notifications');
    },
    openSettings,
    openWorkspaceManager,
    openEnvironmentEdit,
    openCreateEnvironment: handleCreateEnvironment,
    openWorkspaceVariables,
    openVault,
    openLiveVariables,
    openCollectionVariables,
    openRequestCollectionVariables,
    openTemplateCollectionVariables,
    openRequestEditTab,
    openLiveVariableEdit,
    openLiveWorkflowEdit,
    openCreateLiveVariable,
    // Devpanel "Create API request" handoff: a stashed seed opens the
    // same pre-filled scratch tab as Duplicate Tab; no seed (expired
    // nonce) degrades to a blank draft request.
    openCreateApiRequest: (seed) => {
      if (seed) openDuplicateRequestScratch(seed);
      else openCreateRequestTab();
    },
    openExportModal: () => importExportRef.current?.openExportModal({ kind: 'workspace' }),
    openImportModal: () => importExportRef.current?.openImportSource(),
    openMigrateModal: () => importExportRef.current?.openMigrateTool(),
    openWhatsNew,
    openReportIssue: () => openReportIssueDialog('bug'),
  });

  // ── Sync tab labels with rule/template changes; close on delete ─
  useTabSyncEffects({
    rules,
    templates,
    localCollectionTrees,
    environments: envApi.environments,
    requests: requestsApi.requests,
    requestCollectionTrees: requestsApi.collectionTrees,
    templateCollectionTrees,
    liveVariables: liveVarsApi.variables,
    liveWorkflows: liveWorkflowsApi.workflows,
    specs,
    mocks,
    allTabs,
    updateTab,
    closeTab: rawCloseTab,
  });

  const handleDeleteRule = useCallback((uid: string) => void deleteLocalRule(uid), [deleteLocalRule]);

  // Pinned-envs writes are per-family entity mutations — resolve which
  // family owns the uid here (the selector only knows the uid).
  const setCollectionPinnedEnvsByFamily = useCallback(
    (collectionUid: string, pinnedIds: string[], defaultId: string | null) => {
      const family = requestsApi.collections.some((c) => c.uid === collectionUid)
        ? ('request' as const)
        : templateCollections.some((c) => c.uid === collectionUid)
          ? ('template' as const)
          : ('rule' as const);
      return envApi.setCollectionPinnedEnvs(collectionUid, pinnedIds, defaultId, family);
    },
    [envApi.setCollectionPinnedEnvs, requestsApi.collections, templateCollections],
  );

  // ── Active-tab derivations (entity, breadcrumbs, labels, env ctx) ─
  // Everything the shell reads off "which tab is focused right now" —
  // plus the shell's single `document.title` composer, whose only
  // consumer is the title effect inside the hook.
  const {
    activeTab,
    activeTabEntity,
    getTabDisplayLabel,
    activeBreadcrumbSegments,
    activeWorkspace,
    activeTabCollectionId,
    allCollectionsForEnv,
    envSwitcherCollectionContext,
  } = useWorkbenchActiveTab({
    focusedLeaf: groups.focusedLeaf,
    rules,
    templates,
    environments: envApi.environments,
    requests: requestsApi.requests,
    localCollections,
    requestCollections: requestsApi.collections,
    templateCollections,
    localCollectionTrees,
    requestCollectionTrees: requestsApi.collectionTrees,
    templateCollectionTrees,
    liveVariables: liveVarsApi.variables,
    liveWorkflows: liveWorkflowsApi.workflows,
    responseExamples,
    grpcRequests: requestsApi.grpcRequests,
    grpcResponseExamples,
    websocketRequests: requestsApi.websocketRequests,
    wsResponseExamples,
    mqttRequests: requestsApi.mqttRequests,
    mqttResponseExamples,
    graphqlRequests: requestsApi.graphqlRequests,
    specs,
    mocks,
    workspaces: workspacesApi.workspaces,
    editingScopeWorkspaceId,
    updateTab,
  });

  // `collection-overview` / `folder-overview` are ONE tab mode shared by
  // the rule, request and template families — the uid picks the family
  // (as the breadcrumb and the tab body already do), and the rename
  // goes to that family's context.
  const handleBreadcrumbRenameFor = useCallback(
    (tab: WorkbenchTab, newName: string) => {
      if (tab.mode === 'collection-overview' && tab.entityId) {
        const uid = tab.entityId;
        if (requestsApi.collections.some((c) => c.uid === uid)) void requestsApi.renameCollection(uid, newName);
        else if (templateCollections.some((c) => c.uid === uid)) void renameTemplateCollection(uid, newName);
        else void renameLocalCollection(uid, newName);
        updateTab(tab.id, { label: newName });
      } else if (tab.mode === 'folder-overview' && tab.entityId) {
        const owner = findFolderByUid(tab.entityId, {
          ruleTrees: localCollectionTrees,
          requestTrees: requestsApi.collectionTrees,
          templateTrees: templateCollectionTrees,
        });
        if (owner?.family === 'request') void requestsApi.renameFolder(tab.entityId, newName);
        else if (owner?.family === 'template') void renameTemplateFolder(tab.entityId, newName);
        else void renameLocalFolder(tab.entityId, newName);
        updateTab(tab.id, { label: newName });
      } else if (tab.mode === 'edit' && tab.ruleUid) {
        void updateLocalRule(tab.ruleUid, { name: newName });
        updateTab(tab.id, { label: newName });
      } else if (tab.mode === 'env-edit' && tab.environmentUid) {
        void envApi.renameEnvironment(tab.environmentUid, newName);
        updateTab(tab.id, { label: newName });
      } else if (tab.mode === 'spec-edit' && tab.specUid && editingScopeWorkspaceId) {
        void applySpecUpdate(
          tab.specUid,
          { name: newName },
          { workspaceId: editingScopeWorkspaceId, surfaceId: 'workbench' },
        );
        updateTab(tab.id, { label: newName });
      } else if (tab.mode === 'mock-edit' && tab.mockUid && editingScopeWorkspaceId) {
        void applyMockUpdate(
          tab.mockUid,
          { name: newName },
          { workspaceId: editingScopeWorkspaceId, surfaceId: 'workbench' },
        );
        updateTab(tab.id, { label: newName });
      } else if (tab.mode === 'request-edit' && tab.requestUid) {
        void requestsApi.updateRequest(tab.requestUid, { name: newName });
        updateTab(tab.id, { label: newName });
      } else if (tab.mode === 'grpc-edit' && tab.grpcRequestUid) {
        void requestsApi.updateGrpcRequest(tab.grpcRequestUid, { name: newName });
        updateTab(tab.id, { label: newName });
      } else if (tab.mode === 'websocket-edit' && tab.websocketRequestUid) {
        void requestsApi.updateWebSocketRequest(tab.websocketRequestUid, { name: newName });
        updateTab(tab.id, { label: newName });
      } else if (tab.mode === 'mqtt-edit' && tab.mqttRequestUid) {
        void requestsApi.updateMqttRequest(tab.mqttRequestUid, { name: newName });
        updateTab(tab.id, { label: newName });
      } else if (tab.mode === 'graphql-edit' && tab.graphqlRequestUid) {
        void requestsApi.updateGraphqlRequest(tab.graphqlRequestUid, { name: newName });
        updateTab(tab.id, { label: newName });
      } else if (tab.mode === 'request-create' || tab.mode === 'rule-create' || tab.mode === 'live-workflow-create') {
        // Draft name change — no persistence until Save. Update both
        // the tab label and the `draftName` field so the editor's
        // Save handler picks up the renamed value.
        updateTab(tab.id, { label: newName, draftName: newName });
      } else if (tab.mode === 'live-variable-edit' && tab.liveVariableUid) {
        void liveVarsApi.updateVariable(tab.liveVariableUid, { name: newName });
        updateTab(tab.id, { label: newName });
      } else if (tab.mode === 'live-workflow-edit' && tab.liveWorkflowUid) {
        void liveWorkflowsApi.updateWorkflow(tab.liveWorkflowUid, { name: newName });
        updateTab(tab.id, { label: newName });
      }
      setPendingRenameTabId(null);
    },
    [
      renameLocalCollection,
      renameLocalFolder,
      renameTemplateCollection,
      renameTemplateFolder,
      templateCollections,
      localCollectionTrees,
      templateCollectionTrees,
      updateLocalRule,
      envApi,
      requestsApi,
      liveVarsApi,
      liveWorkflowsApi,
      updateTab,
      setPendingRenameTabId,
      editingScopeWorkspaceId,
    ],
  );

  // Sidebar speed-search handles — one per sidebar-backed tool window.
  // The `/` shortcut routes to the search in the currently focused
  // dock so it doesn't yank focus across panels (e.g. typing `/`
  // while interacting with the http-rules sidebar must open the
  // http-rules search, not whichever sidebar happened to mount last).
  const sidebarSearchRefs = useRef<Map<SidebarView, SidebarSearchHandle | null>>(new Map());

  // ── Command palette data ──────────────────────────────────────
  const { groups: cmdGroups, sections: cmdSections } = useCommandPaletteData({
    rules,
    templates,
    localCollectionTrees,
    templateCollectionTrees,
    requestCollectionTrees: requestsApi.collectionTrees,
    pausedUids,
    environments: envApi.environments,
    openEditTab,
    openCreateTab,
    openTemplateEditTab,
    openRequestEditTab,
    openEnvironmentEdit,
    openWorkspaceVariables,
    openVault,
    openScriptPackages,
    openRulesFile,
    openLiveVariables,
    onOpenCreateMenu: openCreateMenu,
    onTogglePanel: togglePanel,
    onToggleActivityFeed: () => tl.toggleWindow('activity'),
    onOpenActivityMonitor: openActivityMonitor,
    onShowShortcuts: handleShowShortcuts,
    onOpenSettings: openSettings,
    zeroWorkspaces,
    createOffers,
  });

  // The developer diagnostics section — dev-only by construction (see
  // `developer-diagnostics.tsx`); one crash command per tool window
  // showing in a dock, so the list follows the docks.
  const visibleToolWindows = useMemo(
    () => Object.values(tl.state.docks).flatMap((dock) => (dock.active ? [dock.active] : [])),
    [tl.state.docks],
  );
  const developerSection = useDeveloperCommandSection({ activeTabId: activeTabId ?? null, visibleToolWindows });
  const paletteSections = useMemo(
    () => (developerSection ? [...cmdSections, developerSection] : cmdSections),
    [cmdSections, developerSection],
  );

  // TabBar publishes its tab-search toggle function here on mount so
  // the workspace shortcut registry can invoke it via `onTabSearch`
  // instead of duplicating a hardcoded `Shift+Cmd+A` window listener.
  const tabSearchToggleRef = useRef<(() => void) | null>(null);
  const registerTabSearchToggle = useCallback((toggle: () => void) => {
    tabSearchToggleRef.current = toggle;
  }, []);

  // ── Global keyboard shortcuts ─────────────────────────────────
  useWorkspaceShortcuts({
    onToggleSidebar: () => togglePanel('sidebar'),
    onToggleBottomPanel: () => togglePanel('bottomPanel'),
    onToggleInspector: () => togglePanel('inspector'),
    onToggleActivityFeed: () => tl.toggleWindow('activity'),
    onCloseTab: handleCloseActiveTab,
    // Create/import chords go quiet on the zero-workspace admin
    // posture — same rule as their hidden affordances.
    onNewTab: () => {
      if (!zeroWorkspaces) openCreateRequestTab();
    },
    onImport: () => {
      if (!zeroWorkspaces) importExportRef.current?.openImportSource();
    },
    onPrevTab: handlePrevTab,
    onNextTab: handleNextTab,
    onGoToTab: handleGoToTab,
    onTabSearch: () => {
      // Region-arbitrated `mod+shift+a` (the `mod+t` pattern): when the
      // Terminal tool window is the focused dock's active panel, the
      // shortcut opens the focused terminal pane's tab search; anywhere
      // else — or with no terminal toggle live — the editor's.
      const focusedDock = getFocusedDock();
      const activePanel = focusedDock ? tl.state.docks[focusedDock]?.active : null;
      if (activePanel === 'terminal' && toggleTerminalTabSearch()) return;
      tabSearchToggleRef.current?.();
    },
    onSave: handleSave,
    onNewRule: () => {
      if (!zeroWorkspaces) openCreateMenu();
    },
    onFocusFilter: () => {
      // Scope to whatever panel the user is currently focused in.
      // Look up the active tool window in the focused dock, open its
      // registered speed-search bar. No mapping, no fallbacks — if
      // the panel doesn't have a search, the shortcut is a no-op
      // and the keystroke flows through to the browser.
      const focusedDock = getFocusedDock();
      if (!focusedDock) return;
      const activeWindow = tl.state.docks[focusedDock]?.active;
      if (!activeWindow) return;
      const ref = sidebarSearchRefs.current.get(activeWindow as SidebarView);
      ref?.focus();
    },
    onTerminalNewTab: () => {
      // Region-arbitrated `mod+t`: a new terminal tab only when the
      // Terminal tool window is the focused dock's active panel;
      // any other bottom panel falls through to the editor new-tab
      // action, matching what the chord does everywhere else.
      const terminalTabs = getWorkbenchTerminalTabs();
      const focusedDock = getFocusedDock();
      const activePanel = focusedDock ? tl.state.docks[focusedDock]?.active : null;
      if (terminalTabs && activePanel === 'terminal') {
        terminalTabs.createTab();
        return;
      }
      if (!zeroWorkspaces) openCreateRequestTab();
    },
    onCommandPalette: () => setCommandPaletteOpen(true),
    onShowShortcuts: handleShowShortcuts,
    onOpenSettings: openSettings,
    onFocusRegion: (region) => cycleRegion(region),
    hasActiveTab: () => activeTabId != null,
  });

  // Allotment onChange — persist ratios via useResponsiveLayout.
  const handleHorizontalResize = useCallback((sizes: number[]) => layout.onPanelResize(sizes), [layout]);
  const handleVerticalResize = useCallback((sizes: number[]) => layout.onVerticalResize(sizes), [layout]);

  // ── Per-tab body renderer ─────────────────────────────────────
  // Each tab mounts inside its own containment boundary (the
  // crash-and-error-reports plan §3.1): an editor that throws shows
  // the fallback in its own area — Reload remounts it, Close tab
  // closes it — while every other tab, the sidebars and the menus
  // keep working. The render prop is keyed per tab by the group
  // renderer, so one boundary instance belongs to one tab.
  const renderTabBody = useCallback(
    ({ tab }: { tab: WorkbenchTab }): React.ReactNode => (
      <ErrorBoundary
        unit={{ kind: 'tab', mode: tab.mode }}
        fallback={({ error, reset }) => (
          <UnitErrorFallback
            kind="tab"
            error={error}
            onReload={reset}
            onClose={() => void handleCloseTab(tab.id)}
            onCrashed={() => {
              unregisterSaveRef(tab.id);
              settleFault({ kind: 'tab', id: tab.id });
            }}
          />
        )}
      >
        <FaultProbe unit={{ kind: 'tab', id: tab.id }} />
        <WorkbenchTabBody
          tab={tab}
          handleSaved={handleSaved}
          handleDirtyChange={handleDirtyChange}
          registerSaveRef={registerSaveRef}
          registerSaveAsTemplateRef={registerSaveAsTemplateRef}
          registerRuleDuplicateRef={registerRuleDuplicateRef}
          registerRequestDuplicateRef={registerRequestDuplicateRef}
          openEditTab={openEditTab}
          openCreateTab={openCreateTab}
          openFolderOverview={openFolderOverview}
          openRequestFolderOverview={openRequestFolderOverview}
          openTemplateFolderOverview={openTemplateFolderOverview}
          openCreateRequestTab={openCreateRequestTab}
          openCreateGrpcRequestTab={openCreateGrpcRequestTab}
          openCreateWebSocketRequestTab={openCreateWebSocketRequestTab}
          openCreateMqttRequestTab={openCreateMqttRequestTab}
          openCreateGraphqlRequestTab={openCreateGraphqlRequestTab}
          setContainerSection={setContainerSection}
          setMockRoute={setMockRoute}
          onRequestScriptsViewed={markRequestScriptsReviewed}
          openRequestEditTab={openRequestEditTab}
          openTemplateEditTab={openTemplateEditTab}
          openLiveWorkflowEdit={openLiveWorkflowEdit}
          openLiveVariableEdit={openLiveVariableEdit}
          openCreateLiveVariable={openCreateLiveVariable}
          openCreateLiveWorkflow={openCreateLiveWorkflow}
          openScriptPackages={openScriptPackages}
          openDuplicateRequestScratch={openDuplicateRequestScratch}
          openResponseExampleTab={openResponseExampleTab}
          openGrpcResponseExampleTab={openGrpcResponseExampleTab}
          openWsResponseExampleTab={openWsResponseExampleTab}
          openMqttResponseExampleTab={openMqttResponseExampleTab}
          openGrpcRequestEditTab={openGrpcRequestEditTab}
          openWebSocketRequestEditTab={openWebSocketRequestEditTab}
          openMqttRequestEditTab={openMqttRequestEditTab}
          openGraphqlRequestEditTab={openGraphqlRequestEditTab}
          openRequestCollectionAuth={openRequestCollectionAuth}
          openRequestFolderAuth={openRequestFolderAuth}
          openRequestCollectionSettings={openRequestCollectionSettings}
          openRequestFolderSettings={openRequestFolderSettings}
          openRequestCollectionScripts={openRequestCollectionScripts}
          openRequestFolderScripts={openRequestFolderScripts}
          openBeside={openBeside}
          createOffers={createOffers}
          handleSwitchWorkspace={handleSwitchWorkspace}
          onRuleSaveDraft={ruleSaveFlow.handleSaveDraft}
          onRequestSaveDraft={requestSaveFlow.handleSaveDraft}
          replaceTab={replaceTab}
          workspacesApi={workspacesApi}
          editingScopeWorkspaceId={editingScopeWorkspaceId}
          requestCollections={requestsApi.collections}
          templateCollections={templateCollections}
          localCollectionTrees={localCollectionTrees}
          requestCollectionTrees={requestsApi.collectionTrees}
          templateCollectionTrees={templateCollectionTrees}
          liveWorkflows={liveWorkflowsApi.workflows}
          unresolvableRuleUids={unresolvableRuleUids}
        />
      </ErrorBoundary>
    ),
    [
      handleCloseTab,
      unregisterSaveRef,
      handleSaved,
      handleDirtyChange,
      registerSaveRef,
      registerSaveAsTemplateRef,
      registerRuleDuplicateRef,
      registerRequestDuplicateRef,
      openEditTab,
      openCreateTab,
      openFolderOverview,
      openRequestFolderOverview,
      openTemplateFolderOverview,
      workspacesApi,
      requestSaveFlow.handleSaveDraft,
      ruleSaveFlow.handleSaveDraft,
      openLiveWorkflowEdit,
      openLiveVariableEdit,
      openCreateLiveVariable,
      openCreateLiveWorkflow,
      openDuplicateRequestScratch,
      openResponseExampleTab,
      openGrpcResponseExampleTab,
      openWsResponseExampleTab,
      openMqttResponseExampleTab,
      openGrpcRequestEditTab,
      openWebSocketRequestEditTab,
      openMqttRequestEditTab,
      openGraphqlRequestEditTab,
      openRequestCollectionAuth,
      openRequestFolderAuth,
      openRequestCollectionSettings,
      openRequestFolderSettings,
      openRequestCollectionScripts,
      openRequestFolderScripts,
      openBeside,
      createOffers,
      liveWorkflowsApi.workflows,
      replaceTab,
      editingScopeWorkspaceId,
      handleSwitchWorkspace,
      localCollectionTrees,
      unresolvableRuleUids,
      openCreateRequestTab,
      openCreateGrpcRequestTab,
      openCreateWebSocketRequestTab,
      openCreateMqttRequestTab,
      openCreateGraphqlRequestTab,
      setContainerSection,
      setMockRoute,
      markRequestScriptsReviewed,
      openRequestEditTab,
      openTemplateEditTab,
      requestsApi.collectionTrees,
      requestsApi.collections,
      templateCollectionTrees,
      templateCollections,
    ],
  );

  // Per-leaf header is empty by default — each editor renders its own
  // `EditorHeader` internally so the title slot, panel-specific actions,
  // Save, and overflow live in a single shared-shape row inside the
  // editor component.
  const renderLeafHeader = useCallback((_: RenderLeafHeaderContext): React.ReactNode => null, []);

  // "Browse all templates…" in the empty state's Use-template cascade —
  // reveals the sidebar's template tree: focus the HTTP Rules panel,
  // open its TEMPLATES section, and expand the system collection with
  // its per-type folders.
  const handleBrowseTemplates = useCallback(() => {
    if (tl.state.hidden.includes('http-rules')) tl.restoreWindow('http-rules');
    tl.activateWindow('http-rules');
    sidebarState.setSectionsForView('http-rules', (prev) => ({ ...prev, templates: true }));
    sidebarState.setExpandedKeys((prev) => {
      const next = new Set(prev);
      next.add('sys-tpl-col');
      for (const [ruleType, templates] of Object.entries(TEMPLATES_BY_TYPE)) {
        if (templates.length > 0) next.add(`sys-tpl-${ruleType}`);
      }
      return next;
    });
  }, [tl, sidebarState]);

  // First-run migration offer (the migration status log S5 addendum): the
  // desktop opens the ladder modal, the extension the desktop hand-off
  // (the funnel) — both only while the workspace is still empty; once
  // anything exists, the permanent hub entry inside the import modal
  // takes over. The web host has no migration entry.
  const showMigrationOffer =
    getCurrentHost() !== 'web' && rules.length === 0 && requestsApi.requests.length === 0;

  // Context-less request creates (tab-strip `+`, editor empty state).
  // HTTP requests open as an unsaved draft and pick their destination
  // in the save modal; the gRPC / WebSocket families are born
  // persisted, so they need a home up front — the workspace's first
  // request collection, minted on the spot when there isn't one yet.
  // The fresh collection's `path` is handed through directly because
  // the openers' own collection list is still a render behind. A kind
  // the "+" does not hold is quiet here too: nothing is written.
  const handleCreateRequestOfKind = useCallback(
    (kind: RequestKind) => {
      if (!offersRequestKind(kind)) return;
      if (kind === 'http') {
        openCreateRequestTab();
        return;
      }
      const openIn = (context: { collectionId?: string; folderPath?: string }) => {
        if (kind === 'grpc') openCreateGrpcRequestTab(context);
        else if (kind === 'mqtt') openCreateMqttRequestTab(context);
        else if (kind === 'graphql') openCreateGraphqlRequestTab(context);
        else openCreateWebSocketRequestTab({ ...context, flavor: kind === 'socketio' ? 'socketio' : 'raw' });
      };
      const existing = requestsApi.collections[0];
      if (existing) {
        openIn({ collectionId: existing.uid });
        return;
      }
      void requestsApi.createCollection(t('shared.defaults.newRequestsCollection')).then((created) => {
        if (created) openIn({ folderPath: created.path });
      });
    },
    [
      offersRequestKind,
      openCreateRequestTab,
      openCreateGrpcRequestTab,
      openCreateWebSocketRequestTab,
      openCreateMqttRequestTab,
      openCreateGraphqlRequestTab,
      requestsApi.collections,
      requestsApi.createCollection,
      t,
    ],
  );

  const handleAddSampleCollection = useAddSampleCollection({
    workspaceId: editingScopeWorkspaceId,
    surfaceId: 'workbench',
    offered: createOffers.sampleCollection,
    openRequestEditTab,
  });

  const renderEmpty = useCallback(
    () =>
      zeroWorkspaces ? (
        <ZeroWorkspaceAdminEmptyState onOpenServerAdmin={() => openServerAdmin('users')} />
      ) : (
      <EmptyState
        createOffers={createOffers}
        offersRequestKind={offersRequestKind}
        // Empty-state creates carry their own rule_created origin — the
        // zero-rules onboarding lever is measured from birth (S16).
        onCreateRule={(type) => openCreateTab(type, undefined, undefined, undefined, 'empty-state-nudge')}
        onCreateRuleFromTemplate={(type, templateKey) =>
          openCreateTab(type, undefined, templateKey, undefined, 'empty-state-nudge')
        }
        onBrowseTemplates={handleBrowseTemplates}
        onCreateRequest={handleCreateRequestOfKind}
        onAddSampleCollection={() => void handleAddSampleCollection()}
        onCreateWorkflow={() => openCreateLiveWorkflow()}
        onCreateVariable={handleCreateVariable}
        onImport={() => importExportRef.current?.openImportSource()}
        onMigrate={showMigrationOffer ? () => importExportRef.current?.openMigrateTool() : undefined}
      />
      ),
    [
      zeroWorkspaces,
      createOffers,
      offersRequestKind,
      openServerAdmin,
      openCreateTab,
      handleBrowseTemplates,
      handleCreateRequestOfKind,
      handleAddSampleCollection,
      openCreateLiveWorkflow,
      handleCreateVariable,
      showMigrationOffer,
    ],
  );

  // Bound `View` handler for ActivityFeedPanel — routes per
  // entityType to the matching tab-opener via the pure helper in
  // `activity-view-router.ts`. Lifted out of renderToolWindow so the
  // bound callback keeps a stable identity across non-opener renders.
  const handleViewActivityEntity = useCallback(
    (entityType: string, entityId: string) => {
      viewActivityEntity(entityType, entityId, {
        openEditTab,
        openEnvironmentEdit,
        openSpecEdit,
        openMockEdit,
        openRequestEditTab,
        openTemplateEditTab,
        openLiveVariableEdit,
        openLiveWorkflowEdit,
        openVault,
        openWorkspaceVariables,
        openCollectionOverview,
        openRequestCollectionOverview,
        openTemplateCollectionOverview,
        openFolderOverview,
        openRequestFolderOverview,
        openTemplateFolderOverview,
      });
    },
    [
      openEditTab,
      openEnvironmentEdit,
      openSpecEdit,
      openMockEdit,
      openRequestEditTab,
      openTemplateEditTab,
      openLiveVariableEdit,
      openLiveWorkflowEdit,
      openVault,
      openWorkspaceVariables,
      openCollectionOverview,
      openRequestCollectionOverview,
      openTemplateCollectionOverview,
      openFolderOverview,
      openRequestFolderOverview,
      openTemplateFolderOverview,
    ],
  );

  // ── Tool window renderer ──────────────────────────────────────
  // Thin render prop for `ShellLayout` — the per-slot body dispatch
  // lives in `WorkbenchToolWindow`.
  // Same containment as the tabs: a tool window that throws shows its
  // fallback in its own dock slot (Reload remounts, Hide closes the
  // dock) and the rest of the shell keeps working.
  const renderToolWindow = useCallback(
    (id: ToolWindowId, slot: DockSlot): React.ReactNode => (
      <ErrorBoundary
        unit={{ kind: 'window', id }}
        fallback={({ error, reset }) => (
          <UnitErrorFallback
            kind="window"
            error={error}
            onReload={reset}
            onClose={() => tl.closeDock(slot)}
            onCrashed={() => settleFault({ kind: 'window', id })}
          />
        )}
      >
        <FaultProbe unit={{ kind: 'window', id }} />
        <WorkbenchToolWindow
          id={id}
          slot={slot}
          tl={tl}
          activeTabId={activeTabId}
          allTabs={allTabs}
          switchTab={switchTab}
          openEditTab={openEditTab}
          openCreateTab={openCreateTab}
          openCollectionOverview={openCollectionOverview}
          openFolderOverview={openFolderOverview}
          openRequestCollectionOverview={openRequestCollectionOverview}
          openRequestFolderOverview={openRequestFolderOverview}
          openTemplateEditTab={openTemplateEditTab}
          openTemplateCollectionOverview={openTemplateCollectionOverview}
          openTemplateFolderOverview={openTemplateFolderOverview}
          openEnvironmentEdit={openEnvironmentEdit}
          openSpecEdit={openSpecEdit}
          openRulesFile={openRulesFile}
          openMockEdit={openMockEdit}
          openCreateEnvironment={mayCreateEnvironment ? () => void handleCreateEnvironment() : undefined}
          openWorkspaceVariables={openWorkspaceVariables}
          openVault={openVault}
          openScriptPackages={openScriptPackages}
          openLiveVariables={openLiveVariables}
          openCollectionVariables={openCollectionVariables}
          openRequestCollectionVariables={openRequestCollectionVariables}
          openTemplateCollectionVariables={openTemplateCollectionVariables}
          openLiveWorkflowEdit={openLiveWorkflowEdit}
          openCreateLiveWorkflow={openCreateLiveWorkflow}
          openRequestEditTab={openRequestEditTab}
          openCreateRequestTab={openCreateRequestTab}
          onCreateRequestOfKind={handleCreateRequestOfKind}
          onAddSampleCollection={handleAddSampleCollection}
          openGrpcRequestEditTab={openGrpcRequestEditTab}
          openCreateGrpcRequestTab={openCreateGrpcRequestTab}
          openWebSocketRequestEditTab={openWebSocketRequestEditTab}
          openCreateWebSocketRequestTab={openCreateWebSocketRequestTab}
          openMqttRequestEditTab={openMqttRequestEditTab}
          openGraphqlRequestEditTab={openGraphqlRequestEditTab}
          openCreateMqttRequestTab={openCreateMqttRequestTab}
          openCreateGraphqlRequestTab={openCreateGraphqlRequestTab}
          openResponseExampleTab={openResponseExampleTab}
          openGrpcResponseExampleTab={openGrpcResponseExampleTab}
          openWsResponseExampleTab={openWsResponseExampleTab}
          openMqttResponseExampleTab={openMqttResponseExampleTab}
          openLiveVariableEdit={openLiveVariableEdit}
          openProxyRequestInspect={openProxyRequestInspect}
          openLiveNetworkRequestInspect={openLiveNetworkRequestInspect}
          openLiveStorageDocInspect={openLiveStorageDocInspect}
          openSessionReplayRequestInspect={openSessionReplayRequestInspect}
          openSettingsTab={openSettingsTab}
          openServerAdmin={openServerAdmin}
          handleDeleteRule={handleDeleteRule}
          handleCloseTab={handleCloseTab}
          handleViewActivityEntity={handleViewActivityEntity}
          importExportRef={importExportRef}
          sidebarSearchRefs={sidebarSearchRefs}
          dirtyRuleUids={dirtyRuleUids}
          dirtyRequestUids={dirtyRequestUids}
          scriptsReviewPendingUids={scriptsReviewPendingUids}
          dirtyWorkflowUids={dirtyWorkflowUids}
          unresolvableWorkflowUids={unresolvableWorkflowUids}
          sidebarState={sidebarState}
          activeTab={activeTab}
          liveWorkflows={liveWorkflowsApi.workflows}
        />
      </ErrorBoundary>
    ),
    [
      activeTabId,
      openEditTab,
      openCreateTab,
      handleDeleteRule,
      openCollectionOverview,
      openFolderOverview,
      openRequestCollectionOverview,
      openRequestFolderOverview,
      openTemplateEditTab,
      openTemplateCollectionOverview,
      openTemplateFolderOverview,
      tl,
      activeTab,
      openEnvironmentEdit,
      openSpecEdit,
      openMockEdit,
      handleCreateEnvironment,
      openVault,
      openWorkspaceVariables,
      openLiveVariables,
      openCollectionVariables,
      openRequestCollectionVariables,
      openTemplateCollectionVariables,
      openRequestEditTab,
      openCreateRequestTab,
      handleCreateRequestOfKind,
      openGrpcRequestEditTab,
      openCreateGrpcRequestTab,
      openWebSocketRequestEditTab,
      openCreateWebSocketRequestTab,
      openMqttRequestEditTab,
      openGraphqlRequestEditTab,
      openCreateMqttRequestTab,
      openCreateGraphqlRequestTab,
      openResponseExampleTab,
      openGrpcResponseExampleTab,
      openWsResponseExampleTab,
    openMqttResponseExampleTab,
      openLiveWorkflowEdit,
      openCreateLiveWorkflow,
      liveWorkflowsApi.workflows,
      dirtyRuleUids,
      dirtyRequestUids,
      scriptsReviewPendingUids,
      dirtyWorkflowUids,
      unresolvableWorkflowUids,
      allTabs,
      switchTab,
      handleCloseTab,
      sidebarState,
      openLiveVariableEdit,
      openProxyRequestInspect,
      openLiveNetworkRequestInspect,
      openLiveStorageDocInspect,
      openSessionReplayRequestInspect,
      openSettingsTab,
      handleViewActivityEntity,
    ],
  );

  return (
    <EnvSwitcherProvider collectionContext={envSwitcherCollectionContext}>
      <OpenSettingsProvider openSettings={openSettings}>
      <OpenServerAdminProvider openServerAdmin={openServerAdminFromAnywhere}>
      <OpenVaultProvider openVault={openVaultFromAnywhere}>
      <OpenRulesFileProvider openRulesFile={openRulesFile}>
      <ImportTextProvider importText={importText}>
      <SwitchWorkspaceProvider switchWorkspace={handleSwitchWorkspace}>
      <WorkflowOpenersProvider openers={workflowOpeners}>
      <VariablePopoverProvider>
        {/* The root fault probe: a developer command arms it and the
            root boundary above the providers shows its fallback. */}
        <FaultProbe unit={ROOT_FAULT_UNIT} />
        <ActiveTabEntityWriter value={activeTabEntity} />
        {/* The owners of the traffic partitions this window reads — above
            the dock and the editor so a partition outlives any one reader. */}
        <CapturePartitionHosts />
        {/* BC-MWPT-11 — awareness publishes editing-scope so peers see
            "B is editing X" when B's tab is bound to X. SW continues
            to forward the renderer-stamped payload as opaque bytes;
            no SW code change. */}
        <SurfaceAwarenessPublisher
          workspaceId={editingScopeWorkspaceId}
          migratedEntityTypes={[
            RULE_ENTITY_TYPE,
            TEMPLATE_ENTITY_TYPE,
            REQUEST_ENTITY_TYPE,
            ENVIRONMENT_ENTITY_TYPE,
            WORKSPACE_VARIABLES_ENTITY_TYPE,
            VAULT_ENTITY_TYPE,
            SPEC_RULES_ENTITY_TYPE,
            COLLECTION_ENTITY_TYPE,
            REQUEST_COLLECTION_ENTITY_TYPE,
            TEMPLATE_COLLECTION_ENTITY_TYPE,
            LIVE_VARIABLE_ENTITY_TYPE,
            LIVE_WORKFLOW_ENTITY_TYPE,
          ]}
        />
        <div
          ref={shellRef}
          className="rules-shell"
          data-theme={isDarkMode ? 'dark' : 'light'}
          style={{ background: token.colorBgLayout }}
        >
          <TopBar
            tl={tl}
            perTab={perTab}
            onCommandPalette={() => setCommandPaletteOpen(true)}
            onOpenSettings={openSettings}
            workspaces={workspacesApi.workspaces}
            activeWorkspaceId={editingScopeWorkspaceId}
            onSwitchWorkspace={handleSwitchWorkspace}
            onSetActiveWorkspace={workspacesApi.setActiveWorkspace}
            onOpenWorkspaceManager={openWorkspaceManager}
            onOpenBackendSettings={() => openSettings({ categoryId: 'backendConnections' })}
            onExportWorkspace={() => importExportRef.current?.openExportModal({ kind: 'workspace' })}
            onImportWorkspace={() => importExportRef.current?.openImportSource()}
            environments={envApi.environments}
            activeEnvironmentId={envApi.activeEnvironmentId}
            onCreateEnvironment={mayCreateEnvironment ? () => void handleCreateEnvironment() : undefined}
            onOpenEnvironment={(uid) => {
              const env = envApi.environments.find((e) => e.uid === uid);
              openEnvironmentEdit(uid, env?.name ?? t('workbench.shell.fallback.environment'));
            }}
            onOpenWorkspaceVariables={openWorkspaceVariables}
            onOpenCollectionVariables={() => {
              if (!activeTabCollectionId) return;
              // Dispatch to the right opener per family — the active
              // tab's collectionId may belong to any of the three.
              const ruleCol = localCollections.find((c) => c.uid === activeTabCollectionId);
              if (ruleCol) {
                openCollectionVariables(ruleCol.uid, ruleCol.name);
                return;
              }
              const reqCol = requestsApi.collections.find((c) => c.uid === activeTabCollectionId);
              if (reqCol) {
                openRequestCollectionVariables(reqCol.uid, reqCol.name);
                return;
              }
              const tmplCol = templateCollections.find((c) => c.uid === activeTabCollectionId);
              if (tmplCol) {
                openTemplateCollectionVariables(tmplCol.uid, tmplCol.name);
              }
            }}
            onOpenVault={openVault}
            onOpenLiveVariables={openLiveVariables}
            activeCollectionId={activeTabCollectionId}
            allCollections={allCollectionsForEnv}
            onSetCollectionPinnedEnvs={setCollectionPinnedEnvsByFamily}
            zeroWorkspaces={zeroWorkspaces}
          />

          <SecurityUpdateBanner onOpenUpdates={() => openSettings({ categoryId: 'updates' })} />

          {/* The zero-grant banner is redundant in the zero-workspace
              admin posture — the editor's admin empty state owns that
              message (and names the self-grant path the banner can't). */}
          {!zeroWorkspaces && (
            <OrgWorkspaceAccessNotice
              workspaces={workspacesApi.workspaces}
              activeWorkspaceId={workspacesApi.activeWorkspaceId}
              onSwitchWorkspace={handleSwitchWorkspace}
            />
          )}

          <AppUpdateToast
            onOpenUpdateSettings={() => openSettings({ categoryId: 'updates' })}
            onOpenWhatsNew={openWhatsNew}
          />
          <DownloadFeedbackToast />
          <BackendRowOutcomeToast />
          <UpdateDialog onConfigureUpdates={() => openSettings({ categoryId: 'updates' })} />
          <ReportIssueDialog />

          <ShellLayout
            tl={tl}
            responsive={layout}
            renderToolWindow={renderToolWindow}
            renderEditor={() => (
              <EditorGroupRenderer
                groups={groups}
                rules={rules}
                templates={templates}
                requests={requestsApi.requests}
                pausedUids={pausedUids}
                unresolvableRuleUids={unresolvableRuleUids}
                unresolvableRequestUids={unresolvableRequestUids}
                liveWorkflows={liveWorkflowsApi.workflows}
                unresolvableWorkflowUids={unresolvableWorkflowUids}
                renderTabBody={renderTabBody}
                renderLeafHeader={renderLeafHeader}
                getTabPath={(tab) =>
                  computeBreadcrumbs(
                    tab,
                    getTabDisplayLabel(tab),
                    rules,
                    localCollectionTrees,
                    requestsApi.collectionTrees,
                    requestsApi.requests,
                    templateCollectionTrees,
                    t,
                  )
                }
                getDisplayLabel={getTabDisplayLabel}
                renderEmpty={renderEmpty}
                onCreateRule={openCreateTab}
                onCreateRequest={handleCreateRequestOfKind}
                createOffers={createOffers}
                offersRequestKind={offersRequestKind}
                showCreateAction={!zeroWorkspaces}
                createMenuOpen={createMenuOpen}
                onCreateMenuOpenChange={setCreateMenuOpen}
                registerTabSearchToggle={registerTabSearchToggle}
                onTabDoubleClick={tl.toggleZenMode}
                onDuplicate={handleDuplicateTab}
                onCloseTab={handleCloseTab}
                onCloseOther={handleCloseOther}
                onCloseAll={handleCloseAll}
                onCloseUnmodified={handleCloseUnmodified}
                onCloseToLeft={handleCloseToLeft}
                onCloseToRight={handleCloseToRight}
                recentlyClosed={groups.recentlyClosed}
              />
            )}
            onHorizontalResize={handleHorizontalResize}
            onVerticalResize={handleVerticalResize}
            renderEditorTabDragPreview={(tabId) => {
              const tab = allTabs.find((t) => t.id === tabId);
              if (!tab) return null;
              return (
                <div className="rules-drag-preview">
                  <span className="rules-drag-preview-icon">
                    {tabIcon(
                      tab,
                      rules,
                      templates,
                      pausedUids,
                      requestsApi.requests,
                      unresolvableRequestUids,
                      unresolvableRuleUids,
                      liveWorkflowsApi.workflows,
                      unresolvableWorkflowUids,
                    )}
                  </span>
                  <span className="rules-drag-preview-label">{renderTabLabel(tab, getTabDisplayLabel(tab))}</span>
                </div>
              );
            }}
          />

          <StatusBar
            onOpenActivityMonitor={
              isToolWindowTeased(TOOL_WINDOW_MAP['activity-monitor']) ? undefined : openActivityMonitor
            }
            workspace={
              activeWorkspace
                ? { name: activeWorkspace.name, icon: activeWorkspace.icon, color: activeWorkspace.color }
                : undefined
            }
            segments={activeBreadcrumbSegments}
            provenance={
              activeTab?.mode === 'request-create' && activeTab.seedFromExampleName
                ? `from “${activeTab.seedFromExampleName}”`
                : undefined
            }
            onRename={
              activeTab &&
              (activeTab.mode === 'edit' ||
                activeTab.mode === 'collection-overview' ||
                activeTab.mode === 'folder-overview' ||
                activeTab.mode === 'env-edit' ||
                activeTab.mode === 'spec-edit' ||
                activeTab.mode === 'mock-edit' ||
                activeTab.mode === 'request-edit' ||
                activeTab.mode === 'grpc-edit' ||
                activeTab.mode === 'websocket-edit' ||
                activeTab.mode === 'mqtt-edit' ||
                activeTab.mode === 'graphql-edit' ||
                activeTab.mode === 'request-create' ||
                activeTab.mode === 'rule-create' ||
                activeTab.mode === 'live-variable-edit' ||
                activeTab.mode === 'live-workflow-edit' ||
                activeTab.mode === 'live-workflow-create')
                ? (newName) => handleBreadcrumbRenameFor(activeTab, newName)
                : undefined
            }
            autoRenameKey={activeTab && pendingRenameTabId === activeTab.id ? activeTab.id : null}
          />

          <SaveToCollectionModal
            open={requestSaveFlow.saveModalOpen}
            entityName={requestSaveFlow.saveModalEntityName}
            collectionTrees={requestsApi.collectionTrees}
            collections={requestsApi.collections}
            onSave={(params) => void requestSaveFlow.handleSaveModalConfirm(params)}
            onCreateCollection={requestsApi.createCollection}
            onCreateFolder={requestsApi.createFolder}
            onCancel={requestSaveFlow.closeSaveModal}
            defaultNewCollectionName={t('shared.defaults.newRequestsCollection')}
          />

          <SaveToCollectionModal
            open={ruleSaveFlow.saveModalOpen}
            entityName={ruleSaveFlow.saveModalEntityName}
            rules={rules}
            pausedUids={pausedUids}
            unresolvableRuleUids={unresolvableRuleUids}
            collectionTrees={localCollectionTrees}
            collections={localCollections}
            onSave={(params) => void ruleSaveFlow.handleSaveModalConfirm(params)}
            onCreateCollection={createLocalCollection}
            onCreateFolder={createLocalFolder}
            onCancel={ruleSaveFlow.closeSaveModal}
          />

          <CommandPalette
            open={commandPaletteOpen}
            onClose={() => setCommandPaletteOpen(false)}
            groups={cmdGroups}
            sections={paletteSections}
          />

          <ImportExportModals
            ref={importExportRef}
            onSwitchWorkspace={handleSwitchWorkspace}
            onOpenRequest={openRequestEditTab}
            dropTargetRef={shellRef}
          />

          <MigrationReportModal
            open={migrationReportSummary !== null}
            summary={migrationReportSummary}
            onClose={() => setMigrationReportSummary(null)}
            onOpenWorkspace={(workspaceId) => {
              setMigrationReportSummary(null);
              void handleSwitchWorkspace(workspaceId, { makeActive: true });
            }}
          />

          <ConnectionProvider value={{ isConnected }}>
            <SettingsModal
              open={settingsOpen}
              onClose={closeSettings}
              initialSettingKey={settingsTarget.settingKey}
              initialCategoryId={settingsTarget.categoryId}
              initialMaximized={settingsMaximized}
              onPromoteToTab={() => openSettingsTab(settingsTarget)}
            />
          </ConnectionProvider>
        </div>
      </VariablePopoverProvider>
      </WorkflowOpenersProvider>
      </SwitchWorkspaceProvider>
      </ImportTextProvider>
      </OpenRulesFileProvider>
      </OpenVaultProvider>
      </OpenServerAdminProvider>
      </OpenSettingsProvider>
    </EnvSwitcherProvider>
  );
};

// Push the workbench's computed active-tab entity into the shared
// `ActiveTabEntity` context. Lives as a tiny child component so the
// setter is consumed inside the Provider boundary mounted in
// `Workbench` (the top-level), without WorkbenchInner having to
// thread the setter call through its main return tree.
function ActiveTabEntityWriter({ value }: { value: { entityType: string; entityId: string } | null }): null {
  const setActiveTabEntity = useSetActiveTabEntity();
  useEffect(() => {
    setActiveTabEntity(value);
  }, [value, setActiveTabEntity]);
  return null;
}

interface WorkbenchProps {
  /**
   * Host-supplied surface identity resolver. The chrome
   * `tabs.getCurrent` lookup lives in the extension host
   * (`resolveWorkbenchIdentity`); this component stays host-agnostic.
   */
  resolveIdentity: () => SurfaceIdentityHandle;
}

const Workbench: React.FC<WorkbenchProps> = ({ resolveIdentity }) => {
  // Per-tab identity — each workbench tab opens a fresh React realm, so
  // resolving once at the root via the host resolver is exactly per-tab.
  const [workbenchIdentity] = useState(resolveIdentity);
  // Lifeline workspaceId — driven by {@link WorkbenchTabAware}'s
  // editing-scope read once `useWorkbenchWorkspaceSlice` has finished
  // correcting stale bindings. Starts `null` so the cold-mount lifeline
  // opens liveness-only (SW skips refcount acquire); flips to the
  // editing-scope id on first effect, which dispatches a clean
  // bind-then-acquire on the SW side. Per § 4.0.7 trust contract.
  const [lifelineWorkspaceId, setLifelineWorkspaceId] = useState<string | null>(null);
  // The workbench window's size class on first paint (product
  // telemetry, S35) — a no-op on hosts without the channel.
  useEffect(() => {
    noteViewportSeen('workbench', window.innerWidth, window.innerHeight);
  }, []);
  return (
    <AwarenessIdentityProvider value={workbenchIdentity} workspaceId={lifelineWorkspaceId}>
      {/*
       * `ActiveFieldFocusProvider` lifts the "currently focused field"
       * state above every workbench surface (editor body, sidebar
       * inline-rename, breadcrumb inline-rename) so any of them can
       * publish presence on the same wire. The matching
       * `<SurfaceAwarenessPublisher>` mounts inside `WorkbenchInner`
       * because it needs the active workspace id, which lives in the
       * rule store. `<ActiveEditorDirtyProvider>` is the third workspace
       * context the publisher composes from (alongside `ActiveTabEntity`
       * and `ActiveFieldFocus`); editors call `useEditorDirty` to
       * contribute their dirty marker when they are the active tab.
       */}
      <ActiveFieldFocusProvider>
        <ActiveEditorDirtyProvider>
          <ActiveEditorLifecycleProvider>
            <ActiveTabEntityProvider>
              {/* RuleProvider mounts inside `WorkbenchTabAware` (called via
                `WorkbenchInner`) so it can take the tab's editing-scope
                workspace id as a prop (BC-MWPT-5). The `InspectorNavProvider`
                followed it down for the same reason — a per-tab-correct
                tree start at the seam. */}
              <WorkbenchInner onLifelineWorkspaceIdChange={setLifelineWorkspaceId} />
            </ActiveTabEntityProvider>
          </ActiveEditorLifecycleProvider>
        </ActiveEditorDirtyProvider>
      </ActiveFieldFocusProvider>
    </AwarenessIdentityProvider>
  );
};

export default Workbench;
