/**
 * Save on a request no collection holds yet —
 * `useSaveUnsavedRequestFlow`, and the "+" that opens one.
 *
 * Pins:
 *   - Save writes nothing by itself: it opens the "Save to collection"
 *     window under the request's name;
 *   - the window's answer writes the request ONCE, by its kind's own
 *     write, under the uid its tab opened with, at the picked place and
 *     under the name given there — in a collection, or in a folder;
 *   - the tab is kept and told the name; a write the workspace refuses
 *     leaves the tab's name alone, and either way the window closes;
 *   - a "+" that names no place opens each kind with no place named.
 */

import type { Collection } from '@openheaders/core/types';
import {
  buildEmptyGraphqlRequest,
  buildEmptyGrpcRequest,
  buildEmptyMqttRequest,
  buildEmptyWebSocketRequest,
} from '@openheaders/core/utils';
import { useCreateRequestOfKind } from '@openheaders/ui/workbench/hooks/useCreateRequestOfKind';
import type { UnsavedRequest } from '@openheaders/ui/workbench/types';
import { unsavedRequestPath } from '@openheaders/ui/workbench/unsaved-request';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, type Mock, vi } from 'vitest';

const writes = vi.hoisted(() => ({
  applyGrpcRequestCreate: vi.fn(),
  applyWebSocketRequestCreate: vi.fn(),
  applyMqttRequestCreate: vi.fn(),
  applyGraphqlRequestCreate: vi.fn(),
}));
vi.mock('@openheaders/ui/shared/sync/grpc-request-write-client', () => ({
  applyGrpcRequestCreate: writes.applyGrpcRequestCreate,
}));
vi.mock('@openheaders/ui/shared/sync/websocket-request-write-client', () => ({
  applyWebSocketRequestCreate: writes.applyWebSocketRequestCreate,
}));
vi.mock('@openheaders/ui/shared/sync/mqtt-request-write-client', () => ({
  applyMqttRequestCreate: writes.applyMqttRequestCreate,
}));
vi.mock('@openheaders/ui/shared/sync/graphql-request-write-client', () => ({
  applyGraphqlRequestCreate: writes.applyGraphqlRequestCreate,
}));

const { useSaveUnsavedRequestFlow } = await import('@openheaders/ui/workbench/hooks/useSaveUnsavedRequestFlow');

const COLLECTION: Collection = {
  schemaVersion: 5,
  uid: 'col00001',
  name: 'Checkout',
  path: 'requests/checkout-col00001',
  variables: [],
  pinnedEnvironmentIds: [],
  defaultEnvironmentId: null,
};

const AT = { uid: 'req00001', name: 'New Request', path: unsavedRequestPath('New Request', 'req00001') };

const A_GRPC_REQUEST: UnsavedRequest = { kind: 'grpc', request: buildEmptyGrpcRequest(AT) };

const KINDS: readonly (readonly [string, UnsavedRequest, Mock])[] = [
  ['a gRPC request', A_GRPC_REQUEST, writes.applyGrpcRequestCreate],
  [
    'a Socket.IO request',
    { kind: 'websocket', request: buildEmptyWebSocketRequest({ ...AT, flavor: 'socketio' }) },
    writes.applyWebSocketRequestCreate,
  ],
  ['an MQTT request', { kind: 'mqtt', request: buildEmptyMqttRequest(AT) }, writes.applyMqttRequestCreate],
  ['a GraphQL request', { kind: 'graphql', request: buildEmptyGraphqlRequest(AT) }, writes.applyGraphqlRequestCreate],
];

function flowOver(workspaceId: string | null = 'ws000001') {
  const updateTab = vi.fn();
  const { result } = renderHook(() =>
    useSaveUnsavedRequestFlow({ requestCollections: [COLLECTION], workspaceId, surfaceId: 'workbench', updateTab }),
  );
  return { updateTab, flow: () => result.current };
}

beforeEach(() => {
  for (const write of Object.values(writes)) {
    write.mockReset();
    write.mockResolvedValue({ ok: true });
  }
});

