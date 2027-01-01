/**
 * Rules App — full-page rule management in its own browser tab.
 *
 * App.tsx is a thin wiring layer: data hooks (tabs, rules, templates)
 * flow into module-hooks, one concern each, under `hooks/` — the tab
 * openers and lifecycle, the intent router, the workspace switch, the
 * breadcrumb's rename, Settings' opener, the host shell's commands, the
 * in-page reveals, the page's stores and notices — and what the person
 * may do is read once in `offers/`. The two provider stacks (the
 * workspace's data, the openers deep components reach the shell
 * through) are components under `components/shell/`. The shell is
 * rendered via ShellLayout + EditorGroupRenderer with render-prop hooks
 * for the editor body and tool-window content.
 */

import ErrorBoundary from '@openheaders/ui/components/ErrorBoundary';
import UnitErrorFallback from '@openheaders/ui/components/UnitErrorFallback';
import { useUiTheme } from '@openheaders/ui/context';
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
import { hasCapability } from '@openheaders/core/capabilities';
import type { PostmanImportSummary } from '@openheaders/core/import';
import { theme } from 'antd';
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
import { getCurrentHost } from '@openheaders/ui/shared/host-vocabulary';
import { noteViewportSeen } from '@openheaders/ui/shared/product-telemetry';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { computeBreadcrumbs } from './breadcrumbs';
import CommandPalette from './components/shell/CommandPalette';
import EditorGroupRenderer, { type RenderLeafHeaderContext } from './components/shell/EditorGroupRenderer';
import EmptyState, { type VariableCreateScope, ZeroWorkspaceAdminEmptyState } from './components/shell/EmptyState';
import GitDiffPlaceHost from './components/shell/GitDiffPlaceHost';
import { viewActivityEntity } from './components/panels/activity-view-router';
import { getWorkbenchTerminalTabs } from './components/panels/terminal/terminal-instance';
import { toggleTerminalTabSearch } from './components/panels/terminal/terminal-tab-search-toggle';
import MigrationReportModal from './components/import/MigrationReportModal';
import { WorkflowRunScopePublisher } from './components/live/WorkflowRunScopePublisher';
import SaveToCollectionModal from './components/save/SaveToCollectionModal';
import ShellLayout from './components/shell/ShellLayout';
import type { SidebarView } from './components/sidebar/types';
import type { SidebarSearchHandle } from './components/sidebar/useTreeSearch';
import StatusBar from './components/shell/StatusBar';
import { renderTabLabel, tabIcon } from './components/tabbar/tab-format';
import TopBar from './components/shell/TopBar';
import WorkbenchDataProviders from './components/shell/WorkbenchDataProviders';
import WorkbenchOpenerProviders from './components/shell/WorkbenchOpenerProviders';
import WorkbenchTabBody from './components/shell/WorkbenchTabBody';
import WorkbenchToolWindow from './components/shell/WorkbenchToolWindow';
import OrgWorkspaceAccessNotice from './components/workspace/OrgWorkspaceAccessNotice';
import { CapturePartitionHosts } from '../panel/components/CapturePartitionHosts';
import ImportExportModals, { type ImportExportModalsHandle } from './components/workspace-export/ImportExportModals';
import { useDeveloperCommandSection } from './developer-diagnostics';
import { findLeaf } from './editor-groups';
import { useWorkbenchEditingScopeWorkspaceId } from './hooks/EditingScopeWorkspaceContext';
import { useBreadcrumbRename } from './hooks/useBreadcrumbRename';
import { useCreateEnvironment } from './hooks/useCreateEnvironment';
import { useCreateRequestOfKind } from './hooks/useCreateRequestOfKind';
import { useHostShellCommands } from './hooks/useHostShellCommands';
import { useNotAcceptedTelling } from './hooks/useNotAcceptedTelling';
import { useOpenersFromAnywhere } from './hooks/useOpenersFromAnywhere';
import { useSettingsOpener } from './hooks/useSettingsOpener';
import { useShellReveals } from './hooks/useShellReveals';
import { useSwitchWorkspaceWithDraftGuard } from './hooks/useSwitchWorkspaceWithDraftGuard';
import { useWorkbenchNotices } from './hooks/useWorkbenchNotices';
import { useWorkbenchStores } from './hooks/useWorkbenchStores';
import { useAddSampleCollection } from './hooks/useAddSampleCollection';
import { useCommandPaletteData } from './hooks/useCommandPaletteData';
import { useEditingScopeWorkspaceId } from './hooks/useEditingScopeWorkspaceId';
import { useOpenBeside } from './hooks/use-open-beside';
import { useEditorGroups } from './hooks/useEditorGroups';
import { useEditorRegistrations } from './hooks/useEditorRegistrations';
import { useEntityStatusSets } from './hooks/useEntityStatusSets';
import { useFocusRegion } from './hooks/useFocusRegion';
import { useFollowKeptCopy } from './hooks/useFollowKeptCopy';
import { useDocsNav } from '@openheaders/ui/shared/docs/use-docs-nav';
import { useWorkbenchDocs } from './hooks/useWorkbenchDocs';
import { type ResponsiveLayout, useResponsiveLayout } from './hooks/useResponsiveLayout';
import { useAdoptActiveWorkspaceIntoSurface } from './hooks/useAdoptActiveWorkspaceIntoSurface';
import { useRequestExecutionPlaces } from './execution-place/local-place';
import { useSaveRequestFlow } from './hooks/useSaveRequestFlow';
import { useSaveUnsavedRequestFlow } from './hooks/useSaveUnsavedRequestFlow';
import { useSaveRuleFlow } from './hooks/useSaveRuleFlow';
import { useTabLifecycle } from './hooks/useTabLifecycle';
import { useTabOpeners } from './hooks/useTabOpeners';
import { useWorkbenchOffers } from './offers/useWorkbenchOffers';
import { useTabSyncEffects } from './hooks/useTabSyncEffects';
import { useWhatsNewAutoOpen } from './hooks/useWhatsNewAutoOpen';
import { useWorkbenchActiveTab } from './hooks/useWorkbenchActiveTab';
import { useToolLayout, useWorkbenchEditingScopeViewState, type WorkbenchViewState } from './hooks/useToolLayout';
import { useUrlWorkspaceBindingMirror } from './hooks/useUrlWorkspaceBindingMirror';
import { useWorkbenchShortcutActions } from './hooks/useWorkbenchShortcutActions';
import { useWorkbenchSidebarState } from './hooks/useWorkbenchSidebarState';
import { useWorkbenchWorkspaceSlice } from './hooks/useWorkbenchWorkspaceSlice';
import { useWorkspaceIntentRouter } from './hooks/useWorkspaceIntentRouter';
import { useWorkspaceShortcuts } from './hooks/useWorkspaceShortcuts';
import { useMenuShortcutsReport } from './host-menu/use-menu-shortcuts-report';
import { useMigrationPullTask } from '@openheaders/ui/shared/background-tasks';
import {
  AppUpdateToast,
  DownloadFeedbackToast,
  SecurityUpdateBanner,
  useUpdatedNotification,
} from '@openheaders/ui/shared/notifications';
import { TEMPLATES_BY_TYPE } from './rule-templates';
import { ConnectionProvider } from './settings/ConnectionContext';
import { BackendRowOutcomeToast, SettingsModal } from './settings/ui';
import { openReportIssueDialog, ReportIssueDialog } from './support';
import { noteToolWindowFeatureUsed } from './feature-usage';
import { getFocusedDock } from './stores/focus-region-store';
import { isToolWindowTeased, TOOL_WINDOW_MAP } from './tool-windows';
import type { DockSlot, RequestContainerSection, ToolWindowId, WorkbenchTab } from './types';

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
    <WorkbenchDataProviders workspaceId={editingScopeWorkspaceId} adopt={adoptActiveWorkspaceIntoSurface}>
      {/* A host whose page runs a session-step workflow resolves it from these scopes. */}
      {hasCapability('workflowPageRun') && <WorkflowRunScopePublisher />}
      <WorkbenchShell layout={layout} perTab={perTab} />
    </WorkbenchDataProviders>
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

  // Editing-scope workspace id — owned by `WorkbenchTabAware` above;
  // mirrored into context by `EditingScopeWorkspaceProvider` so every consumer
  // (here, child editors, mutator-options builders) reads from the
  // same seam. Equals the global default in global mode; the tab's
  // slice binding in per-tab mode (MWPT § 6.2).
  const editingScopeWorkspaceId = useWorkbenchEditingScopeWorkspaceId();
  // What the person may do in the shown workspace — the shell's one
  // read, handed to every road that leads to a create and to every tab.
  const {
    heldActs,
    createOffers,
    editorOffers,
    variableOffers,
    saveToPackageOffers,
    fileOffers,
    tokenOffers,
  } = useWorkbenchOffers(editingScopeWorkspaceId);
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

  // Decoration sets — greyed method tags (unresolvable refs) and dirty
  // dots — the sidebar, editor group, and drag preview mirror. Derived
  // once here so no surface re-walks the entity lists per pill render.
  const {
    unresolvableRuleUids,
    unresolvableRequestUids,
    dirtyRuleUids,
    dirtyRequestUids,
    dirtyWorkflowUids,
    dirtySpecUids,
    rulesFileDirty,
    unresolvableWorkflowUids,
  } = useEntityStatusSets({
    rules,
    localCollections,
    requests: requestsApi.requests,
    requestCollections: requestsApi.collections,
    workflows: liveWorkflowsApi.workflows,
    allTabs,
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

  // The stores this page keeps for as long as it lives.
  useWorkbenchStores(editingScopeWorkspaceId);

  // The standing notices: app updates, locked secrets storage, a
  // moved git head, the desktop app's suggestion.
  useWorkbenchNotices();

  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [createMenuOpen, setCreateMenuOpen] = useState(false);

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
  // tracker and future consumers see exactly one set of listeners on
  // the shell root.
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
  const mayImport = createOffers.importDoor;

  const focus = useFocusRegion({
    shellRef,
    setFocusedRegion: tl.setFocusedRegion,
    setFocusedDock: tl.setFocusedDock,
  });

  // How this host brings its Docs window into view when a page is asked for.
  const docsNav = useDocsNav();
  const { openDocs } = useWorkbenchDocs();
  useEffect(() => {
    docsNav.setReveal(() => {
      if (tl.state.hidden.includes('docs')) tl.restoreWindow('docs');
      tl.activateWindow('docs');
    });
    return () => docsNav.setReveal(null);
  }, [tl, docsNav]);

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
    docsNav,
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
    openRequestEditTab,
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
    openGitDiff,
  } = openers;

  // Settings, as a window over the workbench or as a tab.
  const { settingsOpen, setSettingsOpen, settingsMaximized, settingsTarget, openSettings, closeSettings } =
    useSettingsOpener(openSettingsTab);

  // First workbench open after a feature release auto-opens the
  // bundled What's New tab (the updates plan; no-op off desktop).
  useWhatsNewAutoOpen(openWhatsNew);

  // Store-updated hosts (no in-app updater): the post-update timeline
  // entry, with "See what's new" landing on the What's New tab.
  useUpdatedNotification(openWhatsNew);

  const setContainerSection = useCallback(
    (tabId: string, section: RequestContainerSection) => updateTab(tabId, { containerSection: section }),
    [updateTab],
  );

  const setMockRoute = useCallback(
    (tabId: string, routeUid: string) => updateTab(tabId, { mockRouteUid: routeUid }),
    [updateTab],
  );

  // Create-then-edit flow for the env selector — quiet where an
  // environment may not be made.
  const mayCreateEnvironment = createOffers.environment;
  const handleCreateEnvironment = useCreateEnvironment({ mayCreateEnvironment, envApi, openEnvironmentEdit });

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
  const handleSwitchWorkspace = useSwitchWorkspaceWithDraftGuard({ allTabs, perTab, workspacesApi });

  // What the server did not accept, said from the "Not accepted"
  // records: of the workspace this page shows and of any other.
  useNotAcceptedTelling({ shownWorkspaceId: editingScopeWorkspaceId, switchWorkspace: handleSwitchWorkspace });

  // A tab bound to a workspace the server did not accept moves to its kept copy.
  useFollowKeptCopy(perTab);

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

  // Asks made inside the page that front a window, a sidebar section,
  // Settings or an administration domain's tab.
  useShellReveals({ tl, sidebarState, openSettings, openServerAdmin, openSpecEdit });

  // The Activity Monitor's opener — the palette's command, the System
  // popover's link and the desktop Diagnostics menu share it: a hidden
  // window is restored, and one already open is fronted where it is.
  const openActivityMonitor = useCallback(() => {
    if (tl.state.hidden.includes('activity-monitor')) tl.restoreWindow('activity-monitor');
    tl.activateWindow('activity-monitor');
  }, [tl]);

  // What the host's own menu shows for the actions the Keymap binds.
  useMenuShortcutsReport();

  // What the host's own shell asks of this page: its native menu, its
  // tab cycling and a companion surface's reveal.
  useHostShellCommands({
    tl,
    focus,
    zeroWorkspaces,
    importExportRef,
    openSettings,
    closeSettings,
    openServerAdmin,
    openCreateMenu,
    openCreateRequestTab,
    openActivityMonitor,
    handleCloseActiveTab,
    handleNextTab,
    handlePrevTab,
  });

  // The openers reached from above the tab area — each dismisses the
  // Settings window on the way to its tab.
  const { openServerAdminFromAnywhere, openVaultFromAnywhere, workflowOpeners } = useOpenersFromAnywhere({
    closeSettings,
    openServerAdmin,
    openVault,
    openLiveWorkflowEdit,
    openCreateLiveWorkflow,
  });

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
  // A request of another kind that no collection holds yet: its Save
  // asks the same window where it goes, and the tab stays its tab.
  const unsavedRequestSaveFlow = useSaveUnsavedRequestFlow({
    requestCollections: requestsApi.collections,
    workspaceId: editingScopeWorkspaceId,
    surfaceId: 'workbench',
    updateTab,
  });
  const clearUnsavedRequest = useCallback(
    (tabId: string) => updateTab(tabId, { unsavedRequest: undefined }),
    [updateTab],
  );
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
    openDocs: docsNav.openDocs,
    openNotifications: () => {
      if (tl.state.hidden.includes('notifications')) tl.restoreWindow('notifications');
      tl.activateWindow('notifications');
    },
    openToolWindow: (id) => {
      if (tl.state.hidden.includes(id)) tl.restoreWindow(id);
      tl.activateWindow(id);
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
    openMockEdit,
    openLiveVariableEdit,
    openLiveWorkflowEdit,
    openCreateLiveVariable,
    openCreateLiveWorkflow: () => openCreateLiveWorkflow(),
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

  // The breadcrumb's rename of what a tab shows, handed out only
  // where it is offered.
  const breadcrumbRenameOf = useBreadcrumbRename({
    renameLocalCollection,
    renameLocalFolder,
    renameTemplateCollection,
    renameTemplateFolder,
    updateLocalRule,
    requestsApi,
    envApi,
    liveVarsApi,
    liveWorkflowsApi,
    renameOffers: editorOffers.rename,
    editingScopeWorkspaceId,
    updateTab,
    setPendingRenameTabId,
  });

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
          openMockEdit={openMockEdit}
          openRequestCollectionAuth={openRequestCollectionAuth}
          openRequestFolderAuth={openRequestFolderAuth}
          openRequestCollectionSettings={openRequestCollectionSettings}
          openRequestFolderSettings={openRequestFolderSettings}
          openRequestCollectionScripts={openRequestCollectionScripts}
          openRequestFolderScripts={openRequestFolderScripts}
          openBeside={openBeside}
          createOffers={createOffers}
          editorOffers={editorOffers}
          handleSwitchWorkspace={handleSwitchWorkspace}
          onRuleSaveDraft={ruleSaveFlow.handleSaveDraft}
          onRequestSaveDraft={requestSaveFlow.handleSaveDraft}
          onUnsavedRequestSave={unsavedRequestSaveFlow.handleSave}
          clearUnsavedRequest={clearUnsavedRequest}
          replaceTab={replaceTab}
          workspacesApi={workspacesApi}
          editingScopeWorkspaceId={editingScopeWorkspaceId}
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
      registerRuleDuplicateRef,
      registerRequestDuplicateRef,
      openEditTab,
      openCreateTab,
      openFolderOverview,
      openRequestFolderOverview,
      openTemplateFolderOverview,
      workspacesApi,
      requestSaveFlow.handleSaveDraft,
      unsavedRequestSaveFlow.handleSave,
      clearUnsavedRequest,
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
      editorOffers,
      liveWorkflowsApi.workflows,
      replaceTab,
      editingScopeWorkspaceId,
      handleSwitchWorkspace,
      unresolvableRuleUids,
      openCreateRequestTab,
      openCreateGrpcRequestTab,
      openCreateWebSocketRequestTab,
      openCreateMqttRequestTab,
      openCreateGraphqlRequestTab,
      setContainerSection,
      setMockRoute,
      openRequestEditTab,
      openTemplateEditTab,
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
  const handleCreateRequestOfKind = useCreateRequestOfKind({
    openCreateRequestTab,
    openCreateGrpcRequestTab,
    openCreateWebSocketRequestTab,
    openCreateMqttRequestTab,
    openCreateGraphqlRequestTab,
  });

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
        openGrpcRequestEditTab,
        openWebSocketRequestEditTab,
        openMqttRequestEditTab,
        openGraphqlRequestEditTab,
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
      openGrpcRequestEditTab,
      openWebSocketRequestEditTab,
      openMqttRequestEditTab,
      openGraphqlRequestEditTab,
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
          openDuplicateRequestScratch={openDuplicateRequestScratch}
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
          handleViewActivityEntity={handleViewActivityEntity}
          importExportRef={importExportRef}
          sidebarSearchRefs={sidebarSearchRefs}
          dirtyRuleUids={dirtyRuleUids}
          unresolvableRuleUids={unresolvableRuleUids}
          dirtyRequestUids={dirtyRequestUids}
          dirtyWorkflowUids={dirtyWorkflowUids}
          dirtySpecUids={dirtySpecUids}
          rulesFileDirty={rulesFileDirty}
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
      openDuplicateRequestScratch,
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
      unresolvableRuleUids,
      dirtyRequestUids,
      dirtyWorkflowUids,
      dirtySpecUids,
      rulesFileDirty,
      unresolvableWorkflowUids,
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
    <WorkbenchOpenerProviders
      collectionContext={envSwitcherCollectionContext}
      openSettings={openSettings}
      openServerAdmin={openServerAdminFromAnywhere}
      openVault={openVaultFromAnywhere}
      openRulesFile={openRulesFile}
      importText={mayImport ? importText : null}
      switchWorkspace={handleSwitchWorkspace}
      workflowOpeners={workflowOpeners}
      variableOffers={variableOffers}
      saveToPackageOffers={saveToPackageOffers}
      fileOffers={fileOffers}
      tokenOffers={tokenOffers}
    >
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
            onImportWorkspace={mayImport ? () => importExportRef.current?.openImportSource() : undefined}
            onOpenGitAdministration={() => openServerAdmin('git')}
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
            onRename={breadcrumbRenameOf(activeTab)}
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
            open={unsavedRequestSaveFlow.saveModalOpen}
            entityName={unsavedRequestSaveFlow.saveModalEntityName}
            collectionTrees={requestsApi.collectionTrees}
            collections={requestsApi.collections}
            onSave={(params) => void unsavedRequestSaveFlow.handleSaveModalConfirm(params)}
            onCreateCollection={requestsApi.createCollection}
            onCreateFolder={requestsApi.createFolder}
            onCancel={unsavedRequestSaveFlow.closeSaveModal}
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
            mayImport={mayImport}
            onSwitchWorkspace={handleSwitchWorkspace}
            onOpenRequest={openRequestEditTab}
            dropTargetRef={shellRef}
          />

          <GitDiffPlaceHost
            openGitDiff={openGitDiff}
            closeTab={(tabId) => void handleCloseTab(tabId)}
            updateTab={updateTab}
            tabs={allTabs}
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
    </WorkbenchOpenerProviders>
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
                workspace id as a prop (BC-MWPT-5). The `DocsNavProvider`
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
