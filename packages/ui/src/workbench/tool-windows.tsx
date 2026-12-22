/**
 * Tool-window registry for the workbench.html shell.
 *
 * The registry is the single source of truth for which tool windows exist,
 * where they live by default, whether they can be hidden, and how they are
 * presented (icon + label). useToolLayout uses this to seed a fresh profile,
 * to validate persisted state on load, and to restore hidden windows to a
 * sensible slot when the user un-hides them.
 */

import {
  BookOutlined,
  CodeOutlined,
  FileTextOutlined,
  FundViewOutlined,
  ScanOutlined,
  SisternodeOutlined,
  ToolOutlined,
} from '@ant-design/icons';
import { hasCapability } from '@openheaders/core/capabilities';
import { getActiveExtensionWorkspaceSyncMirror } from '@openheaders/ui/context';
import { administrationOffered } from './components/server-admin/administration-offered';
import type { AdministrationReader } from './components/server-admin/administration-reader';
import type { DesktopFeature } from '@openheaders/ui/shared/desktop-teaser';
import type { ToolWindowDef as GenericToolWindowDef } from '@openheaders/ui/shared/dock-layout';
import ActivityFeedIcon from './components/panels/ActivityFeedIcon';
import { ActivityMonitorIcon } from './components/panels/activity-monitor/ActivityMonitorIcon';
import { CommitToolIcon } from './components/panels/git/commit/CommitToolIcon';
import {
  ApiRequestsIcon,
  BranchIcon,
  RequestRulesIcon,
  VariablesIcon,
  WorkflowStatusIcon,
} from '@openheaders/ui/shared/icons';
import { NotificationsIcon } from '@openheaders/ui/shared/notifications';
import type { ToolWindowId } from './types';

export type ToolWindowDef = GenericToolWindowDef<ToolWindowId>;

/**
 * Default slot layout:
 *   - Left pane hosts the authoring surfaces: `http-rules` (core) on
 *     `left-top`, with `api-requests` and `workflows` on `left-bottom`.
 *   - Right pane hosts the inspectors that annotate the active tab:
 *     `right-top` stacks `notifications`, `docs` and `spec-preview`;
 *     `right-bottom` stacks `var-scope` and `variables` (collapsed by
 *     default).
 *
 * `var-scope` is the inspector that shows variables referenced in the
 * active rule + all scopes resolved against current env/workspace/vault
 * state. Surfaced as "Variable Scope" to disambiguate from the
 * "Variables" library — Variables is the catalogue (what exists),
 * Variable Scope is what's actually in scope for the current tab.
 */
