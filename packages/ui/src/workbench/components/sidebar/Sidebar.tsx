/**
 * Sidebar — the entrance of the IDE-style tree panel, rendered as one of
 * four views:
 *
 *   - `http-rules`   — RULES, TEMPLATES, ENVIRONMENTS
 *   - `api-requests` — API REQUESTS, SPECS, MOCKS, PACKAGE LIBRARY, ENVIRONMENTS
 *   - `variables`    — VAULT, WORKSPACE VARIABLES, LIVE VARIABLES, ENVIRONMENTS
 *   - `workflows`    — WORKFLOWS (scheduled-refresh value producers), ENVIRONMENTS
 *
 * The chrome (the header, the speed-search, expand/collapse all, the
 * keys, the options menu) is one frame every view draws itself in
 * (`frame/`); what a view reads and builds is its own (`views/`), so a
 * view that shows no rules builds no rule's row.
 *
 * This file is the boundary between the mount and everything built
 * behind it. The mount renders often and makes its functions anew when
 * it does — an inline arrow, an opener keyed on the tab list. Here every
 * function it hands passes through ONE door: the view is handed the same
 * actions at every render, each calling the newest function of its name.
 * The data passes as it came. A view is then drawn again when a piece
 * of data changed, and at no other render of the mount.
 */

import type { InfoPopoverContent } from '@openheaders/ui/shared/info-popover';
import { useSteadyActions } from '@openheaders/ui/shared/steady-inputs';
import type React from 'react';
import type { RequestKind } from '../../request-kind-menu';
import type { WorkflowSeedStep } from '../../types';
import type { MockRouteRequest } from '../mock/route-request';
import type { SidebarExportEntity } from '../workspace-export/build-export-scope';
import type { SidebarView } from './types';
import type { SidebarSearchHandle } from './useTreeSearch';
import ApiRequestsView from './views/ApiRequestsView';
import HttpRulesView from './views/HttpRulesView';
import VariablesView from './views/VariablesView';
import type { SidebarViewProps } from './views/view-props';
import WorkflowsView from './views/WorkflowsView';

export type { SidebarSearchHandle, SidebarView };

/** What the sidebar shows: a view is drawn again when one of these changes. */
export interface SidebarDataProps {
  view: SidebarView;
  /** Title-bar `(i)` popover copy for the active view. */
  info: InfoPopoverContent;
  activeTabId?: string | null;
  dirtyRuleUids?: ReadonlySet<string>;
  dirtyRequestUids?: ReadonlySet<string>;
  dirtyWorkflowUids?: ReadonlySet<string>;
  dirtySpecUids?: ReadonlySet<string>;
  /** Whether the rules file's tab holds unsaved work. */
  rulesFileDirty?: boolean;
  /** Rules whose references do not resolve — the shell's one reading, the tab strip's too. */
  unresolvableRuleUids?: ReadonlySet<string>;
  unresolvableWorkflowUids?: ReadonlySet<string>;
  /** Lifted tree-expansion state — owned by the host's
   *  `useWorkbenchSidebarState` so values survive tab close/reopen via
   *  the per-tab snapshot's workspace slice (design § 2.2 / v3). */
  expandedKeys: Set<string>;
  sectionsExpanded: Record<string, boolean>;
}

