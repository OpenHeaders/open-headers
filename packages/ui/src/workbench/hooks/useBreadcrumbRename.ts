/**
 * useBreadcrumbRename — the breadcrumb's rename of what a tab shows.
 *
 * `collection-overview` / `folder-overview` are ONE tab mode shared by
 * the rule, request and template families — the tab's id says the
 * family (as it does for the breadcrumb and the tab body), and the
 * rename goes to that family's context, offered by that family's
 * answer. A saved thing's rename writes at once; a draft's waits for
 * its Save.
 *
 * The rename is handed out only where it is offered.
 */

import type { useEnvironments } from '@openheaders/ui/shared/hooks/readers/useEnvironments';
import type { useLiveVariables } from '@openheaders/ui/shared/hooks/readers/useLiveVariables';
import type { useLiveWorkflows } from '@openheaders/ui/shared/hooks/readers/useLiveWorkflows';
import type { useRequests } from '@openheaders/ui/shared/hooks/readers/useRequests';
import type { useRules } from '@openheaders/ui/shared/hooks/readers/useRules';
import { applyMockUpdate } from '@openheaders/ui/shared/sync/mock-write-client';
import { applySpecUpdate } from '@openheaders/ui/shared/sync/spec-write-client';
import { useCallback } from 'react';
import { breadcrumbRenameOffered } from '../components/shell/breadcrumb-rename';
import type { RenameOffers } from '../offers/editor-offers';
import type { WorkbenchTab } from '../types';
import { unsavedRequestAs } from '../unsaved-request';
import { containerTabFamily } from './tab-openers/container-tab';
import type { useEditorGroups } from './useEditorGroups';

type RulesApi = ReturnType<typeof useRules>;

interface UseBreadcrumbRenameArgs
  extends Pick<
    RulesApi,
    | 'renameLocalCollection'
    | 'renameLocalFolder'
    | 'renameTemplateCollection'
    | 'renameTemplateFolder'
    | 'updateLocalRule'
  > {
  requestsApi: ReturnType<typeof useRequests>;
  envApi: ReturnType<typeof useEnvironments>;
  liveVarsApi: ReturnType<typeof useLiveVariables>;
  liveWorkflowsApi: ReturnType<typeof useLiveWorkflows>;
  /** The breadcrumb's rename, by the kind of saved thing a tab shows. */
  renameOffers: RenameOffers;
  editingScopeWorkspaceId: string | null;
  updateTab: ReturnType<typeof useEditorGroups>['updateTab'];
  setPendingRenameTabId: (tabId: string | null) => void;
}

/** The rename of the thing `tab` shows, or nothing where it is not offered. */
export type BreadcrumbRenameOf = (tab: WorkbenchTab | undefined) => ((newName: string) => void) | undefined;

export function useBreadcrumbRename({
  renameLocalCollection,
  renameLocalFolder,
  renameTemplateCollection,
  renameTemplateFolder,
  updateLocalRule,
  requestsApi,
  envApi,
  liveVarsApi,
  liveWorkflowsApi,
  renameOffers,
  editingScopeWorkspaceId,
  updateTab,
  setPendingRenameTabId,
}: UseBreadcrumbRenameArgs): BreadcrumbRenameOf {
  const handleBreadcrumbRenameFor = useCallback(
    (tab: WorkbenchTab, newName: string) => {
      if (tab.unsavedRequest !== undefined) {
        // No collection holds the request yet: the name is the tab's
        // own until Save, on the label and on the request it holds.
        updateTab(tab.id, { label: newName, unsavedRequest: unsavedRequestAs(tab.unsavedRequest, newName) });
      } else if (tab.mode === 'collection-overview' && tab.entityId) {
        const family = containerTabFamily(tab.id);
        if (family === 'request') void requestsApi.renameCollection(tab.entityId, newName);
        else if (family === 'template') void renameTemplateCollection(tab.entityId, newName);
        else void renameLocalCollection(tab.entityId, newName);
        updateTab(tab.id, { label: newName });
      } else if (tab.mode === 'folder-overview' && tab.entityId) {
        const family = containerTabFamily(tab.id);
        if (family === 'request') void requestsApi.renameFolder(tab.entityId, newName);
        else if (family === 'template') void renameTemplateFolder(tab.entityId, newName);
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

  return (tab) =>
    tab && breadcrumbRenameOffered(tab, renameOffers)
      ? (newName: string) => handleBreadcrumbRenameFor(tab, newName)
      : undefined;
}
