/**
 * useToolLayout — workbench tool-window state machine.
 *
 * Per-tab view state lives in `useEditingScopeViewState` (see
 * the per-window/tab view-state design); `useToolLayout` is the surface
 * wrapper that adapts the perTab snapshot to `useDockLayout`'s
 * `initial` + `onPersist` API.
 *
 * The host calls `useWorkbenchEditingScopeViewState` first (gate on `ready`),
 * then passes the resolved `perTab` into `useToolLayout`.
 *
 * v2.1 carve-out (design § 2.2): the snapshot now also carries a
 * workspace-scoped slice for editor tabs (and, in a follow-up,
 * sidebar expansions). The slice is rebuilt via `fallThrough` when
 * the donor record was captured in a different workspace — this
 * file wires the workspace-aware resolver into `useEditingScopeViewState`.
 */

import { hostStorage, type PersistedTabSession, wsKeys } from '@openheaders/core/storage';
import { getActiveExtensionWorkspaceSyncMirror } from '@openheaders/ui/context';
import type { DockLayoutApi, ToolLayoutState } from '@openheaders/ui/shared/dock-layout';
import { normalizeDockLayout, useDockLayout } from '@openheaders/ui/shared/dock-layout';
import type { EditingScopeViewStateApi, WorkspaceSlice } from '@openheaders/ui/shared/editing-scope-view-state';
import {
  createWorkspaceAwareResolver,
  useEditingScopeViewState,
} from '@openheaders/ui/shared/editing-scope-view-state';
import { useSyncExternalStore } from 'react';
import { useServerAdminStatus } from '../components/server-admin/use-server-admin-status';
import type { SidebarView } from '../components/sidebar/types';
import { get as getSetting } from '../settings/store';
import { focusStore } from '../stores/focus-region-store';
import { availableToolWindowMap, availableToolWindows, hasAnyWorkspace } from '../tool-windows';
import type { ToolWindowId, WorkbenchTab } from '../types';
import { readGlobalActiveWorkspaceId, readUrlWorkspaceId } from './readBootIdentity';

export type ToolLayoutApi = DockLayoutApi<ToolWindowId>;

/**
 * Sidebar tree expansions slice — keys for expanded sections (rules /
 * templates / environments / …) and expanded entity rows (collection
 * uids, folder uids). Set<string> is serialized as string[] so the
 * snapshot is JSON-safe; component callers convert at the edge.
 *
 * No workspace-keyed shadow exists for sidebar expansions (design § 2.2):
 * cross-workspace fall-through restores factory defaults rather than
 * the workspace's last-known expansions. Re-expanding a folder is a
 * second-cost operation; v2.2 may revisit.
 */
/**
 * Section-expansion state is per-view: each `SidebarView` owns its
 * own slice keyed by section name. Multiple Sidebar instances can
 * render at the same time (e.g. `http-rules` and `api-requests`
 * split across docks), and shared section names
 * (ENVIRONMENTS appears in three views; collection roots can recur)
 * would otherwise leak collapse state across panels. Per-view slices
 * remove the leak at the schema layer — no string-prefix gymnastics
 * needed in the Sidebar component itself.
 */
export type SidebarSectionsByView = Record<SidebarView, Record<string, boolean>>;

export interface SidebarExpansionsState {
  sectionsExpanded: SidebarSectionsByView;
  expandedKeys: string[];
}

/**
 * Workspace-scoped slice payload. v3 carries editor tabs + sidebar
 * expansions; both reference workspace-scoped entity uids and must be
 * rebuilt on cross-workspace inheritance.
 */
export interface WorkbenchWorkspaceData {
  editorTabs: PersistedTabSession<WorkbenchTab>;
  sidebarExpansions: SidebarExpansionsState;
}

