/**
 * The outbound plane's drop of queued writes — the writes of a workspace
 * that left this host: the ones picked leave the cursor of the back end
 * their Org routes to, the rest stay, nothing is sent and no sink is
 * told; and nothing is dropped without a queue or where the Org routes
 * nowhere.
 */

import { type MutationEnvelope, RULE_ENTITY_TYPE } from '@openheaders/core/sync';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  createOutboundMutationPlane,
  type OutboundMutationPlane,
} from '../../../src/sync/client/mutation-outbound-plane';
import { InMemoryPendingOutQueue } from '../../../src/sync/pending-out-queue';
import type { RefusedWrites } from '../../../src/sync/refusal/refused-writes';

const TEAM_ORG = '01900000-0000-7000-8000-0000000000bb';
const AN_ORG_BOUND_NOWHERE = '01900000-0000-7000-8000-0000000000cc';
const TEAM_SERVER = '01900000-0000-7000-8000-00000000aaaa';
const ANOTHER_SERVER = '01900000-0000-7000-8000-00000000bbbb';
const PAYMENTS = '01900000-aaaa-7000-8000-000000000001';
const DOCS = '01900000-aaaa-7000-8000-000000000002';

let plane: OutboundMutationPlane;
let queue: InMemoryPendingOutQueue;
let sent: string[];
let taken: RefusedWrites[][];

function queued(id: string, physicalMs: number, workspaceId: string): MutationEnvelope {
  return {
    mutationId: id,
    hlc: { physicalMs, logical: 0, nodeId: 'node-page' },
    origin: { surfaceId: 'workbench', deviceId: 'device-page' },
    workspaceId,
    orgId: TEAM_ORG,
    mutatorVersion: 1,
    body: { kind: 'setField', type: RULE_ENTITY_TYPE, id: 'rule0001', path: 'name', value: 'Renamed' },
  };
}

async function idsQueuedFor(backendId: string): Promise<string[]> {
  const ids: string[] = [];
  for await (const env of queue.drain(backendId)) ids.push(env.mutationId);
  return ids;
}

const ofPayments = (envelope: MutationEnvelope): boolean => envelope.workspaceId === PAYMENTS;

beforeEach(() => {
  sent = [];
  taken = [];
  queue = new InMemoryPendingOutQueue();
  plane = createOutboundMutationPlane({
    resolveBackendId: (orgId) => (orgId === TEAM_ORG ? TEAM_SERVER : null),
    send: (_backendId, frame) => {
      sent.push(String(frame.type));
      return true;
    },
    isConnected: () => true,
  });
  plane.setPendingOutQueue(queue);
  plane.setWithheldSink(async (refused) => {
    taken.push([...refused]);
  });
});

describe('the queued writes of a workspace that left this host', () => {
  it('leave the cursor of the back end their Org routes to, the rest staying, with nothing sent and no sink told', async () => {
    await queue.enqueue(TEAM_SERVER, queued('pay-1', 1_000, PAYMENTS));
    await queue.enqueue(TEAM_SERVER, queued('docs-1', 1_001, DOCS));
    await queue.enqueue(TEAM_SERVER, queued('pay-2', 1_002, PAYMENTS));

    expect(await plane.dropQueued(TEAM_ORG, ofPayments)).toBe(2);

    expect(await idsQueuedFor(TEAM_SERVER)).toEqual(['docs-1']);
    expect(sent).toEqual([]);
    expect(taken).toEqual([]);
  });

  it("leave another back end's cursor as it was", async () => {
    await queue.enqueue(TEAM_SERVER, queued('pay-1', 1_000, PAYMENTS));
    await queue.enqueue(ANOTHER_SERVER, queued('pay-elsewhere', 1_001, PAYMENTS));

    expect(await plane.dropQueued(TEAM_ORG, ofPayments)).toBe(1);

    expect(await idsQueuedFor(TEAM_SERVER)).toEqual([]);
    expect(await idsQueuedFor(ANOTHER_SERVER)).toEqual(['pay-elsewhere']);
  });

  it('are none where nothing queued is picked', async () => {
    await queue.enqueue(TEAM_SERVER, queued('docs-1', 1_000, DOCS));

    expect(await plane.dropQueued(TEAM_ORG, ofPayments)).toBe(0);

    expect(await idsQueuedFor(TEAM_SERVER)).toEqual(['docs-1']);
  });

  it('are none where the Org routes nowhere, and none without a queue', async () => {
    await queue.enqueue(TEAM_SERVER, queued('pay-1', 1_000, PAYMENTS));

    expect(await plane.dropQueued(AN_ORG_BOUND_NOWHERE, ofPayments)).toBe(0);
    plane.setPendingOutQueue(null);
    expect(await plane.dropQueued(TEAM_ORG, ofPayments)).toBe(0);

    expect(await idsQueuedFor(TEAM_SERVER)).toEqual(['pay-1']);
  });
});
