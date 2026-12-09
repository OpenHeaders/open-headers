/**
 * Live-family tab openers — the Live Variables list page, variable /
 * workflow edit tabs, and their unsaved-draft create paths.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { useCallback } from 'react';
import type { WorkflowSeedStep } from '../../types';
import type { TabOpenerContext, UseTabOpenersApi } from './shared';

export type LiveOpeners = Pick<
  UseTabOpenersApi,
  | 'openLiveVariables'
  | 'openLiveVariableEdit'
  | 'openLiveWorkflowEdit'
  | 'openCreateLiveVariable'
  | 'openCreateLiveWorkflow'
>;

export interface UseLiveOpenersOptions {
  /** Whether the person may make a workflow, and a live variable. Where
   *  not, the road to that new tab goes quiet: its Save would write
   *  nothing. */
  mayCreateWorkflow: boolean;
  mayCreateLiveVariable: boolean;
}

export function useLiveOpeners(
  { mayCreateWorkflow, mayCreateLiveVariable }: UseLiveOpenersOptions,
  { allTabs, addTab, switchTab, setPendingRenameTabId }: TabOpenerContext,
): LiveOpeners {
  const t = useT();
  const openLiveVariables = useCallback(() => {
    const id = 'live-vars';
    if (allTabs.some((tab) => tab.id === id)) {
      switchTab(id);
      return;
    }
    addTab({
      id,
      label: t('workbench.shell.breadcrumbs.liveVariables'),
      ruleType: '',
      dirty: false,
      mode: 'live-vars',
    });
  }, [allTabs, addTab, switchTab, t]);

  const openLiveVariableEdit = useCallback(
    (uid: string, name: string) => {
      const id = `live-var-${uid}`;
      if (allTabs.some((t) => t.id === id)) {
        switchTab(id);
        return;
      }
      addTab({
        id,
        label: name,
        ruleType: '',
        dirty: false,
        mode: 'live-variable-edit',
        liveVariableUid: uid,
      });
    },
    [allTabs, addTab, switchTab],
  );

  const openLiveWorkflowEdit = useCallback(
    (uid: string, name: string, seedSteps?: WorkflowSeedStep[]) => {
      const id = `live-wf-${uid}`;
      if (allTabs.some((t) => t.id === id)) {
        switchTab(id);
        return;
      }
      addTab({
        id,
        label: name,
        ruleType: '',
        dirty: seedSteps !== undefined && seedSteps.length > 0,
        mode: 'live-workflow-edit',
        liveWorkflowUid: uid,
        liveWorkflowSeedSteps: seedSteps,
      });
    },
    [allTabs, addTab, switchTab],
  );

  const openCreateLiveVariable = useCallback(() => {
    if (!mayCreateLiveVariable) return;
    // Draft ids are timestamp-keyed so multiple new-LV tabs can
    // coexist — same pattern as `openCreateRequestTab`.
    const tabId = `live-var-create-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    addTab({
      id: tabId,
      label: t('workbench.shell.tabLabel.newLiveVariable'),
      ruleType: '',
      dirty: true,
      mode: 'live-variable-create',
    });
    setPendingRenameTabId(tabId);
  }, [mayCreateLiveVariable, addTab, setPendingRenameTabId, t]);

  const openCreateLiveWorkflow = useCallback(
    (context?: { seedSteps?: WorkflowSeedStep[]; name?: string }) => {
      if (!mayCreateWorkflow) return;
      // Pick a unique draft name so multiple "New Workflow" drafts can
      // coexist. Name drafts with a leading base + (2)/(3)/… suffix —
      // same approach as `openCreateRequestTab`. Seeding surfaces may
      // pre-name the draft after the source container. Only workflow
      // tabs count as collisions: a container-named seed must not get
      // suffixed just because that container's own overview tab is open.
      const baseName = context?.name?.trim() || t('workbench.shell.tabLabel.newWorkflow');
      const existingNames = new Set<string>();
      for (const tab of allTabs) {
        if (tab.mode === 'live-workflow-create' || tab.mode === 'live-workflow-edit') existingNames.add(tab.label);
      }
      let draftName = baseName;
      let counter = 2;
      while (existingNames.has(draftName)) {
        draftName = `${baseName} (${counter++})`;
      }

      const tabId = `live-wf-create-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      addTab({
        id: tabId,
        label: draftName,
        ruleType: '',
        dirty: true,
        mode: 'live-workflow-create',
        draftName,
        liveWorkflowSeedSteps: context?.seedSteps,
      });
      setPendingRenameTabId(tabId);
    },
    [mayCreateWorkflow, allTabs, addTab, setPendingRenameTabId, t],
  );

  return {
    openLiveVariables,
    openLiveVariableEdit,
    openLiveWorkflowEdit,
    openCreateLiveVariable,
    openCreateLiveWorkflow,
  };
}
