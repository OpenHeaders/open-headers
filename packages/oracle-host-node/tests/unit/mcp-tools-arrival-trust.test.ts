/**
 * Trust at arrival, the tools' door: where the host says this device
 * keeps trust, the default request collection a tool mints is held
 * before its seed, until the person at the device trusts it. A host
 * that does not say so — a server by itself — marks nothing, and a
 * write into a collection that stands marks nothing anywhere.
 */

import { setHostLogger } from '@openheaders/core/logger';
import { setHostStorage } from '@openheaders/core/storage';
import type { MutatorContext } from '@openheaders/core/sync';
import { seedRequestCollection } from '@openheaders/core/sync-builders/projections/request-collection-projection';
import type { Collection } from '@openheaders/core/types';
import { logger as consoleLogger } from '@openheaders/core/utils';
import { wsKeys } from '@openheaders/oracle/storage';
import {
  __initSyncServiceForTests,
  applySyncRequest,
  dispose as disposeSyncService,
  snapshotCollectionPostStates,
  snapshotRequestCollectionPostStates,
} from '@openheaders/oracle/sync/service';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { McpToolDefinition } from '../../src/mcp/registry';
import { createImportToolDefinitions } from '../../src/mcp/tools/import-tools';
import { createWriteToolDefinitions } from '../../src/mcp/tools/write-tools';
import { createHostStorageFake, type HostStorageFake } from './_host-storage-fake';
import { type AgentsToken, anAgentOfTheOperator } from './_operators-token';

const wsId = 'ws-mcp-arrival';
let CTX: AgentsToken;
const trustKey = wsKeys(wsId).arrivalTrust;
const CURL = "curl 'https://api.openheaders.io/v1/things'";

type Tools = Map<string, McpToolDefinition>;

const toolsOf = (keepsArrivalTrust: boolean | undefined): Tools =>
  new Map(
    [
      ...createWriteToolDefinitions(keepsArrivalTrust === undefined ? {} : { keepsArrivalTrust }),
      ...createImportToolDefinitions(keepsArrivalTrust === undefined ? {} : { keepsArrivalTrust }),
    ].map((tool) => [tool.name, tool]),
  );

/** A device a person is at, and a server by itself. */
const device = toolsOf(true);
const server = toolsOf(undefined);

function call(tools: Tools, name: string, args: Record<string, unknown>): Promise<unknown> {
  const tool = tools.get(name);
  if (!tool) throw new Error(`missing tool ${name}`);
  return tool.handler({ workspaceId: wsId, ...args }, CTX);
}

const save = (tools: Tools, args: Record<string, unknown> = {}): Promise<unknown> =>
  call(tools, 'requests_save', { request: { name: 'Ping', url: 'https://api.openheaders.io/ping' }, ...args });

const landed = (): Collection[] => snapshotRequestCollectionPostStates(wsId).map((ps) => ps.collection);

let storage: HostStorageFake;

/** The person's own collection, standing before a tool writes. */
async function seedOwnCollection(): Promise<Collection> {
  const collection: Collection = {
    schemaVersion: 5,
    uid: 'own00001',
    path: 'requests/own-own00001',
    name: 'Own',
    variables: [],
    pinnedEnvironmentIds: [],
    defaultEnvironmentId: null,
  };
  const ctx: MutatorContext = {
    workspaceId: wsId,
    orgId: 'org-test',
    hlc: { physicalMs: 1_000, logical: 0, nodeId: 'person' },
    surfaceId: 'workbench',
    deviceId: 'person-device',
  };
  const response = await applySyncRequest(
    { type: 'oh.sync.apply', batch: seedRequestCollection(collection, ctx) },
    'person',
  );
  if (!response.ok) throw new Error('collection seed failed');
  return collection;
}

beforeEach(async () => {
  setHostLogger(consoleLogger);
  storage = createHostStorageFake();
  setHostStorage(storage);
  CTX = await anAgentOfTheOperator();
  __initSyncServiceForTests(wsId);
});

afterEach(() => {
  disposeSyncService();
});

describe('a device that keeps trust at arrival', () => {
  it('holds the default collection requests_save mints', async () => {
    await save(device);

    expect(landed().map((collection) => collection.name)).toEqual(['My Requests']);
    expect(await storage.get(trustKey)).toEqual({ workspaceHeld: false, heldCollections: [landed()[0].uid] });
  });

  it('holds the default collection requests_import mints', async () => {
    await call(device, 'requests_import', { format: 'curl', content: CURL });

    expect(landed().map((collection) => collection.name)).toEqual(['My Requests']);
    expect(await storage.get(trustKey)).toEqual({ workspaceHeld: false, heldCollections: [landed()[0].uid] });
  });

  it('writes the mark before the collection is seeded', async () => {
    const landedAtMark: number[] = [];
    const set = storage.set.bind(storage);
    storage.set = async (spec, value) => {
      if (spec.key === trustKey.key) landedAtMark.push(landed().length);
      return set(spec, value);
    };

    await save(device);

    expect(landedAtMark).toEqual([0]);
    expect(landed()).toHaveLength(1);
  });

  it('makes nothing where the mark cannot be kept', async () => {
    const set = storage.set.bind(storage);
    storage.set = async (spec, value) => {
      if (spec.key === trustKey.key) throw new Error('storage is full');
      return set(spec, value);
    };

    await expect(save(device)).rejects.toThrow('storage is full');

    expect(landed()).toEqual([]);
  });

  it('marks nothing more for a later write into the collection it minted', async () => {
    await save(device);
    const first = await storage.get(trustKey);

    await save(device, { request: { name: 'Pong', url: 'https://api.openheaders.io/pong' } });
    await call(device, 'requests_import', { format: 'curl', content: CURL });

    expect(landed()).toHaveLength(1);
    expect(await storage.get(trustKey)).toEqual(first);
  });

  it('marks nothing for a write into a collection that stands, named or first', async () => {
    const own = await seedOwnCollection();

    await save(device, { collectionUid: own.uid });
    await save(device);
    await call(device, 'requests_import', { format: 'curl', content: CURL });

    expect(landed().map((collection) => collection.uid)).toEqual([own.uid]);
    expect(await storage.get(trustKey)).toBeUndefined();
  });

  it('marks nothing for the default rule collection a tool mints', async () => {
    await call(device, 'rules_create', {
      rule: {
        type: 'header',
        name: 'Auth',
        enabled: true,
        conditions: [{ type: 'url-filter', values: ['https://openheaders.io/*'] }],
        action: { requestHeaders: [{ headerName: 'X-A', operation: 'override', value: '1' }], responseHeaders: [] },
      },
    });

    expect(snapshotCollectionPostStates(wsId)).toHaveLength(1);
    expect(await storage.get(trustKey)).toBeUndefined();
  });
});

describe('a server by itself', () => {
  it('mints the default collection for requests_save and marks nothing', async () => {
    await save(server);

    expect(landed().map((collection) => collection.name)).toEqual(['My Requests']);
    expect(await storage.get(trustKey)).toBeUndefined();
  });

  it('mints the default collection for requests_import and marks nothing', async () => {
    await call(server, 'requests_import', { format: 'curl', content: CURL });

    expect(landed().map((collection) => collection.name)).toEqual(['My Requests']);
    expect(await storage.get(trustKey)).toBeUndefined();
  });

  it('marks nothing where the option is said off', async () => {
    await save(toolsOf(false));

    expect(landed()).toHaveLength(1);
    expect(await storage.get(trustKey)).toBeUndefined();
  });
});
