/**
 * useShellReveals — asks made inside the page that the shell answers by
 * bringing something forward: a tool window, a sidebar section,
 * Settings, a spec's tab, or an administration domain's tab. The asker has already
 * parked what it wants shown; the shell only fronts the place.
 */

import { useEffect } from 'react';
import { subscribeGitPanelReveal } from '../data/git-panel-reveal';
import { subscribeNotAcceptedReveal } from '../data/not-accepted-reveal';
import { takeServerAdminLanding } from '../data/server-admin-landing';
import { subscribeServerAdminReveal } from '../data/server-admin-reveal';
import { subscribeSettingsReveal } from '../data/settings-reveal';
import { subscribeSpecOpen } from '../data/spec-open';
import { subscribeSpecPreviewReveal } from '../data/spec-preview-reveal';
import { subscribeSpecsSectionReveal } from '../data/specs-section-reveal';
import { subscribeTerminalReveal } from '../data/terminal-reveal';
import { subscribeTrafficStorageReveal } from '../data/traffic-storage-reveal';
import { subscribeWorkflowStatusReveal } from '../data/workflow-status-reveal';
import type { SettingsTarget } from './useSettingsOpener';
import type { useTabOpeners } from './useTabOpeners';
import type { ToolLayoutApi } from './useToolLayout';
import type { UseWorkbenchSidebarStateApi } from './useWorkbenchSidebarState';

interface UseShellRevealsArgs {
  tl: ToolLayoutApi;
  sidebarState: UseWorkbenchSidebarStateApi;
  openSettings: (target?: SettingsTarget) => void;
  openServerAdmin: ReturnType<typeof useTabOpeners>['openServerAdmin'];
  openSpecEdit: ReturnType<typeof useTabOpeners>['openSpecEdit'];
}

export function useShellReveals({
  tl,
  sidebarState,
  openSettings,
  openServerAdmin,
  openSpecEdit,
}: UseShellRevealsArgs): void {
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

  // A told refusal's Show: front Activity — a hidden one is restored
  // first; the mounted panel takes the parked workspace's list.
  useEffect(
    () =>
      subscribeNotAcceptedReveal(() => {
        if (tl.state.hidden.includes('activity')) tl.restoreWindow('activity');
        tl.activateWindow('activity');
      }),
    [tl],
  );

  // A line run in the terminal from elsewhere (a spec's Lint panel):
  // front the window — a hidden one is restored first; the tab that
  // runs the line is already the registry's active one.
  useEffect(
    () =>
      subscribeTerminalReveal(() => {
        if (tl.state.hidden.includes('terminal')) tl.restoreWindow('terminal');
        tl.activateWindow('terminal');
      }),
    [tl],
  );

  // A spec tab's Preview: front the Spec Preview window — a hidden one
  // is restored first; the window follows the focused spec tab itself.
  useEffect(
    () =>
      subscribeSpecPreviewReveal(() => {
        if (tl.state.hidden.includes('spec-preview')) tl.restoreWindow('spec-preview');
        tl.activateWindow('spec-preview');
      }),
    [tl],
  );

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

  // A spec box's "Open specification": the linked spec's own tab.
  useEffect(() => subscribeSpecOpen((specUid, specName) => openSpecEdit(specUid, specName)), [openSpecEdit]);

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
}
