/**
 * WorkbenchTabBody — the per-tab body dispatcher. Each editor group
 * leaf mounts one of these per tab (via `EditorGroupRenderer`'s
 * `renderTabBody` render prop); the `tab.mode` switch picks the editor
 * or overview to mount and threads the openers, editor-registration
 * callbacks, and save-draft flows down to it.
 *
 * Pure presentation glue: every input arrives as a prop so the shell
 * (`WorkbenchContent`) stays the single owner of the openers, the
 * registration refs, and the workspace/data slices. The branch order
 * mirrors the `tab.mode` union — leave it alone; the first matching
 * guard wins.
 */

import type { ExtensionRuleType, LiveWorkflow } from '@openheaders/core/types';
import type React from 'react';
import { lazy, memo, Suspense } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { UseWorkspacesApi } from '@openheaders/ui/shared/hooks/readers/useWorkspaces';
import ServerAdminTab from '../server-admin/ServerAdminTab';
import EnvironmentEditor from '../variables/EnvironmentEditor';
import LiveVariablesEditor from '../variables/LiveVariablesEditor';
import LiveVariableEditor from '../live/LiveVariableEditor';
import LiveWorkflowEditor from '../live/LiveWorkflowEditor';
import MockEditorTab from '../mock/MockEditorTab';
import type { StepRequestOpeners } from '../live/step-facts';
import { EditorSizesProvider } from '../editor-sizes';
import GraphqlRequestEditorTab from '../graphql-request-editor/GraphqlRequestEditorTab';
import GrpcRequestEditorTab from '../grpc-request-editor/GrpcRequestEditorTab';
import MqttRequestEditorTab from '../mqtt-request-editor/MqttRequestEditorTab';
import WebSocketRequestEditorTab from '../websocket-request-editor/WebSocketRequestEditorTab';
import RequestContainerEditor from '../request-container/RequestContainerEditor';
import RequestEditor from '../request-editor/RequestEditor';
import GrpcResponseExampleView from '../grpc-response-example/GrpcResponseExampleView';
import WsResponseExampleView from '../ws-response-example/WsResponseExampleView';
import MqttResponseExampleView from '../mqtt-response-example/MqttResponseExampleView';
import ResponseExampleView from '../response-example/ResponseExampleView';
import RuleEditor from '../rule/RuleEditor';
import RuleContainerEditor from '../rule-container/RuleContainerEditor';
// Lazy: pulls the panel-package network detail — browser workbenches
// that never register `proxyCapture` don't fetch the chunk (mirrors
// `WorkbenchToolWindow`'s ProxyCapturePanel).
const ProxyRequestInspectTab = lazy(() => import('../panels/ProxyRequestInspectTab'));
const LiveNetworkRequestInspectTab = lazy(() => import('../panels/LiveNetworkRequestInspectTab'));
const SessionReplayRequestInspectTab = lazy(() => import('../panels/SessionReplayRequestInspectTab'));
const LiveStorageDocInspectTab = lazy(() => import('../panels/LiveStorageDocInspectTab'));
// Lazy as the git panes are: the diff viewer's editors load with the first diff shown.
const GitDiffTab = lazy(() => import('../panels/git/diff/GitDiffTab'));
import SpecEditorTab from '../specs/SpecEditorTab';
import RulesFileTab from '../specs/rules-file/RulesFileTab';
import TemplateEditor from '../template/TemplateEditor';
import TemplateContainerEditor, {
  type TemplateContainerOverviewActions,
} from '../template-container/TemplateContainerEditor';
import PackageLibrary from '../script-packages/PackageLibrary';
import VaultEditor from '../variables/VaultEditor';
import WhatsNewTab from '../whats-new/WhatsNewTab';
import WorkspaceManager from '../workspace/WorkspaceManager';
import WorkspaceVariablesEditor from '../variables/WorkspaceVariablesEditor';
import { containerTabFamily } from '../../hooks/tab-openers/container-tab';
import type { EditorRegistrations } from '../../hooks/useEditorRegistrations';
import type { OpenBeside } from '../../hooks/use-open-beside';
import type { UseEditorGroupsApi } from '../../hooks/useEditorGroups';
import type { SaveRequestFlowApi } from '../../hooks/useSaveRequestFlow';
import type { SaveRuleFlowApi } from '../../hooks/useSaveRuleFlow';
import type { SaveUnsavedRequestFlowApi } from '../../hooks/useSaveUnsavedRequestFlow';
import type { UseTabOpenersApi } from '../../hooks/useTabOpeners';
import type { CreateOffers } from '../../offers/create-offers';
import type { EditorOffers } from '../../offers/editor-offers';
import { SettingsTab } from '../../settings/ui';
import type { RequestContainerSection, WorkbenchTab } from '../../types';
import { liveVariablesPageActions } from './live-variables-page-actions';
import { requestOverviewActions, ruleOverviewActions } from './overview-actions';