/** What the sidebar does when it is pressed: none of these draws anything again. */
export interface SidebarActionProps {
  onSelectRule: (uid: string) => void;
  onCreateRule: (type: string, context?: { collectionId: string; folderPath?: string }, templateKey?: string) => void;
  onDeleteRule?: (uid: string) => void;
  /**
   * Open the workspace-export modal scoped to a single sidebar entity.
   * Single callback for every entity kind — keeps the consumer
   * authoritative on how an entity-ref maps to an `ExportModalScope`.
   */
  onExportEntity?: (entity: SidebarExportEntity) => void;
  /**
   * Open the workspace-export modal scoped to a multi-select set of
   * sidebar entities. Aggregation into a single `ExportSelection`
   * (per-type uid lists) lives in the consumer so the sidebar stays
   * responsibility-pure: it tracks selection, owns the keyboard/mouse
   * gestures, and hands the consumer the resolved entity list.
   */
  onExportSelection?: (entities: SidebarExportEntity[]) => void;
  onOpenCollectionOverview?: (uid: string, name: string, autoRename?: boolean) => void;
  onOpenFolderOverview?: (uid: string, name: string, autoRename?: boolean) => void;
  onOpenRequestCollectionOverview?: (uid: string, name: string, autoRename?: boolean) => void;
  /** Open the request-folder overview tab — companion to
   *  {@link onOpenFolderOverview} (rule family) and
   *  {@link onOpenTemplateFolderOverview}. */
  onOpenRequestFolderOverview?: (uid: string, name: string, autoRename?: boolean) => void;
  onSelectTemplate?: (uid: string) => void;
  onOpenTemplateCollectionOverview?: (uid: string, name: string, autoRename?: boolean) => void;
  onOpenTemplateFolderOverview?: (uid: string, name: string, autoRename?: boolean) => void;
  onSelectEnvironment?: (uid: string, name: string, autoRename?: boolean) => void;
  /** Open a spec's editor tab (Specs section row / create reveal). */
  onSelectSpec?: (uid: string, name: string, autoRename?: boolean) => void;
  /** Open the workspace's rules file tab (the Specs section's first row). */
  onOpenRulesFile?: () => void;
  /** Open a mock's tab (Mocks section row / create reveal). */
  onSelectMock?: (uid: string, name: string, autoRename?: boolean, routeUid?: string) => void;
  /** Start a request at a mock's route in a new tab (a route row's mark). */
  onOpenMockRequest?: (request: MockRouteRequest) => void;
  onOpenWorkspaceVariables?: () => void;
  onOpenVault?: () => void;
  onOpenLiveVariables?: () => void;
  onOpenScriptPackages?: () => void;
  /** Open the variables editor for a rule-collection (`⋯` action on a
   *  rule-collection sidebar row). */
  onOpenCollectionVariables?: (uid: string, name: string) => void;
  /** Open the variables editor for a request-collection. */
  onOpenRequestCollectionVariables?: (uid: string, name: string) => void;
  /** Open the variables editor for a template-collection. */
  onOpenTemplateCollectionVariables?: (uid: string, name: string) => void;
  onSelectLiveWorkflow?: (uid: string, name: string) => void;
  /** Open a new unsaved Live Workflow draft — drives the Workflows
   *  sidebar's `+` buttons (no context) and the request tree's
   *  "Create Workflow…" picker (seed steps + container name). */
  onCreateWorkflow?: (context?: { seedSteps?: WorkflowSeedStep[]; name?: string }) => void;
  onSelectRequest?: (uid: string, name: string, method?: string, autoRename?: boolean) => void;
  onCreateRequest?: (context?: { collectionId?: string; folderPath?: string }) => void;
  /** Destination-less create for the section header `+` — offers all
   *  four protocols and resolves the destination collection itself,
   *  unlike the container-scoped `onCreate*` handlers above. */
  onCreateRequestOfKind?: (kind: RequestKind) => void;
  /** Adds the sample request collection (the section's `+` menu and its empty state). */
  onAddSampleCollection?: () => Promise<void>;
  /** Open a gRPC request's edit tab (sibling entity in the request tree). */
  onSelectGrpcRequest?: (uid: string, name: string, autoRename?: boolean) => void;
  /** Context-create a gRPC request from a container's "+" menu. */
  onCreateGrpcRequest?: (context: { collectionId?: string; folderPath?: string }) => void;
  /** Open a WebSocket request's edit tab (session-shaped sibling entity). */
  onSelectWebSocketRequest?: (uid: string, name: string, flavor?: 'raw' | 'socketio', autoRename?: boolean) => void;
  /** Context-create a WebSocket request — the "+" menu's two entries
   *  (WebSocket / Socket.IO) pre-set the flavor. */
  onCreateWebSocketRequest?: (context: {
    collectionId?: string;
    folderPath?: string;
    flavor: 'raw' | 'socketio';
  }) => void;
  /** Open an MQTT request's edit tab (pub/sub session-shaped sibling entity). */
  onSelectMqttRequest?: (uid: string, name: string, autoRename?: boolean) => void;
  /** Context-create an MQTT request from a container's "+" menu. */
  onCreateMqttRequest?: (context: { collectionId?: string; folderPath?: string }) => void;
  /** Open a GraphQL request's edit tab (the own entity kind executed as an HTTP send). */
  onSelectGraphqlRequest?: (uid: string, name: string, autoRename?: boolean) => void;
  /** Context-create a GraphQL request from a container's "+" menu. */
  onCreateGraphqlRequest?: (context: { collectionId?: string; folderPath?: string }) => void;
  /** Open a saved response example in its read-only viewer tab. */
  onSelectResponseExample?: (uid: string, name: string, requestUid: string) => void;
  /** Open a saved gRPC response example in its viewer tab. */
  onSelectGrpcResponseExample?: (uid: string, name: string, grpcRequestUid: string) => void;
  /** Open a saved WebSocket response example in its viewer tab. */
  onSelectWsResponseExample?: (uid: string, name: string, websocketRequestUid: string) => void;
  onSelectMqttResponseExample?: (uid: string, name: string, mqttRequestUid: string) => void;
  /** Opens the import hub (single "Import…" entry; formats auto-detected). */
  onImport?: (context?: { collectionId?: string }) => void;
  /** Hide the sidebar dock — bound to the trailing − button in the
      toolbar. Calls `tl.closeDock(slot)` from the shell wrapper. */
  onHide: () => void;
  setExpandedKeys: React.Dispatch<React.SetStateAction<Set<string>>>;
  setSectionsExpanded: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
}

