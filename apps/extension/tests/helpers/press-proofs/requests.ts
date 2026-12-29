/**
 * The API Requests tree's presses, each through the write client its
 * control calls. A press a row of any request kind carries is made once
 * for every kind, so its row is held to all five. A spec tab's Generate
 * Collection and Update are here too: what they write is this tree's.
 */

import { withDefaultAuthConfig } from '@openheaders/core/auth-inheritance';
import {
  REQUEST_COLLECTION_ENTITY_TYPE,
  REQUEST_ENTITY_TYPE,
  REQUEST_FOLDER_ENTITY_TYPE,
} from '@openheaders/core/sync';
import type { Collection, ConcreteAuthConfig, SpecLink, Variable } from '@openheaders/core/types';
import {
  buildEmptyGraphqlRequest,
  buildEmptyGrpcRequest,
  buildEmptyMqttRequest,
  buildEmptyRequest,
  buildEmptyWebSocketRequest,
  generateUid,
  toFolderName,
} from '@openheaders/core/utils';
import { getTranslator } from '@openheaders/i18n';
import { getRequestCollectionSyncMirrorForWorkspace } from '@openheaders/ui/context/mirrors/request-collection-sync-mirror';
import { applyConvertRequestToGraphql } from '@openheaders/ui/shared/sync/convert-request-to-graphql';
import {
  applyGraphqlRequestCreate,
  applyGraphqlRequestDelete,
  applyGraphqlRequestUpdate,
} from '@openheaders/ui/shared/sync/graphql-request-write-client';
import {
  applyGrpcRequestCreate,
  applyGrpcRequestDelete,
  applyGrpcRequestUpdate,
} from '@openheaders/ui/shared/sync/grpc-request-write-client';
import {
  applyGrpcResponseExampleCreate,
  applyGrpcResponseExampleDelete,
  applyGrpcResponseExampleDuplicate,
  applyGrpcResponseExampleRename,
} from '@openheaders/ui/shared/sync/grpc-response-example-write-client';
import {
  applyMqttRequestCreate,
  applyMqttRequestDelete,
  applyMqttRequestUpdate,
} from '@openheaders/ui/shared/sync/mqtt-request-write-client';
import {
  applyMqttResponseExampleCreate,
  applyMqttResponseExampleDelete,
  applyMqttResponseExampleDuplicate,
  applyMqttResponseExampleRename,
} from '@openheaders/ui/shared/sync/mqtt-response-example-write-client';
import {
  applyRequestCollectionCreate,
  applyRequestCollectionDelete,
  applyRequestCollectionRename,
  applyRequestCollectionSetAuthPool,
  applyRequestCollectionSetSpecLink,
  applyRequestCollectionVariablesReplacement,
} from '@openheaders/ui/shared/sync/request-collection-write-client';
import {
  applyRequestFolderCreate,
  applyRequestFolderDelete,
  applyRequestFolderMove,
  applyRequestFolderRename,
} from '@openheaders/ui/shared/sync/request-folder-write-client';
import {
  applyRequestCreate,
  applyRequestDelete,
  applyRequestUpdate,
} from '@openheaders/ui/shared/sync/request-write-client';
import {
  applyResponseExampleCreate,
  applyResponseExampleDelete,
  applyResponseExampleDuplicate,
  applyResponseExampleRename,
} from '@openheaders/ui/shared/sync/response-example-write-client';
import { applySpecCreate } from '@openheaders/ui/shared/sync/spec-write-client';
import { applyTreeCollectionMove, applyTreeLeafMove } from '@openheaders/ui/shared/sync/tree-move-write-client';
import {
  applyWebSocketRequestCreate,
  applyWebSocketRequestDelete,
  applyWebSocketRequestUpdate,
} from '@openheaders/ui/shared/sync/websocket-request-write-client';
import {
  applyWsResponseExampleCreate,
  applyWsResponseExampleDelete,
  applyWsResponseExampleDuplicate,
  applyWsResponseExampleRename,
} from '@openheaders/ui/shared/sync/ws-response-example-write-client';
import { addSampleCollection } from '@openheaders/ui/workbench/add-sample-collection';
import { createBlankSpecSeed } from '@openheaders/ui/workbench/components/specs/spec-scaffold';
import { buildSampleCollectionPlan } from '@openheaders/ui/workbench/sample-collection';
import { savedGrpcExample, savedHttpExample, savedMqttExample, savedWebSocketExample } from '../saved-examples';
import { firstKey, landed, type ProofSlice, type WriteOptions } from './proof';