export const TOOL_WINDOWS: readonly ToolWindowDef[] = [
  // Administration's nav (the access-foundation epic) — FIRST in
  // left-top so its activity-bar icon sits above the Interceptor. Where
  // the host has a server-admin plane the window is offered to a reader
  // its nav holds a group for — a server's admin, and every member of a
  // shown workspace a server speaks for — so no other rail shows it
  // (affordance honesty — the server re-gates every call regardless). A host
  // with no plane (the extension) keeps the window whole: its nav lists
  // every row, and a server's rows lead to the desktop app one by one.
  // Dormant until opened.
  {
    id: 'server-admin',
    labelKey: 'workbench.toolWindows.serverAdmin',
    icon: <ToolOutlined />,
    core: false,
    defaultSlot: 'left-top',
    openByDefault: false,
  },
  {
    id: 'http-rules',
    labelKey: 'workbench.toolWindows.httpRules',
    icon: <RequestRulesIcon />,
    core: true,
    defaultSlot: 'left-top',
    requiresWorkspace: true,
  },
  // The Commit tool window (S22) — the IDE-style companion Commit tab,
  // directly under the Interceptor in the left activity bar: the
  // checkable changes tree + message box over the workspace-tree
  // binding's working tree. Gated like the Git window (only hosts
  // whose bridge reaches a workspace-tree runtime register
  // `workspaceGit`); dormant until opened.
  {
    id: 'commit',
    labelKey: 'workbench.toolWindows.commit',
    icon: <CommitToolIcon />,
    core: false,
    defaultSlot: 'left-top',
    openByDefault: false,
    requiresCapability: 'workspaceGit',
    requiresWorkspace: true,
    teaserWhenUnavailable: 'commit',
  },
  {
    id: 'api-requests',
    labelKey: 'workbench.toolWindows.apiRequests',
    icon: <ApiRequestsIcon />,
    core: false,
    defaultSlot: 'left-bottom',
    requiresWorkspace: true,
  },
  // A Workflow is the scheduled-refresh variable producer: a request
  // chain + extraction rule. Its output surfaces as a `{{live.X}}`
  // reference in the Scope panel's Live category via a Live Variable
  // binding. First-class left-bottom tab (below `api-requests`) so
  // users see it as a feature rather than a Variables sub-section.
  {
    id: 'workflows',
    labelKey: 'workbench.toolWindows.workflows',
    icon: <SisternodeOutlined />,
    core: false,
    defaultSlot: 'left-bottom',
    requiresWorkspace: true,
  },
  // Registry order within a slot is the slot's tab order on first
  // open. `right-top` runs `notifications`, `docs`, then `spec-preview`;
  // `right-bottom` runs `var-scope` (active by default) then `variables`.
  {
    id: 'notifications',
    labelKey: 'workbench.toolWindows.notifications',
    icon: <NotificationsIcon />,
    // Core: notifications must stay reachable — hiding the tab would
    // silently cut the user off from surfaced problems.
    core: true,
    defaultSlot: 'right-top',
  },
  { id: 'docs', labelKey: 'workbench.toolWindows.docs', icon: <BookOutlined />, core: false, defaultSlot: 'right-top' },
  // The card of the part an open spec's caret is in. It follows the
  // focused spec tab as `var-scope` follows the focused entity, and
  // wears a spec's own mark. On the rail from the start, dormant until
  // opened.
  {
    id: 'spec-preview',
    labelKey: 'workbench.toolWindows.specPreview',
    icon: <FileTextOutlined />,
    core: false,
    defaultSlot: 'right-top',
    openByDefault: false,
    requiresWorkspace: true,
  },
  {
    id: 'var-scope',
    labelKey: 'workbench.toolWindows.varScope',
    icon: <ScanOutlined />,
    core: false,
    defaultSlot: 'right-bottom',
    requiresWorkspace: true,
  },
  {
    id: 'variables',
    labelKey: 'workbench.toolWindows.variables',
    icon: <VariablesIcon />,
    core: false,
    defaultSlot: 'right-bottom',
    requiresWorkspace: true,
  },
  // Bottom dock, left pane: the working surfaces (a shell, the
  // workspace tree's git plane, the live traffic monitor). Bottom dock,
  // right pane: the ambient surfaces (workflow health, activity).
  // The capability-gated windows below
  // declare `teaserWhenUnavailable`, so browser hosts keep their tabs
  // and render the desktop teaser instead of dropping the feature
  // from the dock — discoverability over silence.
  //
  // Integrated terminal — a real pty running the user's shell,
  // supplied by the host through the `terminal` capability. Only pty
  // hosts (the desktop renderer) register it. Dormant until opened,
  // like the other bottom-dock panels.
  {
    id: 'terminal',
    labelKey: 'workbench.toolWindows.terminal',
    icon: <CodeOutlined />,
    core: false,
    defaultSlot: 'bottom-left',
    openByDefault: false,
    requiresCapability: 'terminal',
    teaserWhenUnavailable: 'terminal',
  },
  // The git log/history surface over the workspace-tree verb table
  // (the git-sync plan §9) — commit timeline + per-commit detail for the
  // active workspace's binding. Only hosts whose bridge reaches a
  // workspace-tree runtime register `workspaceGit`. Dormant until
  // opened, like the other bottom-dock panels.
  {
    id: 'git',
    labelKey: 'workbench.toolWindows.git',
    icon: <BranchIcon />,
    core: false,
    defaultSlot: 'bottom-left',
    openByDefault: false,
    requiresCapability: 'workspaceGit',
    requiresWorkspace: true,
    teaserWhenUnavailable: 'git',
  },
  // The unified observability surface (Observability epic): every
  // source's live view in ONE window — connected browser tabs streamed
  // through the daemon spine's telemetry relay, plus the L7 wire
  // capture with its control strip. Gated on `liveNetwork`; the wire
  // source additionally checks `proxyCapture` inside the panel — every
  // host that registers one registers both (the desktop renderer,
  // which runs the spine in-process). Dormant until opened. Sits
  // under the git window in the left pane — a working surface, not an
  // ambient one.
  {
    id: 'traffic-monitor',
    labelKey: 'workbench.toolWindows.trafficMonitor',
    icon: <FundViewOutlined />,
    core: false,
    defaultSlot: 'bottom-left',
    openByDefault: false,
    requiresCapability: 'liveNetwork',
    requiresWorkspace: true,
    teaserWhenUnavailable: 'liveNetwork',
  },
  // Per-workflow circuit-breaker dashboard (state, consecutive
  // failures, openings, next-attempt countdown, manual Retry /
  // Reset-circuit actions).
  {
    id: 'workflow-status',
    labelKey: 'workbench.toolWindows.workflowStatus',
    icon: <WorkflowStatusIcon />,
    core: false,
    defaultSlot: 'bottom-right',
    requiresWorkspace: true,
  },
  // Workspace-wide Activity Feed — inbound mutation log with classifier
  // highlights (sensitive-field rotations, permission-scope expansions,
  // local-edit supersedes). `openByDefault` is false so the panel stays
  // dormant until the user opens it via Shift+Alt+A or the bar icon —
  // discoverability rides the badge instead.
  {
    id: 'activity',
    labelKey: 'workbench.toolWindows.activity',
    tooltipKey: 'workbench.toolWindows.activityTooltip',
    icon: <ActivityFeedIcon />,
    core: false,
    defaultSlot: 'bottom-right',
    openByDefault: false,
    requiresWorkspace: true,
  },
  // What the app is running and what each part costs (the activity
  // monitor plan §7) — the app's own processes with their CPU and
  // memory. A system surface, so no workspace is needed; only hosts
  // with a process plane under them register `activityMonitor`. The
  // tab reads by its name alone — no tooltip key. Dormant until opened.
  {
    id: 'activity-monitor',
    labelKey: 'workbench.toolWindows.activityMonitor',
    icon: <ActivityMonitorIcon />,
    core: false,
    defaultSlot: 'bottom-right',
    openByDefault: false,
    requiresCapability: 'activityMonitor',
    teaserWhenUnavailable: 'activityMonitor',
  },
];

