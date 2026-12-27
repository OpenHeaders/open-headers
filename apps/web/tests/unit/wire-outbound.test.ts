/**
 * The web tab's outbound wire and the writes it does not send: one the
 * leave gate withholds from the tab's person is handed to the sink
 * installed on the wire, and the named queued writes leave the cursor of
 * the tab's one back end. Runs against fake-indexeddb: the tab's real
 * host storage, fresh per case, with the team's Org bound to the serving
 * daemon as a join leaves it.
 */

import { IDBFactory } from 'fake-indexeddb';
import 'fake-indexeddb/auto';
import { applyBackendActsMessage } from '@openheaders/core/backends';
import {
  clearIdentitySnapshot,
  ensureSyntheticIdentity,
  KNOWN_ACTS,
  recordJoinedOrg,
  refreshIdentitySnapshotFromHostStorage,
  setPinnedBackendIds,
  setWorkspaceOrgsProvider,
  wholeActsMessage,
} from '@openheaders/core/identity';
import { setHostLogger } from '@openheaders/core/logger';
import { setHostStorage } from '@openheaders/core/storage';
import type { Org } from '@openheaders/core/types';
import {
  __resetOutboundGateForTests,
  InMemoryPendingOutQueue,
  type OracleSyncBroadcastEvent,
} from '@openheaders/oracle/sync';
import type { RefusedWrites } from '@openheaders/oracle/sync/refusal';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { IdbHostStorage } from '@/host/idb-host-storage';
import { WEB_DAEMON_BACKEND_ID } from '@/host/web-backend-id';
import {
  dropQueuedOverWire,
  forwardMutationOverWire,
  setWirePendingOutQueue,
  setWireSender,
  setWireWithheldSink,
} from '@/host/wire-outbound';

const TEAM: Org = { id: 'org-team', name: 'openheaders.io', hostKind: 'daemon', isPrivate: false };
const DOCS = 'ws-docs';

/** A write of "Docs" the tab's person made, as its commit is broadcast. */
const write = (mutationId: string, physicalMs: number): OracleSyncBroadcastEvent => ({
  envelope: {
    mutationId,
    hlc: { physicalMs, logical: 0, nodeId: 'tab' },
    origin: { surfaceId: 'workbench', deviceId: 'device-a' },
    workspaceId: DOCS,
    orgId: TEAM.id,
    mutatorVersion: 1,
    body: { kind: 'delete', type: 'rule', id: 'rule-1' },
  },
  outcome: { status: 'applied' },
});

const sendOverWire = vi.fn<(frame: Record<string, unknown>) => boolean>();

beforeAll(() => {
  setHostLogger({ error() {}, warn() {}, info() {}, debug() {} });
});

beforeEach(async () => {
  globalThis.indexedDB = new IDBFactory();
  setHostStorage(new IdbHostStorage());
  await ensureSyntheticIdentity({ hostKind: 'browser' });
  setPinnedBackendIds([WEB_DAEMON_BACKEND_ID]);
  await recordJoinedOrg(TEAM, WEB_DAEMON_BACKEND_ID);
  await refreshIdentitySnapshotFromHostStorage();
  __resetOutboundGateForTests();
  sendOverWire.mockReset();
  sendOverWire.mockReturnValue(true);
  setWireSender(sendOverWire);
});

afterEach(() => {
  setWireSender(() => false);
  setWirePendingOutQueue(null);
  setWireWithheldSink(null);
  __resetOutboundGateForTests();
  setWorkspaceOrgsProvider(null);
  setPinnedBackendIds([]);
  clearIdentitySnapshot();
});

describe("the web tab's outbound wire, a write the leave gate withholds from the person", () => {
  it('hands it to the sink installed on the wire, and sends nothing', async () => {
    setWorkspaceOrgsProvider(() => new Map([[DOCS, TEAM.id]]));
    await applyBackendActsMessage(
      WEB_DAEMON_BACKEND_ID,
      wholeActsMessage({ known: KNOWN_ACTS, server: [], lists: [['workspace:read']], workspaces: { [DOCS]: 0 } }),
    );
    await refreshIdentitySnapshotFromHostStorage();
    const taken: RefusedWrites[][] = [];
    setWireWithheldSink(async (refused) => {
      taken.push([...refused]);
    });

    forwardMutationOverWire(write('rule-removal', 1_000));

    expect(taken).toMatchObject([[{ scopeId: DOCS, mutationIds: ['rule-removal'] }]]);
    expect(sendOverWire).not.toHaveBeenCalled();
  });
});

describe("the web tab's outbound wire, the queued writes of a workspace that left the tab", () => {
  it("takes the named ones out of the cursor of the tab's one back end, and none for an Org bound nowhere", async () => {
    const queue = new InMemoryPendingOutQueue();
    setWirePendingOutQueue(queue);
    sendOverWire.mockReturnValue(false);
    forwardMutationOverWire(write('m-a', 1_000));
    forwardMutationOverWire(write('m-b', 2_000));
    await vi.waitFor(async () => expect(await queue.size(WEB_DAEMON_BACKEND_ID)).toBe(2));

    expect(await dropQueuedOverWire(TEAM.id, (envelope) => envelope.mutationId === 'm-a')).toBe(1);
    expect(await queue.has(WEB_DAEMON_BACKEND_ID, 'm-a')).toBe(false);
    expect(await queue.has(WEB_DAEMON_BACKEND_ID, 'm-b')).toBe(true);

    expect(await dropQueuedOverWire('org-bound-nowhere', () => true)).toBe(0);
    expect(await queue.size(WEB_DAEMON_BACKEND_ID)).toBe(1);
  });
});