/**
 * View-state snapshot owned by `useEditingScopeViewState<WorkbenchViewState>`.
 *
 * The shape is split into:
 *   - **`dockLayout`** — universal across workspaces (registry ids
 *     only). New tabs can inherit this from any donor regardless of
 *     workspace.
 *   - **`workspace`** — workspace-scoped slice (entity uids). Inherited
 *     only when the donor was captured in the same workspace; rebuilt
 *     via fall-through otherwise. See § 2.2.
 */
export interface WorkbenchViewState {
  dockLayout: ToolLayoutState<ToolWindowId>;
  workspace: WorkspaceSlice<WorkbenchWorkspaceData> | null;
}

/**
 * Fresh-profile seed (design § 8). On first open:
 *   - `http-rules` is active in `left-top`; `left-bottom` stacks
 *     `api-requests` (active) + `workflows`.
 *   - `right-top` stacks `notifications` + `docs` (active) +
 *     `spec-preview`. Docs leads because it's the orientation surface
 *     users reach for first on a fresh profile.
 *   - `right-bottom` stacks `var-scope` + `variables`, collapsed until
 *     the user opens it from the rail.
 * The shared normalizer fills in remaining `defaultSlot` registry
 * entries without activating them.
 */
// Computed lazily (not module scope): the registry is capability-gated
// per host, and hosts register capabilities during boot — after this
// module's import evaluation.
function makeWorkspaceFreshDockLayout(): ToolLayoutState<ToolWindowId> {
  return normalizeDockLayout(
    {
      docks: {
        'left-top': { windows: ['http-rules'], active: 'http-rules' },
        'left-bottom': { windows: ['api-requests', 'workflows'], active: 'api-requests' },
        'right-top': {
          windows: ['notifications', 'docs', 'spec-preview'],
          active: 'docs',
        },
        'right-bottom': {
          windows: ['var-scope', 'variables'],
          active: null,
        },
        'bottom-left': { windows: [], active: null },
        'bottom-right': { windows: [], active: null },
      },
    },
    availableToolWindows(),
    availableToolWindowMap(),
  );
}

function makeWorkbenchFactoryDefault(): WorkbenchViewState {
  return {
    dockLayout: makeWorkspaceFreshDockLayout(),
    workspace: null,
  };
}

const WORKBENCH_SCHEMA_VERSION = 3;

const FACTORY_EDITOR_TABS: PersistedTabSession<WorkbenchTab> = { tabs: [], activeTabId: null };

/**
 * Factory defaults for sidebar expansions. Dense across every view's
 * section keys so the lifted state covers any Sidebar mount without a
 * second-mount initialization step. Every http-rules section starts
 * collapsed — a fresh profile reads as a quiet sidebar; the system
 * templates are surfaced through the empty state's "Use template"
 * cascade instead of pre-expanded tree rows.
 */
export const FACTORY_SIDEBAR_EXPANSIONS: SidebarExpansionsState = {
  sectionsExpanded: {
    'http-rules': { rules: false, templates: false, environments: false },
    'api-requests': { 'api-requests': false, specs: false, mocks: false, environments: false },
    workflows: { workflows: true },
    variables: { environments: true },
  },
  expandedKeys: [],
};

/** Read the workspace's legacy `tabSession` shadow as the fall-through
 *  for editor tabs. The `general.restoreTabsOnStartup` setting gates
 *  whether to bring the previous tab list back; when disabled, the
 *  workspace cold-starts with no editor tabs. Sidebar expansions return
 *  factory defaults (no workspace-keyed shadow per design § 2.2).
 *
 *  Exported so `useWorkbenchWorkspaceSlice` (the in-tab workspace-
 *  binding owner) shares the same builder as the resolver — single
 *  source of truth for "rebuild the slice for workspace X" across
 *  cross-workspace inheritance AND in-tab workspace switch. */