describe('Save on a request no collection holds yet', () => {
  it.each(KINDS)('writes nothing by itself: it asks where %s goes, under its name', (_kind, unsaved) => {
    const { flow, updateTab } = flowOver();

    act(() => flow().handleSave('tab-1', unsaved));

    expect(flow().saveModalOpen).toBe(true);
    expect(flow().saveModalEntityName).toBe('New Request');
    for (const write of Object.values(writes)) expect(write).not.toHaveBeenCalled();
    expect(updateTab).not.toHaveBeenCalled();
  });

  it.each(KINDS)('writes %s once, under its own uid, into the picked collection', async (_kind, unsaved, write) => {
    const { flow, updateTab } = flowOver();
    act(() => flow().handleSave('tab-1', unsaved));

    await act(() => flow().handleSaveModalConfirm({ name: 'List orders', collectionId: COLLECTION.uid }));

    for (const each of Object.values(writes)) expect(each).toHaveBeenCalledTimes(each === write ? 1 : 0);
    expect(write).toHaveBeenCalledWith(
      { ...unsaved.request, name: 'List orders', path: 'requests/checkout-col00001/list-orders-req00001' },
      { workspaceId: 'ws000001', surfaceId: 'workbench' },
    );
    expect(updateTab).toHaveBeenCalledWith('tab-1', { label: 'List orders' });
    expect(flow().saveModalOpen).toBe(false);
  });

  it('writes into a folder where one is picked', async () => {
    const { flow } = flowOver();
    act(() => flow().handleSave('tab-1', A_GRPC_REQUEST));

    await act(() =>
      flow().handleSaveModalConfirm({
        name: 'List orders',
        collectionId: COLLECTION.uid,
        folderPath: 'requests/checkout-col00001/orders-fld00001',
      }),
    );

    expect(writes.applyGrpcRequestCreate).toHaveBeenCalledWith(
      expect.objectContaining({ path: 'requests/checkout-col00001/orders-fld00001/list-orders-req00001' }),
      expect.anything(),
    );
  });

  it('leaves the tab’s name alone where the workspace refuses the write, and closes the window', async () => {
    writes.applyGrpcRequestCreate.mockResolvedValue({ ok: false, reason: 'other' });
    const { flow, updateTab } = flowOver();
    act(() => flow().handleSave('tab-1', A_GRPC_REQUEST));

    await act(() => flow().handleSaveModalConfirm({ name: 'List orders', collectionId: COLLECTION.uid }));

    expect(updateTab).not.toHaveBeenCalled();
    expect(flow().saveModalOpen).toBe(false);
  });

  it('writes nothing where the picked collection is not the workspace’s, or no workspace is shown', async () => {
    const elsewhere = flowOver();
    act(() => elsewhere.flow().handleSave('tab-1', A_GRPC_REQUEST));
    await act(() => elsewhere.flow().handleSaveModalConfirm({ name: 'List orders', collectionId: 'col99999' }));

    const nowhere = flowOver(null);
    act(() => nowhere.flow().handleSave('tab-1', A_GRPC_REQUEST));
    await act(() => nowhere.flow().handleSaveModalConfirm({ name: 'List orders', collectionId: COLLECTION.uid }));

    for (const write of Object.values(writes)) expect(write).not.toHaveBeenCalled();
  });

  it('closes its window on Cancel with nothing written', () => {
    const { flow } = flowOver();
    act(() => flow().handleSave('tab-1', A_GRPC_REQUEST));

    act(() => flow().closeSaveModal());

    expect(flow().saveModalOpen).toBe(false);
    for (const write of Object.values(writes)) expect(write).not.toHaveBeenCalled();
  });
});

describe('a "+" that names no place', () => {
  function plus() {
    const openers = {
      openCreateRequestTab: vi.fn(),
      openCreateGrpcRequestTab: vi.fn(),
      openCreateWebSocketRequestTab: vi.fn(),
      openCreateMqttRequestTab: vi.fn(),
      openCreateGraphqlRequestTab: vi.fn(),
    };
    return { openers, create: renderHook(() => useCreateRequestOfKind(openers)).result.current };
  }

  it('opens each kind with no place named', () => {
    const { openers, create } = plus();

    create('http');
    create('grpc');
    create('websocket');
    create('socketio');
    create('mqtt');
    create('graphql');

    expect(openers.openCreateRequestTab.mock.calls).toEqual([[]]);
    expect(openers.openCreateGrpcRequestTab.mock.calls).toEqual([[]]);
    expect(openers.openCreateWebSocketRequestTab.mock.calls).toEqual([[{ flavor: 'raw' }], [{ flavor: 'socketio' }]]);
    expect(openers.openCreateMqttRequestTab.mock.calls).toEqual([[]]);
    expect(openers.openCreateGraphqlRequestTab.mock.calls).toEqual([[]]);
  });
});
