/**
 * What an undo is about to take, cut into the entries a "Not accepted"
 * record keeps: an item a part in a workspace's scope, with the writes
 * that place it in its parent's order, and a workspace a part in the
 * workspace list.
 */

import {
  COLLECTION_ENTITY_TYPE,
  ENVIRONMENT_ENTITY_TYPE,
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  EXTENSION_WORKSPACE_ID,
  EXTENSION_WORKSPACES_SET_PATH,
  FOLDER_ITEMS_PATH,
  GRAPHQL_REQUEST_ENTITY_TYPE,
  GRAPHQL_REQUEST_EXAMPLES_PATH,
  GRPC_REQUEST_ENTITY_TYPE,
  GRPC_REQUEST_EXAMPLES_PATH,
  GRPC_RESPONSE_EXAMPLE_ENTITY_TYPE,
  type MaterializedEntity,
  MQTT_REQUEST_ENTITY_TYPE,
  MQTT_REQUEST_EXAMPLES_PATH,
  MQTT_RESPONSE_EXAMPLE_ENTITY_TYPE,
  type MutationBody,
  type MutationEnvelope,
  REQUEST_COLLECTION_ENTITY_TYPE,
  REQUEST_ENTITY_TYPE,
  REQUEST_EXAMPLES_PATH,
  REQUEST_FOLDER_CHILDREN_PATH,
  REQUEST_FOLDER_ENTITY_TYPE,
  REQUEST_FOLDER_ITEMS_PATH,
  RESPONSE_EXAMPLE_ENTITY_TYPE,
  RULE_ENTITY_TYPE,
  TEMPLATE_COLLECTION_ENTITY_TYPE,
  TEMPLATE_ENTITY_TYPE,
  TEMPLATE_FOLDER_ITEMS_PATH,
  WEBSOCKET_REQUEST_ENTITY_TYPE,
  WEBSOCKET_REQUEST_EXAMPLES_PATH,
  WORKSPACE_ROOTS_ENTITY_TYPE,
  WORKSPACE_ROOTS_ID,
  WORKSPACE_ROOTS_REQUEST_COLLECTIONS_PATH,
  WORKSPACE_VARIABLES_ENTITY_TYPE,
  WS_RESPONSE_EXAMPLE_ENTITY_TYPE,
} from '@openheaders/core/sync';
import { describe, expect, it } from 'vitest';
import { refusedParts } from '../../../src/sync/refusal/not-accepted/parts';
import type { ItemReads } from '../../../src/sync/refusal/undo';

const WS = 'ws-1';
const JOHN = '0190a000-0000-7000-8000-00000000000a';

let clock = 1_000;

/** A write John Doe made on this host, as its log held it. */
const write = (mutationId: string, workspaceId: string, body: MutationBody): MutationEnvelope => ({
  mutationId,
  hlc: { physicalMs: clock++, logical: 0, nodeId: 'node-john' },
  origin: { surfaceId: 'workbench', deviceId: 'device-john', userId: JOHN },
  workspaceId,
  orgId: 'org-test',
  mutatorVersion: 1,
  body,
});

const asRead = (type: string, id: string, data: unknown): MaterializedEntity => ({ type, id, data, fieldOrigins: {} });

/** A scope's reads: the items it shows, and the ones it holds deleted, each `<kind>:<id>`. */
const readsOf = (shown: readonly MaterializedEntity[] = [], deleted: readonly string[] = []): ItemReads => ({
  materializeOne: (type, id) => shown.find((item) => item.type === type && item.id === id) ?? null,
  isTombstoned: (type, id) => deleted.includes(`${type}:${id}`),
});