interface Minted {
  uid: string;
  path: string;
  name: string;
}

function mint(parentPath: string, name: string): Minted {
  const uid = generateUid();
  return { uid, path: `${parentPath}/${toFolderName(name, uid)}`, name };
}

type Write = Promise<{ ok: boolean }>;

/** One request kind: its create, its rename and its delete, as its rows' controls call them. */
interface RequestKind {
  create: (identity: Minted, opts: WriteOptions) => Write;
  rename: (uid: string, opts: WriteOptions) => Write;
  remove: (uid: string, opts: WriteOptions) => Write;
}

const RENAMED = { name: 'Renamed' };

const REQUEST_KINDS: readonly RequestKind[] = [
  {
    create: (identity, opts) => applyRequestCreate(buildEmptyRequest(identity), opts),
    rename: (uid, opts) => applyRequestUpdate(uid, RENAMED, opts),
    remove: (uid, opts) => applyRequestDelete(uid, opts),
  },
  {
    create: (identity, opts) => applyGrpcRequestCreate(buildEmptyGrpcRequest(identity), opts),
    rename: (uid, opts) => applyGrpcRequestUpdate(uid, RENAMED, opts),
    remove: (uid, opts) => applyGrpcRequestDelete(uid, opts),
  },
  {
    create: (identity, opts) =>
      applyWebSocketRequestCreate(buildEmptyWebSocketRequest({ ...identity, flavor: 'raw' }), opts),
    rename: (uid, opts) => applyWebSocketRequestUpdate(uid, RENAMED, opts),
    remove: (uid, opts) => applyWebSocketRequestDelete(uid, opts),
  },
  {
    create: (identity, opts) => applyMqttRequestCreate(buildEmptyMqttRequest(identity), opts),
    rename: (uid, opts) => applyMqttRequestUpdate(uid, RENAMED, opts),
    remove: (uid, opts) => applyMqttRequestDelete(uid, opts),
  },
  {
    create: (identity, opts) => applyGraphqlRequestCreate(buildEmptyGraphqlRequest(identity), opts),
    rename: (uid, opts) => applyGraphqlRequestUpdate(uid, RENAMED, opts),
    remove: (uid, opts) => applyGraphqlRequestDelete(uid, opts),
  },
];

/** A collection the page already shows: its mirror has it in hand before a row is pressed. */
async function aCollection(opts: WriteOptions, name = 'Requests') {
  const collection = landed(await applyRequestCollectionCreate({ name }, opts)).collection;
  await getRequestCollectionSyncMirrorForWorkspace(opts.workspaceId).hydrated;
  return collection;
}

async function aFolder(collectionUid: string, opts: WriteOptions): Promise<string> {
  const folderUid = generateUid();
  landed(
    await applyRequestFolderCreate(
      { folderUid, parent: { type: REQUEST_COLLECTION_ENTITY_TYPE, uid: collectionUid }, name: 'A folder' },
      opts,
    ),
  );
  return folderUid;
}

/** One request of every kind under `parentPath`, in the kinds' order. */
async function aRequestOfEveryKind(parentPath: string, opts: WriteOptions): Promise<Minted[]> {
  const made: Minted[] = [];
  for (const kind of REQUEST_KINDS) {
    const identity = mint(parentPath, 'A request');
    landed(await kind.create(identity, opts));
    made.push(identity);
  }
  return made;
}

async function anHttpRequest(parentPath: string, opts: WriteOptions): Promise<Minted> {
  const identity = mint(parentPath, 'A request');
  landed(await applyRequestCreate(buildEmptyRequest(identity), opts));
  return identity;
}

/** One saved response of each kind that keeps them: its uid, with the three presses its row carries. */
interface SavedExample {
  rename: (opts: WriteOptions) => Write;
  duplicate: (opts: WriteOptions) => Write;
  remove: (opts: WriteOptions) => Write;
}

