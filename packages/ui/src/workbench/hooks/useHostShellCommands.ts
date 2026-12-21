/**
 * useHostShellCommands — what the host's own shell asks of this page:
 * the desktop's native menu items, its Window menu's tab cycling, and a
 * connected browser surface's ask to reveal a companion target. Each
 * routes to the same handler its in-app control uses, so menu, keyboard
 * and page stay behaviourally identical. Hosts without native chrome
 * never emit any of them.
 */

import { hostBridge } from '@openheaders/core/bridge';
import type { CompanionRevealTarget } from '@openheaders/core/protocol';
import type React from 'react';
import { useEffect } from 'react';
import type { ImportExportModalsHandle } from '../components/workspace-export/ImportExportModals';
import { menuCommandIsQuiet } from '../host-menu/menu-command-reach';
import { saveDiagnosticsBundle } from '../settings/diagnostics-bundle';
import { openReportIssueDialog } from '../support';
import { TOOL_WINDOW_MAP } from '../tool-windows';
import type { ToolWindowId } from '../types';
import type { useFocusRegion } from './useFocusRegion';
import type { SettingsTarget } from './useSettingsOpener';
import type { useTabOpeners } from './useTabOpeners';
import type { ToolLayoutApi } from './useToolLayout';

// Companion-reveal targets → this surface's dock tool windows. The
// wire vocabulary names features; both observability features land on
// the unified Traffic Monitor window. `workbench` (bare focus), `mcp`
// and `license` (Settings categories) are handled where the broadcast
// arrives.
const REVEAL_WINDOW_BY_TARGET: Partial<Record<CompanionRevealTarget, ToolWindowId>> = {
  terminal: 'terminal',
  git: 'git',
  commit: 'commit',
  proxy: 'traffic-monitor',
  liveNetwork: 'traffic-monitor',
  activityMonitor: 'activity-monitor',
};

interface UseHostShellCommandsArgs {
  tl: ToolLayoutApi;
  focus: ReturnType<typeof useFocusRegion>;
  /** The zero-workspace admin posture: create and import have nowhere to land. */
  zeroWorkspaces: boolean;
  importExportRef: React.RefObject<ImportExportModalsHandle | null>;
  openSettings: (target?: SettingsTarget) => void;
  closeSettings: () => void;
  openServerAdmin: ReturnType<typeof useTabOpeners>['openServerAdmin'];
  openCreateMenu: () => void;
  openCreateRequestTab: () => void;
  openActivityMonitor: () => void;
  handleCloseActiveTab: () => void;
  handleNextTab: () => void;
  handlePrevTab: () => void;
}

export function useHostShellCommands({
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
}: UseHostShellCommandsArgs): void {
  // Host-shell navigation: the desktop main process broadcasts
  // `openSettings` where it sends a person to a Settings page (the
  // tray's update actions, Help's Keyboard Shortcuts). The menu's own
  // "Settings…" is a menu command, below. Hosts without native chrome
  // never emit it.
  useEffect(() => hostBridge.subscribe('openSettings', (target) => openSettings(target)), [openSettings]);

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

  // Host-shell menu commands (desktop native menu) — each routes to
  // the same handler its in-app chord uses, so menu and keyboard stay
  // behaviorally identical: a command for the page is quiet while a
  // modal dialog is shown, as its chord is.
  useEffect(
    () =>
      hostBridge.subscribe('menuCommand', ({ command }) => {
        if (menuCommandIsQuiet(command)) return;
        // Create/import have no workspace to land in on the
        // zero-workspace admin posture — the gestures go quiet, like
        // their hidden in-app affordances.
        if (command === 'newItem' && !zeroWorkspaces) openCreateMenu();
        else if (command === 'newTab' && !zeroWorkspaces) openCreateRequestTab();
        else if (command === 'import' && !zeroWorkspaces) importExportRef.current?.openImportSource();
        else if (command === 'closeTab') handleCloseActiveTab();
        else if (command === 'openSettings') openSettings();
        else if (command === 'saveDiagnostics') void saveDiagnosticsBundle();
        else if (command === 'reportIssue') openReportIssueDialog('bug');
        else if (command === 'requestFeature') openReportIssueDialog('feature');
        else if (command === 'openActivityMonitor') openActivityMonitor();
      }),
    [
      openCreateMenu,
      openCreateRequestTab,
      handleCloseActiveTab,
      openSettings,
      openActivityMonitor,
      zeroWorkspaces,
      importExportRef,
    ],
  );

  // Host-shell navigation: a connected browser surface asked this app
  // to reveal a companion target (`companionReveal` peer RPC → the
  // main process fronts the window, then broadcasts). The target maps
  // onto this surface's own registries — dock tool windows for the
  // pty / git / observability features, the Settings category for MCP
  // and for License.
  useEffect(
    () =>
      hostBridge.subscribe('revealToolWindow', ({ target }) => {
        if (target === 'mcp') {
          openSettings({ categoryId: 'mcpAccess' });
          return;
        }
        if (target === 'license') {
          openSettings({ categoryId: 'license' });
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
}
