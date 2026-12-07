// @vitest-environment jsdom
/**
 * The sidebar's word for trust at arrival — "not trusted" on the row of
 * a request collection this device holds back, and on no other row: the
 * collection is the unit a person trusts. Every collection's row says it
 * while the workspace is held as a whole. The record read is the SHOWN
 * workspace's; until it lands a row draws as before; the word goes when
 * the host keeps the trust.
 */

import '../../helpers/resize-observer';
import type { ArrivalTrustRecord } from '@openheaders/core/arrival-trust';
import { setHostStorage, wsKeys } from '@openheaders/core/storage';
import type { CollectionTree, Request } from '@openheaders/core/types';
import { useVariableResolver } from '@openheaders/ui/shared/hooks/variables/useVariableResolver';
import { TreeNodeRow } from '@openheaders/ui/workbench/components/sidebar/TreeNodeRow';
import type { TreeNode } from '@openheaders/ui/workbench/components/sidebar/types';
import { useRequestTreeNodes } from '@openheaders/ui/workbench/components/sidebar/useRequestTreeNodes';
import { EditingScopeWorkspaceProvider } from '@openheaders/ui/workbench/hooks/EditingScopeWorkspaceContext';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import type React from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createMemoryHostStorage, type MemoryHostStorage } from '../../helpers/memory-host-storage';
import { folderNode, makeTree, requestNode } from './_trees';

const WS = 'wsshown1';
const OTHER = 'wsother1';
const HELD_WORKSPACE: ArrivalTrustRecord = { workspaceHeld: true, heldCollections: [] };
const HELD_COLLECTION: ArrivalTrustRecord = { workspaceHeld: false, heldCollections: ['col00001'] };
const TRUSTED: ArrivalTrustRecord = { workspaceHeld: false, heldCollections: [] };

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

type Params = Parameters<typeof useRequestTreeNodes>[0];

const MAY: Params['offers'] = {
  collection: { addRequest: true, addFolder: true, rename: true, remove: true, createWorkflow: true },
  folder: { addRequest: true, addFolder: true, rename: true, remove: true, createWorkflow: true },
  request: { rename: true, remove: true, convertToGraphql: true },
  example: { rename: true, duplicate: true, remove: true },
  move: true,
};

const nothing = (): void => {};
const draftNode = (): TreeNode => {
  throw new Error('no draft is listed');
};

/**
 * What the sidebar hands the builder, the same values at every render:
 * a row then changes only because the record did.
 */
const HANDED: Omit<Params, 'resolver'> = {
  offers: MAY,
  requestCollectionTrees: TREES,
  requestCollections: TREES,
  allRequests: [SCRIPTED],
  allGrpcRequests: [],
  allWebSocketRequests: [],
  allMqttRequests: [],
  allGraphqlRequests: [],
  responseExamplesByRequest: new Map(),
  renameResponseExample: nothing,
  duplicateResponseExample: nothing,
  deleteResponseExample: nothing,
  grpcResponseExamplesByRequest: new Map(),
  renameGrpcResponseExample: nothing,
  duplicateGrpcResponseExample: nothing,
  deleteGrpcResponseExample: nothing,
  wsResponseExamplesByRequest: new Map(),
  renameWsResponseExample: nothing,
  duplicateWsResponseExample: nothing,
  deleteWsResponseExample: nothing,
  mqttResponseExamplesByRequest: new Map(),
  renameMqttResponseExample: nothing,
  duplicateMqttResponseExample: nothing,
  deleteMqttResponseExample: nothing,
  draftsByLocationRequest: new Map(),
  buildRequestDraftNode: draftNode,
  isExpandedKey: () => true,
  setExpandedKeys: nothing,
  toggleExpand: nothing,
  setRenamingId: nothing,
  filterText: '',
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
};