async function aSavedExampleOfEveryKind(parentPath: string, opts: WriteOptions): Promise<SavedExample[]> {
  const http = mint(parentPath, 'HTTP');
  landed(await applyRequestCreate(buildEmptyRequest(http), opts));
  const httpExample = landed(
    await applyResponseExampleCreate({ requestPath: http.path, example: savedHttpExample(http.uid) }, opts),
  ).responseExample;

  const grpc = mint(parentPath, 'gRPC');
  landed(await applyGrpcRequestCreate(buildEmptyGrpcRequest(grpc), opts));
  const grpcExample = landed(
    await applyGrpcResponseExampleCreate({ grpcRequestPath: grpc.path, example: savedGrpcExample(grpc.uid) }, opts),
  ).grpcResponseExample;

  const webSocket = mint(parentPath, 'WebSocket');
  landed(await applyWebSocketRequestCreate(buildEmptyWebSocketRequest({ ...webSocket, flavor: 'raw' }), opts));
  const webSocketExample = landed(
    await applyWsResponseExampleCreate(
      { websocketRequestPath: webSocket.path, example: savedWebSocketExample(webSocket.uid) },
      opts,
    ),
  ).wsResponseExample;

  const mqtt = mint(parentPath, 'MQTT');
  landed(await applyMqttRequestCreate(buildEmptyMqttRequest(mqtt), opts));
  const mqttExample = landed(
    await applyMqttResponseExampleCreate({ mqttRequestPath: mqtt.path, example: savedMqttExample(mqtt.uid) }, opts),
  ).mqttResponseExample;

  return [
    {
      rename: (o) => applyResponseExampleRename(httpExample.uid, 'Renamed', o),
      duplicate: (o) => applyResponseExampleDuplicate(httpExample.uid, o),
      remove: (o) => applyResponseExampleDelete(httpExample.uid, o),
    },
    {
      rename: (o) => applyGrpcResponseExampleRename(grpcExample.uid, 'Renamed', o),
      duplicate: (o) => applyGrpcResponseExampleDuplicate(grpcExample.uid, o),
      remove: (o) => applyGrpcResponseExampleDelete(grpcExample.uid, o),
    },
    {
      rename: (o) => applyWsResponseExampleRename(webSocketExample.uid, 'Renamed', o),
      duplicate: (o) => applyWsResponseExampleDuplicate(webSocketExample.uid, o),
      remove: (o) => applyWsResponseExampleDelete(webSocketExample.uid, o),
    },
    {
      rename: (o) => applyMqttResponseExampleRename(mqttExample.uid, 'Renamed', o),
      duplicate: (o) => applyMqttResponseExampleDuplicate(mqttExample.uid, o),
      remove: (o) => applyMqttResponseExampleDelete(mqttExample.uid, o),
    },
  ];
}

/** A request of every kind, with the save its response's Save Response makes. */
async function aSaveResponseOfEveryKind(
  parentPath: string,
  opts: WriteOptions,
): Promise<Array<(opts: WriteOptions) => Write>> {
  const http = mint(parentPath, 'HTTP');
  landed(await applyRequestCreate(buildEmptyRequest(http), opts));
  const graphql = mint(parentPath, 'GraphQL');
  landed(await applyGraphqlRequestCreate(buildEmptyGraphqlRequest(graphql), opts));
  const grpc = mint(parentPath, 'gRPC');
  landed(await applyGrpcRequestCreate(buildEmptyGrpcRequest(grpc), opts));
  const webSocket = mint(parentPath, 'WebSocket');
  landed(await applyWebSocketRequestCreate(buildEmptyWebSocketRequest({ ...webSocket, flavor: 'raw' }), opts));
  const mqtt = mint(parentPath, 'MQTT');
  landed(await applyMqttRequestCreate(buildEmptyMqttRequest(mqtt), opts));

  return [
    (o) => applyResponseExampleCreate({ requestPath: http.path, example: savedHttpExample(http.uid) }, o),
    (o) =>
      applyResponseExampleCreate(
        { requestPath: graphql.path, example: { ...savedHttpExample(graphql.uid), requestKind: 'graphql' } },
        o,
      ),
    (o) => applyGrpcResponseExampleCreate({ grpcRequestPath: grpc.path, example: savedGrpcExample(grpc.uid) }, o),
    (o) =>
      applyWsResponseExampleCreate(
        { websocketRequestPath: webSocket.path, example: savedWebSocketExample(webSocket.uid) },
        o,
      ),
    (o) => applyMqttResponseExampleCreate({ mqttRequestPath: mqtt.path, example: savedMqttExample(mqtt.uid) }, o),
  ];
}

const A_VARIABLE: Variable = {
  uid: generateUid(),
  name: 'baseUrl',
  type: 'default',
  value: 'https://api.openheaders.io',
};
const AN_AUTH: ConcreteAuthConfig = { type: 'bearer', token: '{{token}}' };