describe("the parts of a workspace's scope", () => {
  const renamed = (mutationId: string, id: string, name: string): MutationEnvelope =>
    write(mutationId, WS, { kind: 'setField', type: ENVIRONMENT_ENTITY_TYPE, id, path: 'name', value: name });

  it('is one part an item, each with its own writes in order and its name as left', () => {
    const first = renamed('m-1', 'env00002', 'Live');
    const second = renamed('m-2', 'env00001', 'Test');
    const third = renamed('m-3', 'env00002', 'Prod');

    const parts = refusedParts(WS, {
      writes: [first, second, third],
      items: [],
      reads: readsOf([
        asRead(ENVIRONMENT_ENTITY_TYPE, 'env00002', { name: 'Prod' }),
        asRead(ENVIRONMENT_ENTITY_TYPE, 'env00001', { name: 'Test' }),
      ]),
    });

    expect(parts).toEqual([
      { workspaceId: WS, itemType: ENVIRONMENT_ENTITY_TYPE, itemId: 'env00002', name: 'Prod', writes: [first, third] },
      { workspaceId: WS, itemType: ENVIRONMENT_ENTITY_TYPE, itemId: 'env00001', name: 'Test', writes: [second] },
    ]);
  });

  it('has no name where the item did not read, and none where its data holds none', () => {
    const deleted = write('m-1', WS, { kind: 'delete', type: ENVIRONMENT_ENTITY_TYPE, id: 'env00001' });
    const variable = write('m-2', WS, {
      kind: 'setField',
      type: WORKSPACE_VARIABLES_ENTITY_TYPE,
      id: 'workspace-variables',
      path: 'note',
      value: 'kept',
    });

    const parts = refusedParts(WS, {
      writes: [deleted, variable],
      items: [],
      reads: readsOf(
        [asRead(WORKSPACE_VARIABLES_ENTITY_TYPE, 'workspace-variables', { note: 'kept' })],
        [`${ENVIRONMENT_ENTITY_TYPE}:env00001`],
      ),
    });

    expect(parts).toEqual([
      { workspaceId: WS, itemType: ENVIRONMENT_ENTITY_TYPE, itemId: 'env00001', writes: [deleted] },
      {
        workspaceId: WS,
        itemType: WORKSPACE_VARIABLES_ENTITY_TYPE,
        itemId: 'workspace-variables',
        writes: [variable],
      },
    ]);
    expect(parts.map((part) => 'name' in part)).toEqual([false, false]);
  });

  it('keeps two items of two kinds apart where they share an id', () => {
    const environment = renamed('m-1', 'shared01', 'Live');
    const variables = write('m-2', WS, {
      kind: 'setField',
      type: WORKSPACE_VARIABLES_ENTITY_TYPE,
      id: 'shared01',
      path: 'note',
      value: 'kept',
    });

    expect(refusedParts(WS, { writes: [environment, variables], items: [], reads: readsOf() })).toEqual([
      { workspaceId: WS, itemType: ENVIRONMENT_ENTITY_TYPE, itemId: 'shared01', writes: [environment] },
      { workspaceId: WS, itemType: WORKSPACE_VARIABLES_ENTITY_TYPE, itemId: 'shared01', writes: [variables] },
    ]);
  });
});

