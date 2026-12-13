/**
 * The outbound plane's flush sends the workspace list's queued writes
 * ahead of every workspace's: a workspace made while the wire was down
 * leaves ahead of what was made inside it, whatever order the queue
 * drained them in.
 */

import { applyBackendActsMessage } from '@openheaders/core/backends';
import {
  clearIdentitySnapshot,
  ensureSyntheticIdentity,
  KNOWN_ACTS,
  recordJoinedOrg,
  refreshIdentitySnapshotFromHostStorage,
  SERVER_ACTS,
  setWorkspaceOrgsProvider,
  WORKSPACE_ACTS,
  wholeActsMessage,
} from '@openheaders/core/identity';
import { hostStorage, OH, setHostStorage } from '@openheaders/core/storage';
import {
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  LIVE_VALUE_ENTITY_TYPE,
  LIVE_VALUE_ID,
  LIVE_VALUE_VALUES_PATH,
  type MutationEnvelope,
  setExtensionWorkspace,
} from '@openheaders/core/sync';
import type { Org } from '@openheaders/core/types';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createOutboundMutationPlane,
  type OutboundMutationPlane,
} from '../../../src/sync/client/mutation-outbound-plane';
import { __resetOutboundGateForTests } from '../../../src/sync/outbound-gate';
import { InMemoryPendingOutQueue } from '../../../src/sync/pending-out-queue';
import { createHostStorageFake } from './_host-storage-fake';

const NOW = '2026-12-13T00:00:00.000Z';

const TEAM_ORG: Org = {
  id: '01900000-0000-7000-8000-0000000000bb',
  name: 'openheaders.io',
  hostKind: 'daemon',
  isPrivate: false,
};
const TEAM_SERVER = '01900000-0000-7000-8000-00000000aaaa';
const MADE_WHILE_OFF = '01900000-aaaa-7000-8000-000000000001';

let plane: OutboundMutationPlane;
let queue: InMemoryPendingOutQueue;
let sent: string[];

beforeEach(async () => {
  clearIdentitySnapshot();
  __resetOutboundGateForTests();
  setHostStorage(createHostStorageFake());
  await ensureSyntheticIdentity({ hostKind: 'browser', now: NOW });
  await hostStorage.set(OH.backends, [
    {
      id: TEAM_SERVER,
      label: '',
      url: 'wss://team.openheaders.io',
      authToken: '',
      autoConnect: true,
      enabled: true,
      addedAt: NOW,
      lastConnectedAt: null,
    },
  ]);
  await recordJoinedOrg(TEAM_ORG, TEAM_SERVER);
  setWorkspaceOrgsProvider(() => new Map([[MADE_WHILE_OFF, TEAM_ORG.id]]));
  await applyBackendActsMessage(
    TEAM_SERVER,
    wholeActsMessage({
      known: KNOWN_ACTS,
      server: [...SERVER_ACTS],
      lists: [[...WORKSPACE_ACTS]],
      workspaces: { [MADE_WHILE_OFF]: 0 },
    }),
  );
  await refreshIdentitySnapshotFromHostStorage();

  sent = [];
  queue = new InMemoryPendingOutQueue();
  plane = createOutboundMutationPlane({
    resolveBackendId: () => TEAM_SERVER,
    send: (_backendId, frame) => {
      const { envelope } = frame;
      if (typeof envelope === 'object' && envelope !== null && 'mutationId' in envelope) {
        sent.push(String(envelope.mutationId));
      }
      return true;
    },
    isConnected: () => true,
  });
  plane.setPendingOutQueue(queue);
});

afterEach(() => {
  __resetOutboundGateForTests();
  clearIdentitySnapshot();
});

/** The list's write that makes the workspace, stamped by the list's own clock. */
const makesTheWorkspace = (physicalMs: number): MutationEnvelope =>
  setExtensionWorkspace(
    {
      workspaceId: EXTENSION_WORKSPACE_GLOBAL_SCOPE,
      orgId: TEAM_ORG.id,
      hlc: { physicalMs, logical: 0, nodeId: 'node-list' },
      surfaceId: 'workbench',
      deviceId: 'device-page',
    },
    {
      slot: {
        id: MADE_WHILE_OFF,
        kind: 'team',
        name: 'Made while off',
        createdAt: NOW,
        updatedAt: NOW,
        orgId: TEAM_ORG.id,
      },
      orderKey: 'm',
    },
  ).batch.mutations[0];

/** A write made inside the workspace, stamped by the workspace's own clock. */
const madeInside = (mutationId: string, physicalMs: number): MutationEnvelope => ({
  mutationId,
  hlc: { physicalMs, logical: 0, nodeId: 'node-workspace' },
  origin: { surfaceId: 'workbench', deviceId: 'device-page' },
  workspaceId: MADE_WHILE_OFF,
  orgId: TEAM_ORG.id,
  mutatorVersion: 1,
  body: {
    kind: 'addToSet',
    type: LIVE_VALUE_ENTITY_TYPE,
    id: LIVE_VALUE_ID,
    path: LIVE_VALUE_VALUES_PATH,
    itemId: mutationId,
    item: { id: mutationId, value: 'fresh' },
  },
});

describe('a flush of a workspace made while the wire was down, and of what was made inside it', () => {
  it("sends the list's write first where the list's clock stamped it later than the workspace's writes", async () => {
    const makes = makesTheWorkspace(5_000);
    await queue.enqueue(TEAM_SERVER, madeInside('inside-1', 1_000));
    await queue.enqueue(TEAM_SERVER, madeInside('inside-2', 1_001));
    await queue.enqueue(TEAM_SERVER, makes);

    await plane.flush(TEAM_SERVER);

    expect(sent).toEqual([makes.mutationId, 'inside-1', 'inside-2']);
    expect(await queue.size(TEAM_SERVER)).toBe(0);
  });

  it("sends the workspace's writes behind it in the order the queue drained them", async () => {
    const makes = makesTheWorkspace(1_000);
    await queue.enqueue(TEAM_SERVER, madeInside('inside-late', 3_000));
    await queue.enqueue(TEAM_SERVER, makes);
    await queue.enqueue(TEAM_SERVER, madeInside('inside-early', 2_000));

    await plane.flush(TEAM_SERVER);

    expect(sent).toEqual([makes.mutationId, 'inside-early', 'inside-late']);
  });
});