/** What ties a generated collection to a spec the workspace holds. */
async function aSpecLink(opts: WriteOptions): Promise<SpecLink> {
  const spec = landed(await applySpecCreate({ spec: createBlankSpecSeed('A spec') }, opts)).spec;
  return { specUid: spec.uid, sourceHash: 'the-saved-text' };
}

/** A collection's own variables and auth, as a spec's document gives them. */
async function setVariablesAndAuth(collection: Collection, opts: WriteOptions): Promise<void> {
  await applyRequestCollectionVariablesReplacement(collection.uid, [A_VARIABLE], [], opts);
  await applyRequestCollectionSetAuthPool(
    { collectionUid: collection.uid, ...withDefaultAuthConfig(collection, AN_AUTH, generateUid) },
    opts,
  );
}

export const REQUEST_PROOFS = {
  'request-collection.create': async (page) => () =>
    applyRequestCollectionCreate({ name: 'Requests' }, page.writeOptions()),
  'request-collection.rename': async (page) => {
    const collection = await aCollection(page.writeOptions());
    return () => applyRequestCollectionRename({ collectionUid: collection.uid, name: 'Renamed' }, page.writeOptions());
  },
  'request-collection.delete': async (page) => {
    const collection = await aCollection(page.writeOptions());
    await aFolder(collection.uid, page.writeOptions());
    await aRequestOfEveryKind(collection.path, page.writeOptions());
    await aSavedExampleOfEveryKind(collection.path, page.writeOptions());
    return () => applyRequestCollectionDelete({ collectionUid: collection.uid }, page.writeOptions());
  },
  'request-folder.create': async (page) => {
    const collection = await aCollection(page.writeOptions());
    return () =>
      applyRequestFolderCreate(
        {
          folderUid: generateUid(),
          parent: { type: REQUEST_COLLECTION_ENTITY_TYPE, uid: collection.uid },
          name: 'A folder',
        },
        page.writeOptions(),
      );
  },
  'request-folder.rename': async (page) => {
    const collection = await aCollection(page.writeOptions());
    const folderUid = await aFolder(collection.uid, page.writeOptions());
    return () => applyRequestFolderRename({ folderUid, name: 'Renamed' }, page.writeOptions());
  },
  'request-folder.delete': async (page) => {
    const collection = await aCollection(page.writeOptions());
    const folderUid = await aFolder(collection.uid, page.writeOptions());
    return () =>
      applyRequestFolderDelete(
        { folderUid, parent: { type: REQUEST_COLLECTION_ENTITY_TYPE, uid: collection.uid } },
        page.writeOptions(),
      );
  },
  'request.create': async (page) => {
    const collection = await aCollection(page.writeOptions());
    return async () => {
      for (const kind of REQUEST_KINDS) {
        await kind.create(mint(collection.path, 'A request'), page.writeOptions());
      }
    };
  },
  'request.rename': async (page) => {
    const collection = await aCollection(page.writeOptions());
    const requests = await aRequestOfEveryKind(collection.path, page.writeOptions());
    return async () => {
      for (const [index, kind] of REQUEST_KINDS.entries()) {
        const request = requests[index];
        if (request !== undefined) await kind.rename(request.uid, page.writeOptions());
      }
    };
  },
  'request.delete': async (page) => {
    const collection = await aCollection(page.writeOptions());
    const requests = await aRequestOfEveryKind(collection.path, page.writeOptions());
    await aSavedExampleOfEveryKind(collection.path, page.writeOptions());
    return async () => {
      for (const [index, kind] of REQUEST_KINDS.entries()) {
        const request = requests[index];
        if (request !== undefined) await kind.remove(request.uid, page.writeOptions());
      }
    };
  },
  'request.convert-to-graphql': async (page) => {
    const collection = await aCollection(page.writeOptions());
    const identity = mint(collection.path, 'A query');
    landed(
      await applyRequestCreate(
        {
          ...buildEmptyRequest(identity),
          method: 'POST',
          url: 'https://api.openheaders.io/graphql',
          body: { type: 'graphql', content: 'query { viewer { id } }' },
        },
        page.writeOptions(),
      ),
    );
    landed(
      await applyResponseExampleCreate(
        { requestPath: identity.path, example: savedHttpExample(identity.uid) },
        page.writeOptions(),
      ),
    );
    return () => applyConvertRequestToGraphql(identity.uid, page.writeOptions());
  },
  'request-example.create': async (page) => {
    const collection = await aCollection(page.writeOptions());
    const saves = await aSaveResponseOfEveryKind(collection.path, page.writeOptions());
    return async () => {
      for (const save of saves) await save(page.writeOptions());
    };
  },
  'request-example.rename': async (page) => {
    const collection = await aCollection(page.writeOptions());
    const examples = await aSavedExampleOfEveryKind(collection.path, page.writeOptions());
    return async () => {
      for (const example of examples) await example.rename(page.writeOptions());
    };
  },
  'request-example.duplicate': async (page) => {
    const collection = await aCollection(page.writeOptions());
    const examples = await aSavedExampleOfEveryKind(collection.path, page.writeOptions());
    return async () => {
      for (const example of examples) await example.duplicate(page.writeOptions());
    };
  },
  'request-example.delete': async (page) => {
    const collection = await aCollection(page.writeOptions());
    const examples = await aSavedExampleOfEveryKind(collection.path, page.writeOptions());
    return async () => {
      for (const example of examples) await example.remove(page.writeOptions());
    };
  },
  'request-tree.move': async (page) => {
    const collection = await aCollection(page.writeOptions());
    const other = await aCollection(page.writeOptions(), 'Other requests');
    const folderUid = await aFolder(collection.uid, page.writeOptions());
    const request = await anHttpRequest(collection.path, page.writeOptions());
    return async () => {
      await applyTreeLeafMove(
        {
          entityType: REQUEST_ENTITY_TYPE,
          uid: request.uid,
          newParent: { type: REQUEST_FOLDER_ENTITY_TYPE, uid: folderUid },
          orderKey: firstKey(),
          oldParent: { type: REQUEST_COLLECTION_ENTITY_TYPE, uid: collection.uid },
        },
        page.writeOptions(),
      );
      await applyRequestFolderMove(
        {
          folderUid,
          newParent: { type: REQUEST_COLLECTION_ENTITY_TYPE, uid: other.uid },
          orderKey: firstKey(),
          oldParent: { type: REQUEST_COLLECTION_ENTITY_TYPE, uid: collection.uid },
        },
        page.writeOptions(),
      );
      await applyTreeCollectionMove({ tree: 'requests', uid: other.uid, orderKey: firstKey() }, page.writeOptions());
    };
  },
  // Generate Collection, as its four windows write between them: the collection with its
  // variables and auth, a folder, a request of every kind, the link.
  'spec.generate-collection': async (page) => {
    const specLink = await aSpecLink(page.writeOptions());
    return async () => {
      const opts = page.writeOptions();
      const collection = landed(await applyRequestCollectionCreate({ name: 'Generated' }, opts)).collection;
      await setVariablesAndAuth(collection, opts);
      await aFolder(collection.uid, opts);
      for (const kind of REQUEST_KINDS) await kind.create(mint(collection.path, 'A request'), opts);
      await applyRequestCollectionSetSpecLink({ collectionUid: collection.uid, specLink }, opts);
    };
  },
  // Update, at its fullest: a folder and a request added, a request changed, one removed,
  // the collection's variables and auth, the link.
  'spec.update-collection': async (page) => {
    const specLink = await aSpecLink(page.writeOptions());
    const collection = await aCollection(page.writeOptions(), 'Generated');
    const changed = await anHttpRequest(collection.path, page.writeOptions());
    const removed = await anHttpRequest(collection.path, page.writeOptions());
    landed(await applyRequestCollectionSetSpecLink({ collectionUid: collection.uid, specLink }, page.writeOptions()));
    return async () => {
      const opts = page.writeOptions();
      await aFolder(collection.uid, opts);
      await applyRequestCreate(buildEmptyRequest(mint(collection.path, 'Added')), opts);
      await applyRequestUpdate(changed.uid, { url: 'https://api.openheaders.io/users' }, opts);
      await applyRequestDelete(removed.uid, opts);
      await setVariablesAndAuth(collection, opts);
      await applyRequestCollectionSetSpecLink(
        { collectionUid: collection.uid, specLink: { ...specLink, sourceHash: 'a-later-text' } },
        opts,
      );
    };
  },
  'sample-collection.add': async (page) => () =>
    addSampleCollection({
      plan: buildSampleCollectionPlan(getTranslator('en')),
      name: 'Sample',
      withWorkflow: true,
      withApiKey: true,
      mayAdd: true,
      workspaceId: page.workspaceId,
      surfaceId: page.writeOptions().surfaceId,
    }),
} satisfies ProofSlice;
