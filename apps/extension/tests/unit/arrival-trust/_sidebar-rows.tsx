/**
 * Test fixture — the API Requests sidebar as its tree lists and draws it
 * over two collections, drawn row by row inside the shell a sidebar
 * always has: the app's own message holder and the workspace the page
 * shows.
 *
 * What the sidebar hands the tree is the same values at every render,
 * so a row changes only because the device's record did.
 */

import type { CollectionTree, Request } from '@openheaders/core/types';
import { useVariableResolver } from '@openheaders/ui/shared/hooks/variables/useVariableResolver';
import { TreeNodeRow } from '@openheaders/ui/workbench/components/sidebar/TreeNodeRow';
import { useRequestTree } from '@openheaders/ui/workbench/components/sidebar/trees/requests/use-request-tree';
import { EditingScopeWorkspaceProvider } from '@openheaders/ui/workbench/hooks/EditingScopeWorkspaceContext';
import { render } from '@testing-library/react';
import { App as AntApp } from 'antd';
import type React from 'react';
import { facesOf } from '../../helpers/sidebar-tree';
import { folderNode, makeTree, requestNode } from './_trees';

export const SHOWN_WORKSPACE = 'wsshown1';

const SCRIPTED: Request = {
  schemaVersion: 5,
  uid: 'req00001',
  path: 'requests/col00001/req00001',
  name: 'Request req00001',
  method: 'GET',
  url: 'https://api.openheaders.io/charges',
  headers: [],
  params: [],
  auth: { type: 'none' },
  body: { type: 'none' },
  preRequestScript: 'oh.log(1)',
};
const TREES: CollectionTree[] = [
  makeTree('col00001', [folderNode('fld00001', [requestNode('req00001')])], { preRequestScript: 'oh.log(2)' }),
  makeTree('col00002', [requestNode('req00002')]),
];

type Data = Parameters<typeof useRequestTree>[0];
type Actions = Parameters<typeof useRequestTree>[1];

const MAY: Data['offers'] = {
  collection: { addRequest: true, addFolder: true, rename: true, remove: true, createWorkflow: true },
  folder: { addRequest: true, addFolder: true, rename: true, remove: true, createWorkflow: true },
  request: { rename: true, remove: true, convertToGraphql: true },
  example: { rename: true, duplicate: true, remove: true },
  move: true,
};
const MAY_ONLY_READ: Data['offers'] = {
  collection: { addRequest: false, addFolder: false, rename: false, remove: false, createWorkflow: false },
  folder: { addRequest: false, addFolder: false, rename: false, remove: false, createWorkflow: false },
  request: { rename: false, remove: false, convertToGraphql: false },
  example: { rename: false, duplicate: false, remove: false },
  move: false,
};

const nothing = (): void => {};

const HANDED: Omit<Data, 'resolver'> = {
  offers: MAY,
  sectionOpen: true,
  requestCollectionTrees: TREES,
  requestCollections: TREES,
  allRequests: [SCRIPTED],
  allGrpcRequests: [],
  allWebSocketRequests: [],
  allMqttRequests: [],
  allGraphqlRequests: [],
  responseExamplesByRequest: new Map(),
  grpcResponseExamplesByRequest: new Map(),
  wsResponseExamplesByRequest: new Map(),
  mqttResponseExamplesByRequest: new Map(),
  isExpandedKey: () => true,
  filterText: '',
};
const HANDED_TO_A_READER: Omit<Data, 'resolver'> = { ...HANDED, offers: MAY_ONLY_READ };

const PRESSES: Actions = {
  renameResponseExample: nothing,
  duplicateResponseExample: nothing,
  deleteResponseExample: nothing,
  renameGrpcResponseExample: nothing,
  duplicateGrpcResponseExample: nothing,
  deleteGrpcResponseExample: nothing,
  renameWsResponseExample: nothing,
  duplicateWsResponseExample: nothing,
  deleteWsResponseExample: nothing,
  renameMqttResponseExample: nothing,
  duplicateMqttResponseExample: nothing,
  deleteMqttResponseExample: nothing,
  setExpandedKeys: nothing,
  toggleExpand: nothing,
  setRenamingId: nothing,
  confirmDelete: nothing,
  updateRequestData: nothing,
  deleteRequest: nothing,
  updateGrpcRequestData: nothing,
  deleteGrpcRequest: nothing,
  updateWebSocketRequestData: nothing,
  deleteWebSocketRequest: nothing,
  updateMqttRequestData: nothing,
  deleteMqttRequest: nothing,
  updateGraphqlRequestData: nothing,
  deleteGraphqlRequest: nothing,
  createRequestFolderRpc: async () => null,
  renameRequestFolderRpc: nothing,
  deleteRequestFolderRpc: nothing,
  renameRequestCollectionRpc: nothing,
  deleteRequestCollectionRpc: nothing,
  onExportEntity: nothing,
};

const Rows: React.FC<{ handed: Omit<Data, 'resolver'> }> = ({ handed }) => {
  const resolver = useVariableResolver();
  const nodes = facesOf(useRequestTree({ ...handed, resolver }, PRESSES));
  return (
    <>
      {nodes.map((node) => (
        <TreeNodeRow
          key={node.id}
          node={node}
          isSelected={false}
          isFocused={false}
          isRenaming={false}
          isExpanded
          onClick={nothing}
          onDoubleClick={nothing}
          onStartRename={nothing}
        />
      ))}
    </>
  );
};

/** The sidebar's rows for the shown workspace, for someone who may do everything or who may only read. */
export function renderSidebarRows(person: 'may-write' | 'may-only-read' = 'may-write'): HTMLElement {
  return render(
    <AntApp>
      <EditingScopeWorkspaceProvider workspaceId={SHOWN_WORKSPACE}>
        <Rows handed={person === 'may-write' ? HANDED : HANDED_TO_A_READER} />
      </EditingScopeWorkspaceProvider>
    </AntApp>,
  ).container;
}

export function rowOf(host: HTMLElement, rowId: string): Element {
  const row = host.querySelector(`[data-item-id="${rowId}"]`);
  if (row === null) throw new Error(`no row ${rowId}`);
  return row;
}