interface SidebarProps extends SidebarDataProps, SidebarActionProps {
  /** Imperative speed-search handle — the host's focus-sidebar-filter
   *  shortcut calls `focus()`, which opens the on-demand bar (or
   *  re-focuses its input when already open). */
  searchRef?: React.Ref<SidebarSearchHandle>;
}

const VIEWS: Record<SidebarView, React.ComponentType<SidebarViewProps>> = {
  'http-rules': HttpRulesView,
  'api-requests': ApiRequestsView,
  variables: VariablesView,
  workflows: WorkflowsView,
};

const Sidebar: React.FC<SidebarProps> = ({
  view,
  info,
  activeTabId,
  dirtyRuleUids,
  dirtyRequestUids,
  dirtyWorkflowUids,
  dirtySpecUids,
  rulesFileDirty,
  unresolvableRuleUids,
  unresolvableWorkflowUids,
  expandedKeys,
  sectionsExpanded,
  searchRef,
  ...handed
}) => {
  const takeSearchHandle = (handle: SidebarSearchHandle | null): void => {
    if (typeof searchRef === 'function') searchRef(handle);
    else if (searchRef) searchRef.current = handle;
  };
  const actions = useSteadyActions({ ...handed, takeSearchHandle });

  const View = VIEWS[view];
  return (
    <View
      view={view}
      info={info}
      activeTabId={activeTabId}
      dirtyRuleUids={dirtyRuleUids}
      dirtyRequestUids={dirtyRequestUids}
      dirtyWorkflowUids={dirtyWorkflowUids}
      dirtySpecUids={dirtySpecUids}
      rulesFileDirty={rulesFileDirty}
      unresolvableRuleUids={unresolvableRuleUids}
      unresolvableWorkflowUids={unresolvableWorkflowUids}
      expandedKeys={expandedKeys}
      sectionsExpanded={sectionsExpanded}
      actions={actions}
    />
  );
};

export default Sidebar;