interface WorkbenchTabBodyProps {
  tab: WorkbenchTab;

  // Editor mounting glue (useEditorRegistrations).
  handleSaved: EditorRegistrations['handleSaved'];
  handleDirtyChange: EditorRegistrations['handleDirtyChange'];
  registerSaveRef: EditorRegistrations['registerSaveRef'];
  registerRuleDuplicateRef: EditorRegistrations['registerRuleDuplicateRef'];
  registerRequestDuplicateRef: EditorRegistrations['registerRequestDuplicateRef'];

  // Tab openers (useTabOpeners).
  openEditTab: UseTabOpenersApi['openEditTab'];
  openCreateTab: UseTabOpenersApi['openCreateTab'];
  openFolderOverview: UseTabOpenersApi['openFolderOverview'];
  openRequestFolderOverview: UseTabOpenersApi['openRequestFolderOverview'];
  openTemplateFolderOverview: UseTabOpenersApi['openTemplateFolderOverview'];
  openCreateRequestTab: UseTabOpenersApi['openCreateRequestTab'];
  openCreateGrpcRequestTab: UseTabOpenersApi['openCreateGrpcRequestTab'];
  openCreateWebSocketRequestTab: UseTabOpenersApi['openCreateWebSocketRequestTab'];
  openCreateMqttRequestTab: UseTabOpenersApi['openCreateMqttRequestTab'];
  openCreateGraphqlRequestTab: UseTabOpenersApi['openCreateGraphqlRequestTab'];
  /** A container editor's section changed — recorded on the tab so a
   *  reopen lands where the user left. */
  setContainerSection: (tabId: string, section: RequestContainerSection) => void;
  /** A mock's tab showed another route — recorded on the tab, as a
   *  container's section is. */
  setMockRoute: (tabId: string, routeUid: string) => void;
  openRequestEditTab: UseTabOpenersApi['openRequestEditTab'];
  openTemplateEditTab: UseTabOpenersApi['openTemplateEditTab'];
  openLiveWorkflowEdit: UseTabOpenersApi['openLiveWorkflowEdit'];
  openLiveVariableEdit: UseTabOpenersApi['openLiveVariableEdit'];
  openCreateLiveVariable: UseTabOpenersApi['openCreateLiveVariable'];
  openCreateLiveWorkflow: UseTabOpenersApi['openCreateLiveWorkflow'];
  openScriptPackages: UseTabOpenersApi['openScriptPackages'];
  openDuplicateRequestScratch: UseTabOpenersApi['openDuplicateRequestScratch'];
  openResponseExampleTab: UseTabOpenersApi['openResponseExampleTab'];
  openGrpcResponseExampleTab: UseTabOpenersApi['openGrpcResponseExampleTab'];
  openWsResponseExampleTab: UseTabOpenersApi['openWsResponseExampleTab'];
  openMqttResponseExampleTab: UseTabOpenersApi['openMqttResponseExampleTab'];
  openGrpcRequestEditTab: UseTabOpenersApi['openGrpcRequestEditTab'];
  openWebSocketRequestEditTab: UseTabOpenersApi['openWebSocketRequestEditTab'];
  openMqttRequestEditTab: UseTabOpenersApi['openMqttRequestEditTab'];
  openGraphqlRequestEditTab: UseTabOpenersApi['openGraphqlRequestEditTab'];
  openMockEdit: UseTabOpenersApi['openMockEdit'];
  openRequestCollectionAuth: UseTabOpenersApi['openRequestCollectionAuth'];
  openRequestFolderAuth: UseTabOpenersApi['openRequestFolderAuth'];
  openRequestCollectionSettings: UseTabOpenersApi['openRequestCollectionSettings'];
  openRequestFolderSettings: UseTabOpenersApi['openRequestFolderSettings'];
  openRequestCollectionScripts: UseTabOpenersApi['openRequestCollectionScripts'];
  openRequestFolderScripts: UseTabOpenersApi['openRequestFolderScripts'];
  /** Runs an opener and stands the tab it shows beside this one. */
  openBeside: OpenBeside;
  /** What the person may make in the shown workspace — a page offers its own Add or New by it. */
  createOffers: CreateOffers;
  /** What a tab carries beyond its Save for the person: the controls of an editor that write at once. */
  editorOffers: EditorOffers;

  // Shell-local handlers and slices.
  handleSwitchWorkspace: (targetId: string, opts?: { makeActive?: boolean }) => void;
  onRuleSaveDraft: SaveRuleFlowApi['handleSaveDraft'];
  onRequestSaveDraft: SaveRequestFlowApi['handleSaveDraft'];
  /** Save on a request of another kind that no collection holds yet. */
  onUnsavedRequestSave: SaveUnsavedRequestFlowApi['handleSave'];
  /** The workspace holds a tab's request now — the tab lets go of its own. */
  clearUnsavedRequest: (tabId: string) => void;
  replaceTab: UseEditorGroupsApi['replaceTab'];
  workspacesApi: UseWorkspacesApi;
  editingScopeWorkspaceId: string | null;

