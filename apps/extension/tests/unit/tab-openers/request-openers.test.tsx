/**
 * The request family's openers.
 *
 * A request made inside a collection or folder is written by the press,
 * so for a person who may not make a request every such road goes quiet
 * here: no write, no tab. A request opened with no place named writes
 * nothing — it sends — so it opens for everyone: an HTTP request's new
 * tab and a copy of a request's tab, and every other kind's own tab,
 * holding the request until its Save.
 */

import type { Collection } from '@openheaders/core/types';
import { buildEmptyRequest } from '@openheaders/core/utils';
import type { RequestOpeners } from '@openheaders/ui/workbench/hooks/tab-openers/request-openers';
import type { TabOpenerContext } from '@openheaders/ui/workbench/hooks/tab-openers/shared';
import type { WorkbenchTab } from '@openheaders/ui/workbench/types';
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, type Mock, vi } from 'vitest';

const writes = vi.hoisted(() => ({
  applyRequestCreate: vi.fn(),
  applyGrpcRequestCreate: vi.fn(),
  applyWebSocketRequestCreate: vi.fn(),
  applyMqttRequestCreate: vi.fn(),
  applyGraphqlRequestCreate: vi.fn(),
}));
vi.mock('@openheaders/ui/shared/sync/request-write-client', () => ({
  applyRequestCreate: writes.applyRequestCreate,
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

const { useRequestOpeners } = await import('@openheaders/ui/workbench/hooks/tab-openers/request-openers');

const COLLECTION: Collection = {
  schemaVersion: 5,
  uid: 'col00001',
  name: 'Checkout',
  path: 'requests/checkout-col00001',
  variables: [],
  pinnedEnvironmentIds: [],
  defaultEnvironmentId: null,
};

const INSIDE = { collectionId: COLLECTION.uid };

interface AtOnceRoad {
  kind: string;
  write: Mock;
  press: (openers: RequestOpeners) => void;
  mode: WorkbenchTab['mode'];
}

const AT_ONCE_ROADS: AtOnceRoad[] = [
  {
    kind: 'an HTTP request',
    write: writes.applyRequestCreate,
    press: (openers) => openers.openCreateRequestTab(INSIDE),
    mode: 'request-edit',
  },
  {
    kind: 'a gRPC request',
    write: writes.applyGrpcRequestCreate,
    press: (openers) => openers.openCreateGrpcRequestTab(INSIDE),
    mode: 'grpc-edit',
  },
  {
    kind: 'a WebSocket request',
    write: writes.applyWebSocketRequestCreate,
    press: (openers) => openers.openCreateWebSocketRequestTab({ ...INSIDE, flavor: 'raw' }),
    mode: 'websocket-edit',
  },
  {
    kind: 'a Socket.IO request',
    write: writes.applyWebSocketRequestCreate,
    press: (openers) => openers.openCreateWebSocketRequestTab({ ...INSIDE, flavor: 'socketio' }),
    mode: 'websocket-edit',
  },
  {
    kind: 'an MQTT request',
    write: writes.applyMqttRequestCreate,
    press: (openers) => openers.openCreateMqttRequestTab(INSIDE),
    mode: 'mqtt-edit',
  },
  {
    kind: 'a GraphQL request',
    write: writes.applyGraphqlRequestCreate,
    press: (openers) => openers.openCreateGraphqlRequestTab(INSIDE),
    mode: 'graphql-edit',
  },
];

const PEOPLE: { who: string; mayCreateRequest: boolean }[] = [
  { who: 'a person who may make a request', mayCreateRequest: true },
  { who: 'a person who may not', mayCreateRequest: false },
];

function openersOver(mayCreateRequest: boolean) {
  const context: TabOpenerContext = {
    allTabs: [],
    addTab: vi.fn(),
    switchTab: vi.fn(),
    updateTab: vi.fn(),
    setPendingRenameTabId: vi.fn(),
  };
  const { result } = renderHook(() =>
    useRequestOpeners(
      { requestCollections: [COLLECTION], workspaceId: 'ws000001', surfaceId: 'workbench', mayCreateRequest },
      context,
    ),
  );
  return { context, openers: result.current };
}

beforeEach(() => {
  for (const write of Object.values(writes)) {
    write.mockReset();
    write.mockResolvedValue({ ok: true });
  }
});

describe('a request made inside a collection', () => {
  for (const { kind, write, press, mode } of AT_ONCE_ROADS) {
    it(`${kind} is written by the press, then its tab opens, for a person who may make one`, async () => {
      const { context, openers } = openersOver(true);
      press(openers);
      expect(write).toHaveBeenCalledTimes(1);
      expect(write).toHaveBeenCalledWith(
        expect.objectContaining({ path: expect.stringMatching(/^requests\/checkout-col00001\//) }),
        { workspaceId: 'ws000001', surfaceId: 'workbench' },
      );
      await vi.waitFor(() =>
        expect(context.addTab).toHaveBeenCalledWith(expect.objectContaining({ mode, dirty: false })),
      );
    });

    it(`${kind} goes quiet for a person who may not — nothing written, no tab`, () => {
      const { context, openers } = openersOver(false);
      press(openers);
      for (const each of Object.values(writes)) expect(each).not.toHaveBeenCalled();
      expect(context.addTab).not.toHaveBeenCalled();
    });
  }
});

interface NoPlaceRoad {
  kind: string;
  press: (openers: RequestOpeners) => void;
  mode: WorkbenchTab['mode'];
  idPrefix: string;
  held: 'grpc' | 'websocket' | 'mqtt' | 'graphql';
  request: Record<string, string>;
}

const NO_PLACE_ROADS: NoPlaceRoad[] = [
  {
    kind: 'a gRPC request',
    press: (openers) => openers.openCreateGrpcRequestTab(),
    mode: 'grpc-edit',
    idPrefix: 'grpc-request-',
    held: 'grpc',
    request: { name: 'New gRPC Request' },
  },
  {
    kind: 'a WebSocket request',
    press: (openers) => openers.openCreateWebSocketRequestTab({ flavor: 'raw' }),
    mode: 'websocket-edit',
    idPrefix: 'websocket-request-',
    held: 'websocket',
    request: { name: 'New WebSocket Request', flavor: 'raw' },
  },
  {
    kind: 'a Socket.IO request',
    press: (openers) => openers.openCreateWebSocketRequestTab({ flavor: 'socketio' }),
    mode: 'websocket-edit',
    idPrefix: 'websocket-request-',
    held: 'websocket',
    request: { name: 'New Socket.IO Request', flavor: 'socketio' },
  },
  {
    kind: 'an MQTT request',
    press: (openers) => openers.openCreateMqttRequestTab(),
    mode: 'mqtt-edit',
    idPrefix: 'mqtt-request-',
    held: 'mqtt',
    request: { name: 'New MQTT Request' },
  },
  {
    kind: 'a GraphQL request',
    press: (openers) => openers.openCreateGraphqlRequestTab(),
    mode: 'graphql-edit',
    idPrefix: 'graphql-request-',
    held: 'graphql',
    request: { name: 'New GraphQL Request' },
  },
];

describe('a request of another kind opened with no place named', () => {
  for (const { kind, press, mode, idPrefix, held, request } of NO_PLACE_ROADS) {
    for (const { who, mayCreateRequest } of PEOPLE) {
      it(`${kind} opens as its tab’s own, with nothing written, for ${who}`, () => {
        const { context, openers } = openersOver(mayCreateRequest);
        press(openers);

        for (const each of Object.values(writes)) expect(each).not.toHaveBeenCalled();
        expect(context.addTab).toHaveBeenCalledTimes(1);
        const tab = (context.addTab as Mock).mock.calls[0]?.[0] as WorkbenchTab;
        expect(tab).toMatchObject({ mode, dirty: false, label: request.name });
        expect(tab.unsavedRequest).toMatchObject({ kind: held, request });
        // The tab and the request share the uid a later Save writes under.
        expect(tab.id).toBe(`${idPrefix}${tab.unsavedRequest?.request.uid}`);
        expect(tab.unsavedRequest?.request.path).toMatch(/^requests\/draft\//);
        expect(context.setPendingRenameTabId).toHaveBeenCalledWith(tab.id);
      });
    }
  }
});

describe('an HTTP request’s new tab', () => {
  for (const { who, mayCreateRequest } of PEOPLE) {
    it(`opens with nothing written for ${who}`, () => {
      const { context, openers } = openersOver(mayCreateRequest);
      openers.openCreateRequestTab();
      expect(context.addTab).toHaveBeenCalledWith(expect.objectContaining({ mode: 'request-create', ruleType: 'GET' }));
      expect(writes.applyRequestCreate).not.toHaveBeenCalled();
    });

    it(`opens as a copy of a request’s tab for ${who}`, () => {
      const { uid, path, schemaVersion, ...content } = buildEmptyRequest({
        uid: 'req00001',
        name: 'List orders',
        path: 'requests/checkout-col00001/list-orders-req00001',
      });
      const { context, openers } = openersOver(mayCreateRequest);
      openers.openDuplicateRequestScratch(content);
      expect(context.addTab).toHaveBeenCalledWith(
        expect.objectContaining({ mode: 'request-create', draftName: 'List orders', seedRequestContent: content }),
      );
      expect(writes.applyRequestCreate).not.toHaveBeenCalled();
    });
  }
});
