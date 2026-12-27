/**
 * ApiRequestsView — the API Requests sidebar: API REQUESTS, SPECS,
 * MOCKS, the Package Library's opener row and the shared ENVIRONMENTS.
 * It reads and builds these and nothing of another view.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { useGrpcResponseExamplesByRequest } from '@openheaders/ui/shared/hooks/readers/useGrpcResponseExamples';
import { useMocks } from '@openheaders/ui/shared/hooks/readers/useMocks';
import { useMqttResponseExamplesByRequest } from '@openheaders/ui/shared/hooks/readers/useMqttResponseExamples';
import { useRequests } from '@openheaders/ui/shared/hooks/readers/useRequests';
import { useResponseExamplesByRequest } from '@openheaders/ui/shared/hooks/readers/useResponseExamples';
import { useRules } from '@openheaders/ui/shared/hooks/readers/useRules';
import { useSpecRulesFile } from '@openheaders/ui/shared/hooks/readers/useSpecRulesFile';
import { useSpecs } from '@openheaders/ui/shared/hooks/readers/useSpecs';
import { useWsResponseExamplesByRequest } from '@openheaders/ui/shared/hooks/readers/useWsResponseExamples';
import { useVariableResolver } from '@openheaders/ui/shared/hooks/variables/useVariableResolver';
import type React from 'react';
import { memo, useCallback, useMemo, useState } from 'react';
import { offersRequestWithNoPlace } from '../../../offers/create-offers';
import CreateWorkflowFromRequestsModal, {
  type WorkflowFromRequestsTarget,
} from '../../live/CreateWorkflowFromRequestsModal';
import { useHeldMockRegistry } from '../../mock/mock-references';
import { useRunningMocks } from '../../mock/use-running-mocks';
import { useDriftedSpecUids } from '../../specs/use-spec-drift';
import { buildRequestImportMenuItems } from '../build-sidebar-menus';
import EnvironmentsSection from '../EnvironmentsSection';
import { SidebarFrame } from '../frame/SidebarFrame';
import { useFrameRows } from '../frame/use-frame-rows';
import { useFrameState } from '../frame/use-frame-state';
import MocksSection from '../MocksSection';
import RequestsSection from '../RequestsSection';
import { SectionOpenerRow } from '../SectionHeader';
import SpecsSection from '../SpecsSection';
import { specExpandableRowIds } from '../spec-outline-rows';
import { ENVIRONMENTS_TREE } from '../trees/environments/environment-rows';
import { MOCKS_TREE } from '../trees/mocks/mock-rows';
import { useMockTree } from '../trees/mocks/use-mock-tree';
import { REQUESTS_TREE } from '../trees/requests/request-rows';
import { useRequestTree } from '../trees/requests/use-request-tree';
import { RULES_FILE_TREE } from '../trees/rules-file/rules-file-rows';
import { useRulesFileTree } from '../trees/rules-file/use-rules-file-tree';
import { SPECS_TREE } from '../trees/specs/spec-rows';
import { useSpecTree } from '../trees/specs/use-spec-tree';
import { useSidebarExpansion } from '../useSidebarExpansion';
import { useSidebarOffers } from '../useSidebarOffers';
import { useSpecOutlines } from '../useSpecOutlines';
import { useTreeDndConfigs } from '../useTreeDndConfigs';
import { useVariableSingletonNodes } from '../useVariableSingletonNodes';
import { useNewMock, useNewRequestCollection, useNewSpec } from '../writes/use-creates';
import { useExampleWrites } from '../writes/use-example-writes';
import { useMockWrites } from '../writes/use-mock-writes';
import { useSpecWrites } from '../writes/use-spec-writes';
import { useEnvironmentsSection } from './use-environments-section';
import { useExampleParent } from './use-example-parent';
import type { SidebarViewProps } from './view-props';

const ApiRequestsView: React.FC<SidebarViewProps> = ({
  view,
  info,
  activeTabId,
  dirtyRequestUids,
  dirtySpecUids,
  rulesFileDirty,
  expandedKeys,
  sectionsExpanded,
  actions,
}) => {
  const t = useT();
  // An opened rule's or template's tab opens the rows above its own in
  // the kept expansion from whichever sidebar is showing: their trees
  // are read for that alone.
  const { activeWorkspaceId, localCollectionTrees, templateCollectionTrees } = useRules();
  const {
    requests: allRequests,
    grpcRequests: allGrpcRequests,
    websocketRequests: allWebSocketRequests,
    mqttRequests: allMqttRequests,
    graphqlRequests: allGraphqlRequests,
    collections: requestCollections,
    collectionTrees: requestCollectionTrees,
    updateRequest,
    deleteRequest,
    updateGrpcRequest,
    deleteGrpcRequest,
    updateWebSocketRequest,
    deleteWebSocketRequest,
    updateMqttRequest,
    deleteMqttRequest,
    updateGraphqlRequest,
    deleteGraphqlRequest,
    createCollection: createRequestCollection,
    renameCollection,
    deleteCollection,
    createFolder,
    renameFolder,
    deleteFolder,
  } = useRequests();

  // What the person is offered in the shown workspace: read once here,
  // handed to every builder, menu and section below.
  const offers = useSidebarOffers(activeWorkspaceId);
  // A request's row reads through the workspace's mocks: one it names is no unknown reference.
  const resolver = useVariableResolver(useHeldMockRegistry(activeWorkspaceId));

  // ── Specs (workspace-level API specification documents) ──────────
  const specs = useSpecs(activeWorkspaceId);
  const specOutlineOf = useSpecOutlines(specs);
  const allSpecExpandableRowIds = useCallback(
    () => specs.flatMap((spec) => specExpandableRowIds(spec, specOutlineOf(spec))),
    [specs, specOutlineOf],
  );

  const expansion = useSidebarExpansion({
    view,
    sectionsExpanded,
    localCollectionTrees,
    templateCollectionTrees,
    requestCollectionTrees,
    specExpandableRowIds: allSpecExpandableRowIds,
    setSectionsExpanded: actions.setSectionsExpanded,
    setExpandedKeys: actions.setExpandedKeys,
  });
  const frame = useFrameState({ view, expandedKeys, toggleExpandPersistent: expansion.toggleExpand });

  // "Create Workflow…" on a request collection / folder row — non-null
  // opens the request picker over that container's subtree.
  const [workflowFromTarget, setWorkflowFromTarget] = useState<WorkflowFromRequestsTarget | null>(null);

  const mayMove = useMemo(
    () => ({
      rules: offers.rows.rules.move,
      requests: offers.rows.requests.move,
      templates: offers.rows.templates.move,
    }),
    [offers.rows],
  );
  const { requestDndConfig } = useTreeDndConfigs({ activeWorkspaceId, mayMove });
  const dndConfigs = useMemo(() => (requestDndConfig === null ? [] : [requestDndConfig]), [requestDndConfig]);

  // ── Response examples (child rows under request rows) ────────────
  const responseExamplesByRequest = useResponseExamplesByRequest(activeWorkspaceId);
  const grpcResponseExamplesByRequest = useGrpcResponseExamplesByRequest(activeWorkspaceId);
  const wsResponseExamplesByRequest = useWsResponseExamplesByRequest(activeWorkspaceId);
  const mqttResponseExamplesByRequest = useMqttResponseExamplesByRequest(activeWorkspaceId);
  const exampleWrites = useExampleWrites(activeWorkspaceId, offers.rows.requests.example);

  const requests = useRequestTree(
    {
      offers: offers.rows.requests,
      sectionOpen: sectionsExpanded['api-requests'] === true,
      requestCollectionTrees,
      requestCollections,
      allRequests,
      allGrpcRequests,
      allWebSocketRequests,
      allMqttRequests,
      allGraphqlRequests,
      resolver,
      dirtyRequestUids,
      responseExamplesByRequest,
      grpcResponseExamplesByRequest,
      wsResponseExamplesByRequest,
      mqttResponseExamplesByRequest,
      isExpandedKey: frame.isExpandedKey,
      filterText: frame.filterText,
    },
    {
      ...exampleWrites,
      setExpandedKeys: actions.setExpandedKeys,
      toggleExpand: frame.toggleExpand,
      setRenamingId: frame.setRenamingId,
      confirmDelete: frame.confirmDelete,
      updateRequestData: updateRequest,
      deleteRequest,
      updateGrpcRequestData: updateGrpcRequest,
      deleteGrpcRequest,
      updateWebSocketRequestData: updateWebSocketRequest,
      deleteWebSocketRequest,
      updateMqttRequestData: updateMqttRequest,
      deleteMqttRequest,
      updateGraphqlRequestData: updateGraphqlRequest,
      deleteGraphqlRequest,
      createRequestFolderRpc: createFolder,
      renameRequestFolderRpc: renameFolder,
      deleteRequestFolderRpc: deleteFolder,
      renameRequestCollectionRpc: renameCollection,
      deleteRequestCollectionRpc: deleteCollection,
      onSelectRequest: actions.onSelectRequest,
      onCreateRequest: actions.onCreateRequest,
      onSelectGrpcRequest: actions.onSelectGrpcRequest,
      onCreateGrpcRequest: actions.onCreateGrpcRequest,
      onSelectWebSocketRequest: actions.onSelectWebSocketRequest,
      onCreateWebSocketRequest: actions.onCreateWebSocketRequest,
      onSelectMqttRequest: actions.onSelectMqttRequest,
      onCreateMqttRequest: actions.onCreateMqttRequest,
      onSelectGraphqlRequest: actions.onSelectGraphqlRequest,
      onCreateGraphqlRequest: actions.onCreateGraphqlRequest,
      onSelectResponseExample: actions.onSelectResponseExample,
      onSelectGrpcResponseExample: actions.onSelectGrpcResponseExample,
      onSelectWsResponseExample: actions.onSelectWsResponseExample,
      onSelectMqttResponseExample: actions.onSelectMqttResponseExample,
      onExportEntity: actions.onExportEntity,
      onOpenCollectionVariables: actions.onOpenRequestCollectionVariables,
      onOpenRequestCollectionOverview: actions.onOpenRequestCollectionOverview,
      onOpenRequestFolderOverview: actions.onOpenRequestFolderOverview,
      ...(actions.onCreateWorkflow ? { onCreateWorkflowFromContainer: setWorkflowFromTarget } : {}),
    },
  );

  // ── Specs and the workspace's rules file (the section's first row) ──
  const specWrites = useSpecWrites(activeWorkspaceId, specs, { ...offers.rows.specs, create: offers.creates.spec });
  const driftedSpecUids = useDriftedSpecUids(specs, requestCollections);
  const specsOpen = sectionsExpanded.specs === true;
  const specTree = useSpecTree(
    {
      offers: offers.rows.specs,
      specs,
      sectionOpen: specsOpen,
      outlineOf: specOutlineOf,
      driftedSpecUids,
      dirtySpecUids,
      filterText: frame.filterText,
      isExpandedKey: frame.isExpandedKey,
    },
    {
      toggleExpand: frame.toggleExpand,
      setRenamingId: frame.setRenamingId,
      confirmDelete: frame.confirmDelete,
      renameSpec: specWrites.renameSpec,
      deleteSpec: specWrites.deleteSpec,
      renameSpecFile: specWrites.renameSpecFile,
      makeSpecRootFile: specWrites.makeSpecRootFile,
      deleteSpecFile: specWrites.deleteSpecFile,
      onSelectSpec: actions.onSelectSpec,
    },
  );
  const rulesFile = useSpecRulesFile(activeWorkspaceId);
  const rulesFileTree = useRulesFileTree(
    {
      offers: offers.rows.specs.rulesFile,
      sectionOpen: specsOpen,
      workspaceShown: activeWorkspaceId !== null,
      fileExists: rulesFile.known && rulesFile.text !== null,
      workspaceId: activeWorkspaceId,
      dirty: rulesFileDirty === true,
      filterText: frame.filterText,
    },
    {
      confirmDelete: frame.confirmDelete,
      removeRulesFile: specWrites.removeRulesFile,
      onOpenRulesFile: actions.onOpenRulesFile,
    },
  );

  // ── Mocks (an address a request can dial, answered by its routes) ──
  const mocks = useMocks(activeWorkspaceId);
  const mockWrites = useMockWrites(activeWorkspaceId, { ...offers.rows.mocks, create: offers.creates.mock });
  const { mocks: runningMocks } = useRunningMocks(activeWorkspaceId);
  const mockTree = useMockTree(
    {
      offers: offers.rows.mocks,
      sectionOpen: sectionsExpanded.mocks === true,
      mocks,
      runningMocks,
      filterText: frame.filterText,
      isExpandedKey: frame.isExpandedKey,
    },
    {
      toggleExpand: frame.toggleExpand,
      confirmDelete: frame.confirmDelete,
      renameMock: mockWrites.renameMock,
      duplicateMock: mockWrites.duplicateMock,
      deleteMock: mockWrites.deleteMock,
      onSelectMock: actions.onSelectMock,
    },
  );

  const { scriptPackagesNode } = useVariableSingletonNodes({ onOpenScriptPackages: actions.onOpenScriptPackages });

  const { environments, createNewEnvironment } = useEnvironmentsSection(
    offers,
    frame,
    sectionsExpanded.environments === true,
    actions,
  );

  const createNewRequestCollection = useNewRequestCollection({
    offered: offers.creates.requestCollection,
    requestCollections,
    createRequestCollection,
    setSectionsExpanded: actions.setSectionsExpanded,
    setExpandedKeys: actions.setExpandedKeys,
    onOpenRequestCollectionOverview: actions.onOpenRequestCollectionOverview,
  });
  const createNewSpec = useNewSpec({
    offered: offers.creates.spec,
    specs,
    createSpec: specWrites.createSpec,
    setSectionsExpanded: actions.setSectionsExpanded,
    setExpandedKeys: actions.setExpandedKeys,
    onSelectSpec: actions.onSelectSpec,
  });
  const createNewMock = useNewMock({
    offered: offers.creates.mock,
    mocks,
    createMock: mockWrites.createMock,
    setSectionsExpanded: actions.setSectionsExpanded,
    onSelectMock: actions.onSelectMock,
  });

  // The Specs section is one list: the rules file's row, then the specs.
  const specRows = useMemo(() => [...rulesFileTree.rows, ...specTree.rows], [rulesFileTree.rows, specTree.rows]);
  // The rows this view shows, in display order — a folded section's list is empty.
  const flatItems = useMemo(
    () => [...requests.rows, ...specRows, ...mockTree.rows, ...environments.rows],
    [requests.rows, specRows, mockTree.rows, environments.rows],
  );
  const faces = useMemo(
    () => ({
      [REQUESTS_TREE]: requests.faceOf,
      [RULES_FILE_TREE]: rulesFileTree.faceOf,
      [SPECS_TREE]: specTree.faceOf,
      [MOCKS_TREE]: mockTree.faceOf,
      [ENVIRONMENTS_TREE]: environments.faceOf,
    }),
    [requests.faceOf, rulesFileTree.faceOf, specTree.faceOf, mockTree.faceOf, environments.faceOf],
  );

  const rows = useFrameRows({
    frame,
    view,
    activeTabId,
    flatItems,
    faces,
    dndConfigs,
    localCollectionTrees,
    templateCollectionTrees,
    requestCollectionTrees,
    // An example's tab going active opens its request's row, so the example's own shows.
    resolveResponseExampleParent: useExampleParent(responseExamplesByRequest),
    resolveGrpcResponseExampleParent: useExampleParent(grpcResponseExamplesByRequest),
    resolveWsResponseExampleParent: useExampleParent(wsResponseExamplesByRequest),
    resolveMqttResponseExampleParent: useExampleParent(mqttResponseExamplesByRequest),
    setExpandedKeys: actions.setExpandedKeys,
    setSectionsExpanded: actions.setSectionsExpanded,
    onExportSelection: actions.onExportSelection,
    takeSearchHandle: actions.takeSearchHandle,
  });

  // The roads the workbench hands in, each kept only where the person
  // is offered what it makes.
  const addSampleCollection = offers.creates.sampleCollection ? actions.onAddSampleCollection : undefined;
  const hasRequestCollection = requestCollections.length > 0;
  const requestImportMenuItems = buildRequestImportMenuItems(
    {
      ...(createNewRequestCollection ? { createNewRequestCollection } : {}),
      onCreateRequest: actions.onCreateRequest,
      onCreateRequestOfKind: actions.onCreateRequestOfKind,
      offersRequestKind: (kind) => offersRequestWithNoPlace(offers.creates, kind, hasRequestCollection),
      ...(addSampleCollection ? { onAddSampleCollection: addSampleCollection } : {}),
      ...(actions.onImport && offers.creates.importDoor ? { onImport: actions.onImport } : {}),
    },
    t,
  );

  const packageLibraryTitle = t('workbench.sidebar.section.packageLibrary');
  const { filterText } = frame;

  return (
    <SidebarFrame
      view={view}
      info={info}
      frame={frame}
      rows={rows}
      onHide={actions.onHide}
      onExportSelection={actions.onExportSelection}
      expandAll={expansion.expandAll}
      collapseAll={expansion.collapseAll}
      requestImportMenuItems={requestImportMenuItems}
      beside={
        <CreateWorkflowFromRequestsModal
          target={workflowFromTarget}
          onCancel={() => setWorkflowFromTarget(null)}
          onCreate={(name, seedSteps) => {
            setWorkflowFromTarget(null);
            actions.onCreateWorkflow?.({ seedSteps, name });
          }}
        />
      }
    >
      <RequestsSection
        sectionsExpanded={sectionsExpanded}
        toggleSection={expansion.toggleSection}
        requestImportMenuItems={requestImportMenuItems}
        requestNodes={requests.rows}
        requestDndConfig={requestDndConfig}
        createNewRequestCollection={createNewRequestCollection}
        onAddSampleCollection={addSampleCollection}
        list={rows.list}
      />
      <SpecsSection
        sectionsExpanded={sectionsExpanded}
        toggleSection={expansion.toggleSection}
        createNewSpec={createNewSpec}
        rows={specRows}
        list={rows.list}
      />
      <MocksSection
        sectionsExpanded={sectionsExpanded}
        toggleSection={expansion.toggleSection}
        createNewMock={createNewMock}
        mockNodes={mockTree.rows}
        list={rows.list}
      />
      {(!filterText || packageLibraryTitle.toLowerCase().includes(filterText.toLowerCase())) && (
        <SectionOpenerRow
          title={packageLibraryTitle}
          node={scriptPackagesNode}
          selected={rows.interaction.isSelected(scriptPackagesNode.id)}
        />
      )}
      <EnvironmentsSection
        sectionsExpanded={sectionsExpanded}
        toggleSection={expansion.toggleSection}
        createNewEnvironment={createNewEnvironment}
        environmentNodes={environments.rows}
        list={rows.list}
      />
    </SidebarFrame>
  );
};

export default memo(ApiRequestsView);
