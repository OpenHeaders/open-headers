/**
 * Phase C C13 — pending-out queue contract.
 *
 * The same cases over each queue this package can stand up: the
 * in-memory one and the browser hosts' IDB one, on the IndexedDB
 * stand-in. The node host's SQLite queue is pinned by the same cases in
 * its own package's suite.
 */

import { EXTENSION_WORKSPACE_GLOBAL_SCOPE, type MutationEnvelope } from '@openheaders/core/sync';
import { DEFAULT_REMOTE_ID, InMemoryPendingOutQueue, type PendingOutQueue } from '@openheaders/oracle/sync';
import {
  __closeIdbPendingOutQueueForTests,
  IdbPendingOutQueue,
} from '@openheaders/oracle-host-browser/sync/idb-pending-out-queue';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it } from 'vitest';

const env = (id: string, ms: number, nodeId = 'n0', workspaceId = 'ws-1'): MutationEnvelope => ({
  mutationId: id,
  hlc: { physicalMs: ms, logical: 0, nodeId },
  origin: { surfaceId: 's', deviceId: 'd' },
  workspaceId,
  orgId: 'org-test',
  mutatorVersion: 1,
  body: { kind: 'setField', type: 'rule', id: 'r1', path: 'name', value: id },
});

const collect = async (it: AsyncIterable<MutationEnvelope>): Promise<MutationEnvelope[]> => {
  const out: MutationEnvelope[] = [];
  for await (const e of it) out.push(e);
  return out;
};

const QUEUES: ReadonlyArray<readonly [string, () => PendingOutQueue]> = [
  ['InMemoryPendingOutQueue', () => new InMemoryPendingOutQueue()],
  ['IdbPendingOutQueue', () => new IdbPendingOutQueue()],
];

describe.each(QUEUES)('%s', (_name, makeQueue) => {
  let q: PendingOutQueue;

  beforeEach(() => {
    globalThis.indexedDB = new IDBFactory();
    __closeIdbPendingOutQueueForTests();
    q = makeQueue();
  });

  it('enqueue + drain returns envelopes oldest-first by HLC', async () => {
    await q.enqueue(DEFAULT_REMOTE_ID, env('m1', 1_000));
    await q.enqueue(DEFAULT_REMOTE_ID, env('m3', 3_000));
    await q.enqueue(DEFAULT_REMOTE_ID, env('m2', 2_000));
    const all = await collect(q.drain(DEFAULT_REMOTE_ID));
    expect(all.map((e) => e.mutationId)).toEqual(['m1', 'm2', 'm3']);
  });

  it('enqueue is idempotent on duplicate mutationId', async () => {
    await q.enqueue(DEFAULT_REMOTE_ID, env('m1', 1_000));
    await q.enqueue(DEFAULT_REMOTE_ID, env('m1', 1_000));
    expect(await q.size(DEFAULT_REMOTE_ID)).toBe(1);
  });

  it('ack removes one envelope; drain skips it', async () => {
    await q.enqueue(DEFAULT_REMOTE_ID, env('m1', 1_000));
    await q.enqueue(DEFAULT_REMOTE_ID, env('m2', 2_000));
    await q.ack(DEFAULT_REMOTE_ID, 'm1');
    expect(await q.has(DEFAULT_REMOTE_ID, 'm1')).toBe(false);
    expect((await collect(q.drain(DEFAULT_REMOTE_ID))).map((e) => e.mutationId)).toEqual(['m2']);
  });

  it('ackAll removes a list in one call', async () => {
    await q.enqueue(DEFAULT_REMOTE_ID, env('m1', 1_000));
    await q.enqueue(DEFAULT_REMOTE_ID, env('m2', 2_000));
    await q.enqueue(DEFAULT_REMOTE_ID, env('m3', 3_000));
    await q.ackAll(DEFAULT_REMOTE_ID, ['m1', 'm3', 'missing']);
    expect(await q.size(DEFAULT_REMOTE_ID)).toBe(1);
    expect(await q.has(DEFAULT_REMOTE_ID, 'm2')).toBe(true);
  });

  it('isolates per-remote queues', async () => {
    await q.enqueue('backend', env('m1', 1_000));
    await q.enqueue('daemon-lan', env('m2', 2_000));
    expect(await q.size('backend')).toBe(1);
    expect(await q.size('daemon-lan')).toBe(1);
    await q.ack('backend', 'm1');
    expect(await q.size('backend')).toBe(0);
    expect(await q.size('daemon-lan')).toBe(1);
  });

  it('drain is empty for an unseen remote', async () => {
    expect(await collect(q.drain('never'))).toEqual([]);
    expect(await q.size('never')).toBe(0);
  });

  it('drain across multiple workspaces under one remote preserves HLC order', async () => {
    await q.enqueue(DEFAULT_REMOTE_ID, env('m1', 1_000, 'n0', 'ws-a'));
    await q.enqueue(DEFAULT_REMOTE_ID, env('m2', 500, 'n0', 'ws-b'));
    await q.enqueue(DEFAULT_REMOTE_ID, env('m3', 2_000, 'n0', 'ws-a'));
    const ids = (await collect(q.drain(DEFAULT_REMOTE_ID))).map((e) => e.mutationId);
    expect(ids).toEqual(['m2', 'm1', 'm3']);
  });

  it("the workspace list's write drains ahead of a later write of a workspace whose id sorts first", async () => {
    const made = '01a27118-a39f-7871-8808-a8d4bf649c56';
    await q.enqueue(DEFAULT_REMOTE_ID, env('inside', 2_000, 'n0', made));
    await q.enqueue(DEFAULT_REMOTE_ID, env('makes-it', 1_000, 'n0', EXTENSION_WORKSPACE_GLOBAL_SCOPE));
    const ids = (await collect(q.drain(DEFAULT_REMOTE_ID))).map((e) => e.mutationId);
    expect(ids).toEqual(['makes-it', 'inside']);
  });

  it('writes of one HLC drain by mutation id, whichever workspace each is of', async () => {
    await q.enqueue(DEFAULT_REMOTE_ID, env('m-b', 1_000, 'n0', 'ws-a'));
    await q.enqueue(DEFAULT_REMOTE_ID, env('m-a', 1_000, 'n0', 'ws-b'));
    const ids = (await collect(q.drain(DEFAULT_REMOTE_ID))).map((e) => e.mutationId);
    expect(ids).toEqual(['m-a', 'm-b']);
  });
});