export async function readWorkspaceFallThrough(workspaceId: string): Promise<WorkbenchWorkspaceData> {
  let shouldRestore = false;
  try {
    shouldRestore = getSetting('general.restoreTabsOnStartup');
  } catch {
    shouldRestore = false;
  }
  if (!shouldRestore) {
    return { editorTabs: FACTORY_EDITOR_TABS, sidebarExpansions: FACTORY_SIDEBAR_EXPANSIONS };
  }
  try {
    const session = (await hostStorage.get(wsKeys(workspaceId).tabSession)) as
      | PersistedTabSession<WorkbenchTab>
      | undefined;
    return {
      editorTabs: session ?? FACTORY_EDITOR_TABS,
      sidebarExpansions: FACTORY_SIDEBAR_EXPANSIONS,
    };
  } catch {
    return { editorTabs: FACTORY_EDITOR_TABS, sidebarExpansions: FACTORY_SIDEBAR_EXPANSIONS };
  }
}

const workbenchResolveSnapshot = createWorkspaceAwareResolver<WorkbenchViewState, WorkbenchWorkspaceData>({
  // Mount-time read of oracle-owned identity — wrapped via
  // `readGlobalActiveWorkspaceId` so KNOWN_BOOT_COUPLING_READS has a
  // single import target to enumerate (design § 9.1). New tabs always
  // boot on the global default even in MWPT per-tab mode (R4).
  //
  // URL precedence: when the tab's URL hash carries a `/ws/<wsId>/`
  // binding (every freshly-opened tab from the navigator does, plus
  // every restored bookmark in the new format), trust it as the boot
  // identity. The mirror effect downstream validates against the
  // workspace list and replaceStates+reseeds if the URL points at a
  // deleted workspace, so we don't pay a sync existence-check here.
  getActiveWorkspaceId: async () => {
    const fromUrl = readUrlWorkspaceId();
    if (fromUrl) return fromUrl;
    return readGlobalActiveWorkspaceId();
  },
  getSlice: (snap) => snap.workspace,
  withSlice: (snap, slice) => ({ ...snap, workspace: slice }),
  fallThrough: readWorkspaceFallThrough,
});

/**
 * Mount the per-tab view-state for the workbench surface. Call at the
 * gate component level (alongside `useResponsiveLayout`); render the
 * shell only when `perTab.ready === true` so `useDockLayout`
 * initializes from the resolved snapshot, not factory defaults.
 */
export function useWorkbenchEditingScopeViewState(): EditingScopeViewStateApi<WorkbenchViewState> {
  return useEditingScopeViewState<WorkbenchViewState>({
    surface: 'workbench',
    schemaVersion: WORKBENCH_SCHEMA_VERSION,
    factoryDefault: makeWorkbenchFactoryDefault(),
    normalize: (raw) => ({
      ...raw,
      dockLayout: normalizeDockLayout(raw.dockLayout, availableToolWindows(), availableToolWindowMap()),
    }),
    resolveSnapshot: workbenchResolveSnapshot,
  });
}

export function useToolLayout(perTab: EditingScopeViewStateApi<WorkbenchViewState>): ToolLayoutApi {
  // Subscribed for the re-render, not the value: the Server admin
  // window's availability is this status, and the web tab's probe
  // answers only after the wire handshake — the flip recomputes
  // `availableToolWindows()` and `useDockLayout`'s defs-change effect
  // reconciles the window into the layout.
  useServerAdminStatus();
  // Same contract for workspace presence: the zero-workspace admin
  // posture drops the workspace-bound windows, and a grant syncing
  // down (or the last revoke) flips `hasAnyWorkspace()` — this
  // subscription drives the re-render that lets the same defs-change
  // effect reconcile the window set.
  useSyncExternalStore(getActiveExtensionWorkspaceSyncMirror().subscribeMirror, hasAnyWorkspace, hasAnyWorkspace);
  return useDockLayout<ToolWindowId>({
    windowDefs: availableToolWindows(),
    windowMap: availableToolWindowMap(),
    focusStore,
    initial: perTab.initial.dockLayout,
    onPersist: (next) => perTab.onPersist((prev) => ({ ...prev, dockLayout: next })),
  });
}
