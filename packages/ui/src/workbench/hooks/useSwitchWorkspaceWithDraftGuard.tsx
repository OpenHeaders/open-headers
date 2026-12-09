/**
 * useSwitchWorkspaceWithDraftGuard — this tab's workspace switch.
 *
 * If any editor tab has unsaved changes, the person confirms before the
 * switch. The switch rebinds THIS tab (the URL follows through
 * `useUrlWorkspaceBindingMirror`); the active workspace is a separate
 * axis, written only when the caller opts in with `makeActive`.
 * Resolves whether the switch was made.
 */

import { getActiveExtensionWorkspaceSyncMirror } from '@openheaders/ui/context';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { EditingScopeViewStateApi } from '@openheaders/ui/shared/editing-scope-view-state';
import type { useWorkspaces } from '@openheaders/ui/shared/hooks/readers/useWorkspaces';
import { instanceLabel } from '@openheaders/ui/shared/host-vocabulary';
import { App as AntApp, theme } from 'antd';
import type React from 'react';
import { useCallback } from 'react';
import { renderWorkspacePrefix } from '../components/workspace/workspace-prefix';
import type { WorkbenchTab } from '../types';
import { readWorkspaceFallThrough, type WorkbenchViewState } from './useToolLayout';

interface UseSwitchWorkspaceWithDraftGuardArgs {
  allTabs: readonly WorkbenchTab[];
  perTab: EditingScopeViewStateApi<WorkbenchViewState>;
  workspacesApi: ReturnType<typeof useWorkspaces>;
}

export type SwitchWorkspace = (targetId: string, opts?: { makeActive?: boolean }) => Promise<boolean>;

export function useSwitchWorkspaceWithDraftGuard({
  allTabs,
  perTab,
  workspacesApi,
}: UseSwitchWorkspaceWithDraftGuardArgs): SwitchWorkspace {
  const { token } = theme.useToken();
  const { modal, message } = AntApp.useApp();
  const t = useT();

  // The dirty tracking already lives on the tabs (set by each editor's
  // `onDirtyChange`), so it is reused here rather than threading a
  // second source of truth.
  return useCallback(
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
}