const Rows: React.FC = () => {
  const resolver = useVariableResolver();
  const nodes = useRequestTreeNodes({ ...HANDED, resolver });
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

let storage: MemoryHostStorage;
let host: HTMLElement;

function renderRows(): void {
  host = render(
    <EditingScopeWorkspaceProvider workspaceId={WS}>
      <Rows />
    </EditingScopeWorkspaceProvider>,
  ).container;
}

/** What a row's badge reads, `null` where the row carries none. */
function wordOn(rowId: string): string | null {
  const row = host.querySelector(`[data-item-id="${rowId}"]`);
  if (row === null) throw new Error(`no row ${rowId}`);
  return row.querySelector('.rules-sidebar-item-badge')?.textContent ?? null;
}

const recordRead = (): Promise<void> => waitFor(() => expect(storage.reads).toContain(wsKeys(WS).arrivalTrust.key));

beforeEach(() => {
  storage = createMemoryHostStorage();
  setHostStorage(storage);
});

afterEach(() => {
  cleanup();
});

describe("the sidebar's word for trust at arrival", () => {
  it("says it on a held collection's row, and on no row under it or beside it", async () => {
    await storage.set(wsKeys(WS).arrivalTrust, HELD_COLLECTION);
    renderRows();
    await waitFor(() => expect(wordOn('req-col-col00001')).toBe('not trusted'));
    expect(wordOn('req-folder-fld00001')).toBeNull();
    expect(wordOn('request-req00001')).toBeNull();
    expect(wordOn('req-col-col00002')).toBeNull();
    expect(wordOn('request-req00002')).toBeNull();
  });

  it('says it in the warning tone, as a badge that yields to the row’s own controls', async () => {
    await storage.set(wsKeys(WS).arrivalTrust, HELD_COLLECTION);
    renderRows();
    await waitFor(() => expect(wordOn('req-col-col00001')).toBe('not trusted'));
    const badge = host.querySelector('[data-item-id="req-col-col00001"] .rules-sidebar-item-badge');
    const word = badge?.firstElementChild;
    expect(word?.getAttribute('style')).toContain('--ant-color-warning');
    expect(word?.getAttribute('title')).toBeNull();
    expect(badge?.childElementCount).toBe(1);
  });

  it("says it on every collection's row while the workspace is held, and on those rows alone", async () => {
    await storage.set(wsKeys(WS).arrivalTrust, HELD_WORKSPACE);
    renderRows();
    await waitFor(() => expect(wordOn('req-col-col00001')).toBe('not trusted'));
    expect(wordOn('req-col-col00002')).toBe('not trusted');
    expect(wordOn('req-folder-fld00001')).toBeNull();
    expect(wordOn('request-req00001')).toBeNull();
    expect(wordOn('request-req00002')).toBeNull();
  });

  it('draws as before until the record is read, then the word', async () => {
    await storage.set(wsKeys(WS).arrivalTrust, HELD_COLLECTION);
    storage.holdReads();
    renderRows();
    expect(wordOn('req-col-col00001')).toBeNull();
    await act(async () => storage.releaseReads());
    await waitFor(() => expect(wordOn('req-col-col00001')).toBe('not trusted'));
  });

  it('says nothing where nothing is held, a collection that carries scripts too', async () => {
    renderRows();
    await recordRead();
    expect(wordOn('req-col-col00001')).toBeNull();
    expect(wordOn('req-folder-fld00001')).toBeNull();
    expect(wordOn('request-req00001')).toBeNull();
  });

  it('drops the word once the host keeps the trust, and says it again when it is held again', async () => {
    await storage.set(wsKeys(WS).arrivalTrust, HELD_COLLECTION);
    renderRows();
    await waitFor(() => expect(wordOn('req-col-col00001')).toBe('not trusted'));
    await act(async () => storage.set(wsKeys(WS).arrivalTrust, TRUSTED));
    expect(wordOn('req-col-col00001')).toBeNull();
    await act(async () => storage.set(wsKeys(WS).arrivalTrust, HELD_COLLECTION));
    expect(wordOn('req-col-col00001')).toBe('not trusted');
  });

  it('reads the workspace the page shows, never another', async () => {
    await storage.set(wsKeys(OTHER).arrivalTrust, HELD_WORKSPACE);
    renderRows();
    await recordRead();
    expect(storage.reads).not.toContain(wsKeys(OTHER).arrivalTrust.key);
    expect(wordOn('req-col-col00001')).toBeNull();
  });

  it('holds every collection where the record cannot be read', async () => {
    storage.failReads();
    renderRows();
    await waitFor(() => expect(wordOn('req-col-col00001')).toBe('not trusted'));
    expect(wordOn('req-col-col00002')).toBe('not trusted');
  });
});