export const TOOL_WINDOW_MAP: Record<ToolWindowId, ToolWindowDef> = TOOL_WINDOWS.reduce(
  (acc, def) => {
    acc[def.id] = def;
    return acc;
  },
  {} as Record<ToolWindowId, ToolWindowDef>,
);

/**
 * Whether this host currently holds ANY workspace, off the shared
 * workspace sync mirror. Pre-hydration reads `true` — a cold boot must
 * never drop (and later re-enter) the workspace surfaces while the
 * mirror's bootstrap snapshot is in flight; the only mount that truly
 * has zero workspaces (the web admin posture) awaits hydration before
 * mounting.
 */
export function hasAnyWorkspace(): boolean {
  const entry = getActiveExtensionWorkspaceSyncMirror().getMirror();
  return entry === null || entry.workspaces.length > 0;
}

/**
 * The registry as THIS host holds it — capability-gated windows drop
 * out when their capability isn't registered, unless they declare
 * `teaserWhenUnavailable` (then the tab stays and the panel body
 * renders the desktop teaser, see `WorkbenchToolWindow`). A layout
 * arranges every one of them, offered now or not. Must be read at mount
 * time, not module scope: hosts install capabilities during boot, after
 * module graphs evaluate.
 */
export function hostToolWindows(): readonly ToolWindowDef[] {
  return TOOL_WINDOWS.filter(
    (def) =>
      !def.requiresCapability || hasCapability(def.requiresCapability) || def.teaserWhenUnavailable !== undefined,
  );
}

/**
 * The windows of {@link hostToolWindows} offered now — the ones the dock
 * draws. A fact of the moment, and it can land after the layout is
 * read: a window that is not offered keeps its place there.
 */
export function offeredToolWindowIds(reader: AdministrationReader): ReadonlySet<ToolWindowId> {
  const anyWorkspace = hasAnyWorkspace();
  const offered = hostToolWindows().filter((def) => {
    // Administration is a per-reader fact on top of a host one: it is
    // offered where its nav holds a group for them — a server's own
    // pages for a reader the admin probe admits, the shown workspace's
    // pages for every member where a server speaks for it. A host with
    // no `serverAdmin` plane always offers it.
    if (def.id === 'server-admin') return administrationOffered(reader);
    // The zero-workspace admin posture: windows whose subject is
    // workspace data have nothing to bind to, teaser or not. A grant
    // syncing down flips the mirror and they are offered again.
    return !def.requiresWorkspace || anyWorkspace;
  });
  return new Set(offered.map((def) => def.id));
}

/** Whether this host renders `def` as a desktop teaser instead of the
 *  real panel — gated, capability absent, teaser declared. */
export function isToolWindowTeased(
  def: ToolWindowDef,
): def is ToolWindowDef & { teaserWhenUnavailable: DesktopFeature } {
  return (
    def.teaserWhenUnavailable !== undefined &&
    def.requiresCapability !== undefined &&
    !hasCapability(def.requiresCapability)
  );
}

/** Lookup map over {@link hostToolWindows} — absent ids read as
 *  `undefined`, which is how the layout normalizer drops them. */
export function hostToolWindowMap(): Record<ToolWindowId, ToolWindowDef> {
  return hostToolWindows().reduce(
    (acc, def) => {
      acc[def.id] = def;
      return acc;
    },
    {} as Record<ToolWindowId, ToolWindowDef>,
  );
}