describe("a child's place in its parent's order", () => {
  const COLLECTION = 'col00001';
  const LOGIN = 'req00001';

  /** A slot's marker: a leaf's names its kind too. */
  type Marker = { uid: string; type?: string };
  const slotAdded = (mutationId: string, parentType: string, parentId: string, path: string, item: Marker) =>
    write(mutationId, WS, { kind: 'addToSet', type: parentType, id: parentId, path, itemId: item.uid, item });
  const slotRemoved = (mutationId: string, parentType: string, parentId: string, path: string, uid: string) =>
    write(mutationId, WS, { kind: 'removeFromSet', type: parentType, id: parentId, path, itemId: uid });
  const slotMoved = (mutationId: string, parentType: string, parentId: string, path: string, uid: string) =>
    write(mutationId, WS, { kind: 'moveBefore', type: parentType, id: parentId, path, itemId: uid, orderKey: 'g' });

  it('keeps a new request and its slot in the collection as one part, the request', () => {
    const made = write('m-1', WS, {
      kind: 'create',
      type: REQUEST_ENTITY_TYPE,
      id: LOGIN,
      payload: { name: 'Log in' },
    });
    const placed = slotAdded('m-2', REQUEST_COLLECTION_ENTITY_TYPE, COLLECTION, REQUEST_FOLDER_ITEMS_PATH, {
      uid: LOGIN,
      type: REQUEST_ENTITY_TYPE,
    });

    const parts = refusedParts(WS, {
      writes: [made, placed],
      items: [],
      reads: readsOf([
        asRead(REQUEST_ENTITY_TYPE, LOGIN, { name: 'Log in' }),
        asRead(REQUEST_COLLECTION_ENTITY_TYPE, COLLECTION, { name: 'My Requests' }),
      ]),
    });

    expect(parts).toEqual([
      { workspaceId: WS, itemType: REQUEST_ENTITY_TYPE, itemId: LOGIN, name: 'Log in', writes: [made, placed] },
    ]);
  });

  it('reads the kind of a slot added off its marker where the request is not there to read', () => {
    const placed = slotAdded('m-1', REQUEST_COLLECTION_ENTITY_TYPE, COLLECTION, REQUEST_FOLDER_ITEMS_PATH, {
      uid: LOGIN,
      type: GRPC_REQUEST_ENTITY_TYPE,
    });

    expect(refusedParts(WS, { writes: [placed], items: [], reads: readsOf() })).toEqual([
      { workspaceId: WS, itemType: GRPC_REQUEST_ENTITY_TYPE, itemId: LOGIN, writes: [placed] },
    ]);
  });

  it("keeps a deleted rule and its slot's removal as one part, the rule", () => {
    const unplaced = slotRemoved('m-1', COLLECTION_ENTITY_TYPE, COLLECTION, FOLDER_ITEMS_PATH, 'rule0001');
    const deleted = write('m-2', WS, { kind: 'delete', type: RULE_ENTITY_TYPE, id: 'rule0001' });

    const parts = refusedParts(WS, {
      writes: [unplaced, deleted],
      items: [],
      reads: readsOf(
        [asRead(COLLECTION_ENTITY_TYPE, COLLECTION, { name: 'My Rules' })],
        [`${RULE_ENTITY_TYPE}:rule0001`],
      ),
    });

    expect(parts).toEqual([
      { workspaceId: WS, itemType: RULE_ENTITY_TYPE, itemId: 'rule0001', writes: [unplaced, deleted] },
    ]);
  });

  it('keeps a request only moved as its own part, by the kind the scope shows that id of', () => {
    const moved = slotMoved('m-1', REQUEST_COLLECTION_ENTITY_TYPE, COLLECTION, REQUEST_FOLDER_ITEMS_PATH, LOGIN);

    const parts = refusedParts(WS, {
      writes: [moved],
      items: [],
      reads: readsOf([asRead(GRPC_REQUEST_ENTITY_TYPE, LOGIN, { name: 'Say hello' })]),
    });

    expect(parts).toEqual([
      { workspaceId: WS, itemType: GRPC_REQUEST_ENTITY_TYPE, itemId: LOGIN, name: 'Say hello', writes: [moved] },
    ]);
  });

  it("keeps a slot's removal with the request the scope holds deleted", () => {
    const unplaced = slotRemoved('m-1', REQUEST_COLLECTION_ENTITY_TYPE, COLLECTION, REQUEST_FOLDER_ITEMS_PATH, LOGIN);

    const parts = refusedParts(WS, {
      writes: [unplaced],
      items: [],
      reads: readsOf([], [`${REQUEST_ENTITY_TYPE}:${LOGIN}`]),
    });

    expect(parts).toEqual([{ workspaceId: WS, itemType: REQUEST_ENTITY_TYPE, itemId: LOGIN, writes: [unplaced] }]);
  });

  it('leaves a slot write with its parent where the scope holds its child under no kind', () => {
    const unplaced = slotRemoved('m-1', REQUEST_COLLECTION_ENTITY_TYPE, COLLECTION, REQUEST_FOLDER_ITEMS_PATH, LOGIN);

    const parts = refusedParts(WS, {
      writes: [unplaced],
      items: [],
      reads: readsOf([asRead(REQUEST_COLLECTION_ENTITY_TYPE, COLLECTION, { name: 'My Requests' })]),
    });

    expect(parts).toEqual([
      {
        workspaceId: WS,
        itemType: REQUEST_COLLECTION_ENTITY_TYPE,
        itemId: COLLECTION,
        name: 'My Requests',
        writes: [unplaced],
      },
    ]);
  });

  it('keeps a new collection and its slot in the workspace roots as one part, the collection', () => {
    const made = write('m-1', WS, {
      kind: 'create',
      type: REQUEST_COLLECTION_ENTITY_TYPE,
      id: COLLECTION,
      payload: { name: 'New Requests Collection' },
    });
    const placed = slotAdded(
      'm-2',
      WORKSPACE_ROOTS_ENTITY_TYPE,
      WORKSPACE_ROOTS_ID,
      WORKSPACE_ROOTS_REQUEST_COLLECTIONS_PATH,
      { uid: COLLECTION },
    );

    const parts = refusedParts(WS, {
      writes: [made, placed],
      items: [],
      reads: readsOf([asRead(REQUEST_COLLECTION_ENTITY_TYPE, COLLECTION, { name: 'New Requests Collection' })]),
    });

    expect(parts).toEqual([
      {
        workspaceId: WS,
        itemType: REQUEST_COLLECTION_ENTITY_TYPE,
        itemId: COLLECTION,
        name: 'New Requests Collection',
        writes: [made, placed],
      },
    ]);
  });

  it('keeps a folder moved in its collection, and an example placed in its request, each as its own part', () => {
    const folder = slotMoved(
      'm-1',
      REQUEST_COLLECTION_ENTITY_TYPE,
      COLLECTION,
      REQUEST_FOLDER_CHILDREN_PATH,
      'fol00001',
    );
    const example = slotAdded('m-2', REQUEST_ENTITY_TYPE, LOGIN, REQUEST_EXAMPLES_PATH, { uid: 'ex000001' });

    const parts = refusedParts(WS, { writes: [folder, example], items: [], reads: readsOf() });

    expect(parts).toEqual([
      { workspaceId: WS, itemType: REQUEST_FOLDER_ENTITY_TYPE, itemId: 'fol00001', writes: [folder] },
      { workspaceId: WS, itemType: RESPONSE_EXAMPLE_ENTITY_TYPE, itemId: 'ex000001', writes: [example] },
    ]);
  });

  it('leaves a set write that orders no child with the item it names', () => {
    const variable = write('m-1', WS, {
      kind: 'addToSet',
      type: ENVIRONMENT_ENTITY_TYPE,
      id: 'env00001',
      path: 'variables',
      itemId: 'var00001',
      item: { key: 'host' },
    });

    const parts = refusedParts(WS, {
      writes: [variable],
      items: [],
      reads: readsOf([asRead(ENVIRONMENT_ENTITY_TYPE, 'env00001', { name: 'Staging' })]),
    });

    expect(parts).toEqual([
      { workspaceId: WS, itemType: ENVIRONMENT_ENTITY_TYPE, itemId: 'env00001', name: 'Staging', writes: [variable] },
    ]);
  });

  it('keeps a WebSocket, an MQTT and a GraphQL request each as its own part, by the kind its marker says', () => {
    const webSocket = slotAdded('m-1', REQUEST_COLLECTION_ENTITY_TYPE, COLLECTION, REQUEST_FOLDER_ITEMS_PATH, {
      uid: 'req00002',
      type: WEBSOCKET_REQUEST_ENTITY_TYPE,
    });
    const mqtt = slotAdded('m-2', REQUEST_COLLECTION_ENTITY_TYPE, COLLECTION, REQUEST_FOLDER_ITEMS_PATH, {
      uid: 'req00003',
      type: MQTT_REQUEST_ENTITY_TYPE,
    });
    const graphql = slotAdded('m-3', REQUEST_COLLECTION_ENTITY_TYPE, COLLECTION, REQUEST_FOLDER_ITEMS_PATH, {
      uid: 'req00004',
      type: GRAPHQL_REQUEST_ENTITY_TYPE,
    });

    expect(refusedParts(WS, { writes: [webSocket, mqtt, graphql], items: [], reads: readsOf() })).toEqual([
      { workspaceId: WS, itemType: WEBSOCKET_REQUEST_ENTITY_TYPE, itemId: 'req00002', writes: [webSocket] },
      { workspaceId: WS, itemType: MQTT_REQUEST_ENTITY_TYPE, itemId: 'req00003', writes: [mqtt] },
      { workspaceId: WS, itemType: GRAPHQL_REQUEST_ENTITY_TYPE, itemId: 'req00004', writes: [graphql] },
    ]);
  });

  it('takes no kind from a marker that names one its set does not hold', () => {
    const placed = slotAdded('m-1', REQUEST_COLLECTION_ENTITY_TYPE, COLLECTION, REQUEST_FOLDER_ITEMS_PATH, {
      uid: LOGIN,
      type: RULE_ENTITY_TYPE,
    });

    expect(refusedParts(WS, { writes: [placed], items: [], reads: readsOf() })).toEqual([
      { workspaceId: WS, itemType: REQUEST_COLLECTION_ENTITY_TYPE, itemId: COLLECTION, writes: [placed] },
    ]);
  });

  it('keeps a folder moved inside a folder as its own part', () => {
    const moved = slotMoved('m-1', REQUEST_FOLDER_ENTITY_TYPE, 'fol00001', REQUEST_FOLDER_CHILDREN_PATH, 'fol00002');

    expect(refusedParts(WS, { writes: [moved], items: [], reads: readsOf() })).toEqual([
      { workspaceId: WS, itemType: REQUEST_FOLDER_ENTITY_TYPE, itemId: 'fol00002', writes: [moved] },
    ]);
  });

  it('keeps a template moved in its collection as its own part', () => {
    const moved = slotMoved('m-1', TEMPLATE_COLLECTION_ENTITY_TYPE, 'tcol0001', TEMPLATE_FOLDER_ITEMS_PATH, 'tpl00001');

    expect(refusedParts(WS, { writes: [moved], items: [], reads: readsOf() })).toEqual([
      { workspaceId: WS, itemType: TEMPLATE_ENTITY_TYPE, itemId: 'tpl00001', writes: [moved] },
    ]);
  });

  it('keeps an example placed in a gRPC, a WebSocket, an MQTT and a GraphQL request each as its own part', () => {
    const grpc = slotAdded('m-1', GRPC_REQUEST_ENTITY_TYPE, 'req00002', GRPC_REQUEST_EXAMPLES_PATH, {
      uid: 'ex000002',
    });
    const webSocket = slotAdded('m-2', WEBSOCKET_REQUEST_ENTITY_TYPE, 'req00003', WEBSOCKET_REQUEST_EXAMPLES_PATH, {
      uid: 'ex000003',
    });
    const mqtt = slotAdded('m-3', MQTT_REQUEST_ENTITY_TYPE, 'req00004', MQTT_REQUEST_EXAMPLES_PATH, {
      uid: 'ex000004',
    });
    const graphql = slotAdded('m-4', GRAPHQL_REQUEST_ENTITY_TYPE, 'req00005', GRAPHQL_REQUEST_EXAMPLES_PATH, {
      uid: 'ex000005',
    });

    const parts = refusedParts(WS, { writes: [grpc, webSocket, mqtt, graphql], items: [], reads: readsOf() });

    expect(parts).toEqual([
      { workspaceId: WS, itemType: GRPC_RESPONSE_EXAMPLE_ENTITY_TYPE, itemId: 'ex000002', writes: [grpc] },
      { workspaceId: WS, itemType: WS_RESPONSE_EXAMPLE_ENTITY_TYPE, itemId: 'ex000003', writes: [webSocket] },
      { workspaceId: WS, itemType: MQTT_RESPONSE_EXAMPLE_ENTITY_TYPE, itemId: 'ex000004', writes: [mqtt] },
      { workspaceId: WS, itemType: RESPONSE_EXAMPLE_ENTITY_TYPE, itemId: 'ex000005', writes: [graphql] },
    ]);
  });

  it("leaves a field's write at a set's path with the item it names", () => {
    const rewritten = write('m-1', WS, {
      kind: 'setField',
      type: REQUEST_COLLECTION_ENTITY_TYPE,
      id: COLLECTION,
      path: REQUEST_FOLDER_CHILDREN_PATH,
      value: [],
    });

    expect(refusedParts(WS, { writes: [rewritten], items: [], reads: readsOf() })).toEqual([
      { workspaceId: WS, itemType: REQUEST_COLLECTION_ENTITY_TYPE, itemId: COLLECTION, writes: [rewritten] },
    ]);
  });
});