  liveWorkflows: LiveWorkflow[];
  /** Rules naming a variable that resolves to nothing — a rule container's Overview says so, as the sidebar does. */
  unresolvableRuleUids: ReadonlySet<string>;
}

const WorkbenchTabBody: React.FC<WorkbenchTabBodyProps> = ({
  tab,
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
  openCreateRequestTab,
  openCreateGrpcRequestTab,
  openCreateWebSocketRequestTab,
  openCreateMqttRequestTab,
  openCreateGraphqlRequestTab,
  setContainerSection,
  setMockRoute,
  openRequestEditTab,
  openTemplateEditTab,
  openLiveWorkflowEdit,
  openLiveVariableEdit,
  openCreateLiveVariable,
  openCreateLiveWorkflow,
  openScriptPackages,
  openDuplicateRequestScratch,
  openResponseExampleTab,
  openGrpcResponseExampleTab,
  openWsResponseExampleTab,
  openMqttResponseExampleTab,
  openGrpcRequestEditTab,
  openWebSocketRequestEditTab,
  openMqttRequestEditTab,
  openGraphqlRequestEditTab,
  openMockEdit,
  openRequestCollectionAuth,
  openRequestFolderAuth,
  openRequestCollectionSettings,
  openRequestFolderSettings,
  openRequestCollectionScripts,
  openRequestFolderScripts,
  openBeside,
  createOffers,
  editorOffers,
  handleSwitchWorkspace,
  onRuleSaveDraft,
  onRequestSaveDraft,
  onUnsavedRequestSave,
  clearUnsavedRequest,
  replaceTab,
  workspacesApi,
  editingScopeWorkspaceId,
  liveWorkflows,
  unresolvableRuleUids,
}) => {
  const t = useT();
  // The Auth tabs' "Edit in …" opener under Inherit — dispatches to
  // the container-section opener by the supplying level.
  const openContainerAuth = (kind: 'collection' | 'folder', uid: string, name: string) =>
    kind === 'collection' ? openRequestCollectionAuth(uid, name) : openRequestFolderAuth(uid, name);
  // The Scripts tab's "Runs after …" level links — the same dispatch
  // onto the container's Scripts section.
  const openContainerScripts = (kind: 'collection' | 'folder', uid: string, name: string) =>
    kind === 'collection' ? openRequestCollectionScripts(uid, name) : openRequestFolderScripts(uid, name);
  // The Settings rows' "Inherited from … · Edit in parent" line — the
  // same dispatch onto the container's Settings section.
  const openContainerSettings = (kind: 'collection' | 'folder', uid: string, name: string) =>
    kind === 'collection' ? openRequestCollectionSettings(uid, name) : openRequestFolderSettings(uid, name);
  // A workflow's "Open request" — the request's own tab, in the group
  // beside the workflow's.
  const requestOpenersBeside: StepRequestOpeners = {
    http: (uid, name, method) => openBeside(tab.id, () => openRequestEditTab(uid, name, method)),
    graphql: (uid, name) => openBeside(tab.id, () => openGraphqlRequestEditTab(uid, name)),
    mqtt: (uid, name) => openBeside(tab.id, () => openMqttRequestEditTab(uid, name)),
  };
  // A rule container's Overview — what its rows open, and its Add Rule where a rule may be made.
  const ruleOverview = ruleOverviewActions({ openEditTab, openCreateTab, openFolderOverview }, createOffers);
  // A request container's Overview — its rows, and its Add Request by the same rule.
  const requestOverview = requestOverviewActions(
    {
      openRequestEditTab,
      openGrpcRequestEditTab,
      openWebSocketRequestEditTab,
      openMqttRequestEditTab,
      openGraphqlRequestEditTab,
      openCreateRequestTab,
      openCreateGrpcRequestTab,
      openCreateWebSocketRequestTab,
      openCreateMqttRequestTab,
      openCreateGraphqlRequestTab,
      openRequestFolderOverview,
      openCreateLiveWorkflow,
    },
    createOffers,
  );
  // A template container's Overview — what its rows open.
  const templateOverview: TemplateContainerOverviewActions = {
    onSelectTemplate: openTemplateEditTab,
    onOpenFolderOverview: openTemplateFolderOverview,
  };
  if (tab.mode === 'edit' && tab.ruleUid) {
    return (
      <RuleEditor
        ruleUid={tab.ruleUid}
        tabId={tab.id}
        initialTemplateKey={tab.templateKey}
        initialDraft={tab.initialDraft}
        maySwitch={editorOffers.rule.switchOnOff}
        maySaveAsTemplate={editorOffers.rule.saveAsTemplate}
        mayRestore={editorOffers.rule.restore}
        onSaved={(uid) => handleSaved(tab.id, uid)}
        onDirtyChange={(dirty) => handleDirtyChange(tab.id, dirty)}
        registerSaveRef={(saveFn) => registerSaveRef(tab.id, saveFn)}
        registerDuplicateRef={(fn) => registerRuleDuplicateRef(tab.id, fn)}
      />
    );
  }
  if (tab.mode === 'collection-overview' && tab.entityId) {
    // One tab mode for the three trees: the tab's id says whose editor
    // to mount, and that editor says so while its tree has no such
    // collection yet.
    const family = containerTabFamily(tab.id);
    if (family === 'request') {
      return (
        <RequestContainerEditor
          kind="collection"
          entityUid={tab.entityId}
          section={tab.containerSection}
          onSectionChange={(section) => setContainerSection(tab.id, section)}
          overview={requestOverview}
          onOpenPackageLibrary={openScriptPackages}
          onDirtyChange={(dirty) => handleDirtyChange(tab.id, dirty)}
          registerSaveRef={(saveFn) => registerSaveRef(tab.id, saveFn)}
          onOpenContainerAuth={openContainerAuth}
          onOpenContainerSettings={openContainerSettings}
        />
      );
    }
    if (family === 'template') {
      return (
        <TemplateContainerEditor
          kind="collection"
          entityUid={tab.entityId}
          section={tab.containerSection}
          onSectionChange={(section) => setContainerSection(tab.id, section)}
          overview={templateOverview}
          onDirtyChange={(dirty) => handleDirtyChange(tab.id, dirty)}
          registerSaveRef={(saveFn) => registerSaveRef(tab.id, saveFn)}
        />
      );
    }
    return (
      <RuleContainerEditor
        kind="collection"
        entityUid={tab.entityId}
        section={tab.containerSection}
        onSectionChange={(section) => setContainerSection(tab.id, section)}
        unresolvableRuleUids={unresolvableRuleUids}
        overview={ruleOverview}
        mayPause={editorOffers.ruleContainer.pause}
        onDirtyChange={(dirty) => handleDirtyChange(tab.id, dirty)}
        registerSaveRef={(saveFn) => registerSaveRef(tab.id, saveFn)}
      />
    );
  }
  if (tab.mode === 'folder-overview' && tab.entityId) {
    // As a collection's tab: the editor by the tab's id.
    const family = containerTabFamily(tab.id);
    if (family === 'request') {
      return (
        <RequestContainerEditor
          kind="folder"
          entityUid={tab.entityId}
          section={tab.containerSection}
          onSectionChange={(section) => setContainerSection(tab.id, section)}
          overview={requestOverview}
          onOpenPackageLibrary={openScriptPackages}
          onDirtyChange={(dirty) => handleDirtyChange(tab.id, dirty)}
          registerSaveRef={(saveFn) => registerSaveRef(tab.id, saveFn)}
          onOpenContainerAuth={openContainerAuth}
          onOpenContainerSettings={openContainerSettings}
        />
      );
    }
    if (family === 'template') {
      return <TemplateContainerEditor kind="folder" entityUid={tab.entityId} overview={templateOverview} />;
    }
    return (
      <RuleContainerEditor
        kind="folder"
        entityUid={tab.entityId}
        unresolvableRuleUids={unresolvableRuleUids}
        overview={ruleOverview}
        mayPause={editorOffers.ruleContainer.pause}
      />
    );
  }
  if (tab.mode === 'template-edit' && tab.templateUid) {
    return (
      <TemplateEditor
        templateUid={tab.templateUid}
        onDirtyChange={(dirty) => handleDirtyChange(tab.id, dirty)}
        registerSaveRef={(saveFn) => registerSaveRef(tab.id, saveFn)}
      />
    );
  }
  if (tab.mode === 'settings') {
    return <SettingsTab initialSettingKey={tab.settingsInitialKey} initialCategoryId={tab.settingsInitialCategory} />;
  }
  if (tab.mode === 'whats-new') {
    return <WhatsNewTab />;
  }
  if (tab.mode === 'workspace-manager') {
    return (
      <WorkspaceManager api={workspacesApi} activeWorkspaceId={editingScopeWorkspaceId} onSwitch={handleSwitchWorkspace} />
    );
  }
  if (tab.mode === 'server-admin') {
    return (
      <ServerAdminTab
        section={tab.serverAdminSection ?? 'users'}
        onDirtyChange={(dirty) => handleDirtyChange(tab.id, dirty)}
        registerSaveRef={(saveFn) => registerSaveRef(tab.id, saveFn)}
      />
    );
  }
  if (tab.mode === 'proxy-request-inspect' && tab.proxyRequestId) {
    return (
      <Suspense fallback={null}>
        <ProxyRequestInspectTab requestId={tab.proxyRequestId} />
      </Suspense>
    );
  }
  if (
    tab.mode === 'live-network-request-inspect' &&
    tab.liveNetworkRequestId &&
    tab.liveNetworkNodeId &&
    tab.liveNetworkTabId !== undefined
  ) {
    return (
      <Suspense fallback={null}>
        <LiveNetworkRequestInspectTab
          nodeId={tab.liveNetworkNodeId}
          tabId={tab.liveNetworkTabId}
          requestId={tab.liveNetworkRequestId}
        />
      </Suspense>
    );
  }
  if (
    tab.mode === 'session-replay-request-inspect' &&
    tab.sessionReplayId &&
    tab.sessionReplayTabId !== undefined &&
    tab.sessionReplayRequestId
  ) {
    return (
      <Suspense fallback={null}>
        <SessionReplayRequestInspectTab
          sessionId={tab.sessionReplayId}
          partitionTabId={tab.sessionReplayTabId}
          requestId={tab.sessionReplayRequestId}
        />
      </Suspense>
    );
  }
  if (
    tab.mode === 'live-storage-doc-inspect' &&
    tab.liveStorageDoc &&
    tab.liveStorageNodeId &&
    tab.liveStorageTabId !== undefined
  ) {
    return (
      <Suspense fallback={null}>
        <LiveStorageDocInspectTab
          nodeId={tab.liveStorageNodeId}
          tabId={tab.liveStorageTabId}
          doc={tab.liveStorageDoc}
          onDirtyChange={(dirty) => handleDirtyChange(tab.id, dirty)}
          registerSave={(saveFn) => registerSaveRef(tab.id, saveFn ? () => void saveFn() : () => {})}
        />
      </Suspense>
    );
  }
  if (tab.mode === 'git-diff' && tab.gitDiff) {
    return (
      <Suspense fallback={null}>
        <GitDiffTab source={tab.gitDiff} label={tab.label} />
      </Suspense>
    );
  }
  if (tab.mode === 'env-edit' && tab.environmentUid) {
    return (
      <EnvironmentEditor
        environmentUid={tab.environmentUid}
        onDirtyChange={(dirty) => handleDirtyChange(tab.id, dirty)}
        registerSaveRef={(saveFn) => registerSaveRef(tab.id, saveFn)}
      />
    );
  }
  if (tab.mode === 'spec-edit' && tab.specUid) {
    return (
      <SpecEditorTab
        specUid={tab.specUid}
        workspaceId={editingScopeWorkspaceId}
        onDirtyChange={(dirty) => handleDirtyChange(tab.id, dirty)}
        registerSaveRef={(saveFn) => registerSaveRef(tab.id, saveFn)}
        mayGenerateCollection={editorOffers.spec.generateCollection}
        mayUpdateCollection={editorOffers.spec.updateCollection}
        onOpenMock={openMockEdit}
      />
    );
  }
  if (tab.mode === 'rules-file') {
    return (
      <RulesFileTab
        workspaceId={editingScopeWorkspaceId}
        onDirtyChange={(dirty) => handleDirtyChange(tab.id, dirty)}
        registerSaveRef={(saveFn) => registerSaveRef(tab.id, saveFn)}
      />
    );
  }
  if (tab.mode === 'mock-edit' && tab.mockUid) {
    return (
      <MockEditorTab
        mockUid={tab.mockUid}
        workspaceId={editingScopeWorkspaceId}
        routeUid={tab.mockRouteUid}
        onSelectRoute={(routeUid) => setMockRoute(tab.id, routeUid)}
        onOpenRequest={openDuplicateRequestScratch}
        serverRunOffers={editorOffers.mockAtServer}
        onDirtyChange={(dirty) => handleDirtyChange(tab.id, dirty)}
        registerSaveRef={(saveFn) => registerSaveRef(tab.id, saveFn)}
      />
    );
  }
  if (tab.mode === 'workspace-vars') {
    return (
      <WorkspaceVariablesEditor
        onDirtyChange={(dirty) => handleDirtyChange(tab.id, dirty)}
        registerSaveRef={(saveFn) => registerSaveRef(tab.id, saveFn)}
      />
    );
  }
  if (tab.mode === 'vault') {
    return (
      <VaultEditor
        onDirtyChange={(dirty) => handleDirtyChange(tab.id, dirty)}
        registerSaveRef={(saveFn) => registerSaveRef(tab.id, saveFn)}
      />
    );
  }
  if (tab.mode === 'script-packages') {
    return (
      <PackageLibrary
        workspaceId={editingScopeWorkspaceId}
        onDirtyChange={(dirty) => handleDirtyChange(tab.id, dirty)}
        registerSaveRef={(saveFn) => registerSaveRef(tab.id, saveFn)}
        mayCreate={createOffers.scriptPackage}
        mayDelete={editorOffers.packageLibrary.delete}
      />
    );
  }
  if (tab.mode === 'live-vars') {
    return (
      <LiveVariablesEditor
        {...liveVariablesPageActions(
          { openLiveWorkflowEdit, openLiveVariableEdit, openCreateLiveVariable },
          createOffers,
        )}
        mayDelete={editorOffers.liveVariables.delete}
        mayRefresh={editorOffers.liveVariables.refresh}
      />
    );
  }
  if (tab.mode === 'request-edit' && tab.requestUid) {
    return (
      <EditorSizesProvider step="compact">
        <RequestEditor
          mode="request-edit"
          requestUid={tab.requestUid}
          workspaceId={editingScopeWorkspaceId}
          onOpenPackageLibrary={openScriptPackages}
          onOpenResponseExample={openResponseExampleTab}
          onOpenGraphqlRequest={openGraphqlRequestEditTab}
          onOpenMock={openMockEdit}
          onOpenContainerAuth={openContainerAuth}
          onOpenContainerScripts={openContainerScripts}
          onOpenContainerSettings={openContainerSettings}
          mayConvertToGraphql={editorOffers.request.convertToGraphql}
          mayCreateWorkflow={createOffers.workflow}
          mayCreateSpec={createOffers.spec}
          maySaveResponse={editorOffers.request.saveResponse}
          maySendAtServer={editorOffers.request.sendAtServer}
          onDirtyChange={(dirty) => handleDirtyChange(tab.id, dirty)}
          registerSaveRef={(saveFn) => registerSaveRef(tab.id, saveFn)}
          registerDuplicateRef={(fn) => registerRequestDuplicateRef(tab.id, fn)}
          onExtractToWorkflow={(target, seedStep) => {
            if (target === 'new') {
              openCreateLiveWorkflow({ seedSteps: [seedStep] });
              return;
            }
            const wf = liveWorkflows.find((w) => w.uid === target.workflowUid);
            openLiveWorkflowEdit(target.workflowUid, wf?.name ?? t('workbench.shell.fallback.workflow'), [seedStep]);
          }}
        />
      </EditorSizesProvider>
    );
  }
  if (tab.mode === 'grpc-edit' && tab.grpcRequestUid) {
    return (
      <EditorSizesProvider step="compact">
        <GrpcRequestEditorTab
          grpcRequestUid={tab.grpcRequestUid}
          {...(tab.unsavedRequest?.kind === 'grpc' ? { unsavedRequest: tab.unsavedRequest.request } : {})}
          onSaveUnsaved={(request) => onUnsavedRequestSave(tab.id, { kind: 'grpc', request })}
          onSaved={() => clearUnsavedRequest(tab.id)}
          workspaceId={editingScopeWorkspaceId}
          onOpenGrpcResponseExample={openGrpcResponseExampleTab}
          onOpenContainerAuth={openContainerAuth}
          onOpenContainerScripts={openContainerScripts}
          onOpenContainerSettings={openContainerSettings}
          onOpenPackageLibrary={openScriptPackages}
          mayImportSpec={createOffers.spec}
          mayGenerateCollection={createOffers.requestCollection}
          onOpenGrpcRequest={openGrpcRequestEditTab}
          maySaveResponse={editorOffers.request.saveResponse}
          maySendAtServer={editorOffers.request.sendAtServer}
          onDirtyChange={(dirty) => handleDirtyChange(tab.id, dirty)}
          registerSaveRef={(saveFn) => registerSaveRef(tab.id, saveFn)}
        />
      </EditorSizesProvider>
    );
  }
  if (tab.mode === 'websocket-edit' && tab.websocketRequestUid) {
    return (
      <EditorSizesProvider step="compact">
        <WebSocketRequestEditorTab
          websocketRequestUid={tab.websocketRequestUid}
          {...(tab.unsavedRequest?.kind === 'websocket' ? { unsavedRequest: tab.unsavedRequest.request } : {})}
          onSaveUnsaved={(request) => onUnsavedRequestSave(tab.id, { kind: 'websocket', request })}
          onSaved={() => clearUnsavedRequest(tab.id)}
          workspaceId={editingScopeWorkspaceId}
          onOpenWsResponseExample={openWsResponseExampleTab}
          onOpenContainerAuth={openContainerAuth}
          onOpenContainerScripts={openContainerScripts}
          onOpenContainerSettings={openContainerSettings}
          onOpenPackageLibrary={openScriptPackages}
          mayCreateSpec={createOffers.spec}
          maySaveResponse={editorOffers.request.saveResponse}
          maySendAtServer={editorOffers.request.sendAtServer}
          onDirtyChange={(dirty) => handleDirtyChange(tab.id, dirty)}
          registerSaveRef={(saveFn) => registerSaveRef(tab.id, saveFn)}
        />
      </EditorSizesProvider>
    );
  }
  if (tab.mode === 'mqtt-edit' && tab.mqttRequestUid) {
    return (
      <EditorSizesProvider step="compact">
        <MqttRequestEditorTab
          mqttRequestUid={tab.mqttRequestUid}
          {...(tab.unsavedRequest?.kind === 'mqtt' ? { unsavedRequest: tab.unsavedRequest.request } : {})}
          onSaveUnsaved={(request) => onUnsavedRequestSave(tab.id, { kind: 'mqtt', request })}
          onSaved={() => clearUnsavedRequest(tab.id)}
          workspaceId={editingScopeWorkspaceId}
          onOpenMqttResponseExample={openMqttResponseExampleTab}
          onOpenContainerAuth={openContainerAuth}
          onOpenContainerScripts={openContainerScripts}
          onOpenContainerSettings={openContainerSettings}
          onOpenPackageLibrary={openScriptPackages}
          mayCreateSpec={createOffers.spec}
          maySaveResponse={editorOffers.request.saveResponse}
          maySendAtServer={editorOffers.request.sendAtServer}
          onDirtyChange={(dirty) => handleDirtyChange(tab.id, dirty)}
          registerSaveRef={(saveFn) => registerSaveRef(tab.id, saveFn)}
        />
      </EditorSizesProvider>
    );
  }
  if (tab.mode === 'graphql-edit' && tab.graphqlRequestUid) {
    return (
      <EditorSizesProvider step="compact">
        <GraphqlRequestEditorTab
          graphqlRequestUid={tab.graphqlRequestUid}
          {...(tab.unsavedRequest?.kind === 'graphql' ? { unsavedRequest: tab.unsavedRequest.request } : {})}
          onSaveUnsaved={(request) => onUnsavedRequestSave(tab.id, { kind: 'graphql', request })}
          onSaved={() => clearUnsavedRequest(tab.id)}
          workspaceId={editingScopeWorkspaceId}
          onOpenMock={openMockEdit}
          onOpenResponseExample={openResponseExampleTab}
          onOpenContainerAuth={openContainerAuth}
          onOpenContainerScripts={openContainerScripts}
          onOpenContainerSettings={openContainerSettings}
          onOpenPackageLibrary={openScriptPackages}
          mayImportSpec={createOffers.spec}
          maySaveResponse={editorOffers.request.saveResponse}
          maySendAtServer={editorOffers.request.sendAtServer}
          onDirtyChange={(dirty) => handleDirtyChange(tab.id, dirty)}
          registerSaveRef={(saveFn) => registerSaveRef(tab.id, saveFn)}
        />
      </EditorSizesProvider>
    );
  }
  if (tab.mode === 'rule-create') {
    return (
      <RuleEditor
        mode="rule-create"
        tabId={tab.id}
        seedRuleType={tab.ruleType as ExtensionRuleType}
        seedDraftName={tab.draftName ?? tab.label}
        initialTemplateKey={tab.templateKey}
        initialDraft={tab.initialDraft}
        seedRuleContent={tab.seedRuleContent}
        preferredCollectionId={tab.preferredCollectionId}
        preferredFolderPath={tab.preferredFolderPath}
        maySwitch={editorOffers.rule.switchOnOff}
        maySaveAsTemplate={editorOffers.rule.saveAsTemplate}
        mayRestore={editorOffers.rule.restore}
        onDirtyChange={(dirty) => handleDirtyChange(tab.id, dirty)}
        registerSaveRef={(saveFn) => registerSaveRef(tab.id, saveFn)}
        registerDuplicateRef={(fn) => registerRuleDuplicateRef(tab.id, fn)}
        onSaveDraft={(d) => onRuleSaveDraft(tab.id, d)}
      />
    );
  }
  if (tab.mode === 'request-create') {
    return (
      <EditorSizesProvider step="compact">
        <RequestEditor
          mode="request-create"
          draftName={tab.draftName ?? tab.label}
          workspaceId={editingScopeWorkspaceId}
          onOpenPackageLibrary={openScriptPackages}
          onOpenMock={openMockEdit}
          seedRequestContent={tab.seedRequestContent}
          preferredCollectionId={tab.preferredCollectionId}
          preferredFolderPath={tab.preferredFolderPath}
          mayConvertToGraphql={editorOffers.request.convertToGraphql}
          mayCreateWorkflow={createOffers.workflow}
          mayCreateSpec={createOffers.spec}
          maySaveResponse={editorOffers.request.saveResponse}
          maySendAtServer={editorOffers.request.sendAtServer}
          onDirtyChange={(dirty) => handleDirtyChange(tab.id, dirty)}
          registerSaveRef={(saveFn) => registerSaveRef(tab.id, saveFn)}
          registerDuplicateRef={(fn) => registerRequestDuplicateRef(tab.id, fn)}
          onSaveDraft={(draftData) => onRequestSaveDraft(tab.id, draftData)}
        />
      </EditorSizesProvider>
    );
  }
  if (tab.mode === 'grpc-response-example' && tab.grpcResponseExampleUid) {
    return (
      <GrpcResponseExampleView
        exampleUid={tab.grpcResponseExampleUid}
        workspaceId={editingScopeWorkspaceId}
        onOpenGrpcRequest={openGrpcRequestEditTab}
        onDirtyChange={(dirty) => handleDirtyChange(tab.id, dirty)}
        registerSaveRef={(saveFn) => registerSaveRef(tab.id, saveFn)}
      />
    );
  }
  if (tab.mode === 'ws-response-example' && tab.wsResponseExampleUid) {
    return (
      <WsResponseExampleView
        exampleUid={tab.wsResponseExampleUid}
        workspaceId={editingScopeWorkspaceId}
        onOpenWebSocketRequest={openWebSocketRequestEditTab}
        onDirtyChange={(dirty) => handleDirtyChange(tab.id, dirty)}
        registerSaveRef={(saveFn) => registerSaveRef(tab.id, saveFn)}
      />
    );
  }
  if (tab.mode === 'mqtt-response-example' && tab.mqttResponseExampleUid) {
    return (
      <MqttResponseExampleView
        exampleUid={tab.mqttResponseExampleUid}
        workspaceId={editingScopeWorkspaceId}
        onOpenMqttRequest={openMqttRequestEditTab}
        onDirtyChange={(dirty) => handleDirtyChange(tab.id, dirty)}
        registerSaveRef={(saveFn) => registerSaveRef(tab.id, saveFn)}
      />
    );
  }
  if (tab.mode === 'response-example' && tab.responseExampleUid) {
    return (
      <ResponseExampleView
        exampleUid={tab.responseExampleUid}
        workspaceId={editingScopeWorkspaceId}
        onOpenMock={openMockEdit}
        onTry={(content, exampleName) => openDuplicateRequestScratch(content, { fromExampleName: exampleName })}
        onDirtyChange={(dirty) => handleDirtyChange(tab.id, dirty)}
        registerSaveRef={(saveFn) => registerSaveRef(tab.id, saveFn)}
      />
    );
  }
  if (tab.mode === 'live-variable-edit' && tab.liveVariableUid) {
    return (
      <LiveVariableEditor
        mode="edit"
        variableUid={tab.liveVariableUid}
        mayRefresh={editorOffers.liveVariable.refresh}
        mayOverride={editorOffers.liveVariable.override}
        onDirtyChange={(dirty) => handleDirtyChange(tab.id, dirty)}
        registerSaveRef={(saveFn) => registerSaveRef(tab.id, saveFn)}
        openWorkflowTab={openLiveWorkflowEdit}
      />
    );
  }
  if (tab.mode === 'live-variable-create') {
    return (
      <LiveVariableEditor
        mode="create"
        onDirtyChange={(dirty) => handleDirtyChange(tab.id, dirty)}
        registerSaveRef={(saveFn) => registerSaveRef(tab.id, saveFn)}
        onCreateWorkflow={() => openCreateLiveWorkflow()}
        mayCreateWorkflow={createOffers.workflow}
        onCreated={(lv) =>
          replaceTab(tab.id, {
            id: `live-var-${lv.uid}`,
            label: lv.name,
            ruleType: '',
            dirty: false,
            mode: 'live-variable-edit',
            liveVariableUid: lv.uid,
          })
        }
      />
    );
  }
  if (tab.mode === 'live-workflow-edit' && tab.liveWorkflowUid) {
    return (
      <LiveWorkflowEditor
        mode="edit"
        workflowUid={tab.liveWorkflowUid}
        seedSteps={tab.liveWorkflowSeedSteps}
        mayRun={editorOffers.workflow.run}
        mayStop={editorOffers.workflow.stop}
        mayPauseSchedule={editorOffers.workflow.pauseSchedule}
        onDirtyChange={(dirty) => handleDirtyChange(tab.id, dirty)}
        registerSaveRef={(saveFn) => registerSaveRef(tab.id, saveFn)}
        requestOpeners={requestOpenersBeside}
      />
    );
  }
  if (tab.mode === 'live-workflow-create') {
    return (
      <LiveWorkflowEditor
        mode="create"
        draftName={tab.draftName ?? tab.label}
        seedSteps={tab.liveWorkflowSeedSteps}
        mayRun={editorOffers.workflow.run}
        mayAddSample={createOffers.sampleCollection}
        onDirtyChange={(dirty) => handleDirtyChange(tab.id, dirty)}
        registerSaveRef={(saveFn) => registerSaveRef(tab.id, saveFn)}
        requestOpeners={requestOpenersBeside}
        onCreated={(wf) =>
          replaceTab(tab.id, {
            id: `live-wf-${wf.uid}`,
            label: wf.name,
            ruleType: '',
            dirty: false,
            mode: 'live-workflow-edit',
            liveWorkflowUid: wf.uid,
          })
        }
      />
    );
  }
  return null;
};

// Memoized: a tab switch re-renders the group renderer, which calls the
// body render prop for every tab in the leaf — hidden editors included.
// Every prop is referentially stable across a switch, so the memo keeps
// the switch to the one panel that actually changed.
export default memo(WorkbenchTabBody);