describe('the parts of the workspace list', () => {
  const GLOBAL = EXTENSION_WORKSPACE_GLOBAL_SCOPE;
  const slot = (id: string, name: string) => ({ id, kind: 'team', name, orgId: 'org-test' });
  const set = (mutationId: string, id: string, name: string): MutationEnvelope =>
    write(mutationId, GLOBAL, {
      kind: 'addToSet',
      type: EXTENSION_WORKSPACE_ENTITY_TYPE,
      id: EXTENSION_WORKSPACE_ID,
      path: EXTENSION_WORKSPACES_SET_PATH,
      itemId: id,
      item: slot(id, name),
      orderKey: 'm',
    });
  const moved = (mutationId: string, id: string): MutationEnvelope =>
    write(mutationId, GLOBAL, {
      kind: 'moveBefore',
      type: EXTENSION_WORKSPACE_ENTITY_TYPE,
      id: EXTENSION_WORKSPACE_ID,
      path: EXTENSION_WORKSPACES_SET_PATH,
      itemId: id,
      orderKey: 'g',
    });
  const listAsLeft = (...slots: Array<ReturnType<typeof slot>>) => ({
    type: EXTENSION_WORKSPACE_ENTITY_TYPE,
    id: EXTENSION_WORKSPACE_ID,
    asLeft: asRead(EXTENSION_WORKSPACE_ENTITY_TYPE, EXTENSION_WORKSPACE_ID, { [EXTENSION_WORKSPACES_SET_PATH]: slots }),
  });

  it('is one part a workspace named, kept in that workspace, with its name from its slot as left', () => {
    const renameTeam = set('m-1', 'ws-team', 'Renamed');
    const moveDocs = moved('m-2', 'ws-docs');
    const flipTeam = set('m-3', 'ws-team', 'Renamed');

    const parts = refusedParts(GLOBAL, {
      writes: [renameTeam, moveDocs, flipTeam],
      items: [listAsLeft(slot('ws-team', 'Renamed'), slot('ws-docs', 'Docs'))],
      reads: readsOf(),
    });

    expect(parts).toEqual([
      {
        workspaceId: 'ws-team',
        itemType: EXTENSION_WORKSPACE_ENTITY_TYPE,
        itemId: 'ws-team',
        name: 'Renamed',
        writes: [renameTeam, flipTeam],
      },
      {
        workspaceId: 'ws-docs',
        itemType: EXTENSION_WORKSPACE_ENTITY_TYPE,
        itemId: 'ws-docs',
        name: 'Docs',
        writes: [moveDocs],
      },
    ]);
  });

  it('has no name where the list as left holds no slot of the workspace', () => {
    const moveDocs = moved('m-1', 'ws-docs');

    const parts = refusedParts(GLOBAL, {
      writes: [moveDocs],
      items: [listAsLeft(slot('ws-team', 'Team'))],
      reads: readsOf(),
    });

    expect(parts).toEqual([
      { workspaceId: 'ws-docs', itemType: EXTENSION_WORKSPACE_ENTITY_TYPE, itemId: 'ws-docs', writes: [moveDocs] },
    ]);
    expect('name' in parts[0]).toBe(false);
  });

  it('cuts a removal to the workspace it took off the list, with no name to read', () => {
    const removeTeam = write('m-1', GLOBAL, {
      kind: 'removeFromSet',
      type: EXTENSION_WORKSPACE_ENTITY_TYPE,
      id: EXTENSION_WORKSPACE_ID,
      path: EXTENSION_WORKSPACES_SET_PATH,
      itemId: 'ws-team',
    });

    const parts = refusedParts(GLOBAL, {
      writes: [removeTeam],
      items: [listAsLeft(slot('ws-docs', 'Docs'))],
      reads: readsOf(),
    });

    expect(parts).toEqual([
      { workspaceId: 'ws-team', itemType: EXTENSION_WORKSPACE_ENTITY_TYPE, itemId: 'ws-team', writes: [removeTeam] },
    ]);
  });

  it('throws where a write of the list names no workspace', () => {
    const stray = write('m-stray', GLOBAL, {
      kind: 'setField',
      type: EXTENSION_WORKSPACE_ENTITY_TYPE,
      id: EXTENSION_WORKSPACE_ID,
      path: 'activeId',
      value: 'ws-team',
    });

    expect(() => refusedParts(GLOBAL, { writes: [stray], items: [listAsLeft()], reads: readsOf() })).toThrow(
      'write m-stray of the workspace list names no workspace',
    );
  });
});
