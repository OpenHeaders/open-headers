/**
 * A peer's mutation frame is held to its schema before the gate reads
 * it — the check a client makes of its back end's frames. A frame with
 * no workspace, no id or no body is dropped and answered as any drop
 * that is not about the person; one with the shape goes on to the gate,
 * which says its decision.
 */

import {
  bootstrapSyntheticIdentity,
  clearIdentitySnapshot,
  installIdentitySnapshot,
  type ResolvedAuditEntry,
  resetAuditSink,
  setAuditSink,
} from '@openheaders/core/identity';
import { SYNC_MUTATION_BATCH_TYPE, SYNC_MUTATION_TYPE } from '@openheaders/core/protocol';
import { type HostStorage, type StorageKey, setHostStorage } from '@openheaders/core/storage';
import { type MutationEnvelope, RULE_ENTITY_TYPE } from '@openheaders/core/sync';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { dispatchSyncRpc } from '../../src/rpc/sync-rpc';
import { __resetMutationStreamBridgeForTests } from '../../src/sync/mutation-stream-bridge';

const WORKSPACE = '01900000-aaaa-7000-8000-000000000001';
const PEER = { userId: '01900000-aaaa-7000-8000-000000000aaa' };
const NOW = '2026-12-01T00:00:00.000Z';

function emptyHostStorage(): HostStorage {
  const store = new Map<string, unknown>();
  const storage = {
    async get<T>(spec: StorageKey<T>): Promise<T | undefined> {
      return store.get(spec.key) as T | undefined;
    },
    async set<T>(spec: StorageKey<T>, value: T): Promise<void> {
      store.set(spec.key, value);
    },
    async remove(specs: StorageKey<unknown> | ReadonlyArray<StorageKey<unknown>>): Promise<void> {
      for (const spec of Array.isArray(specs) ? specs : [specs]) store.delete(spec.key);
    },
    subscribe() {
      return () => {};
    },
  };
  return storage as unknown as HostStorage;
}

let orgId: string;

const envelope = (): MutationEnvelope => ({
  mutationId: 'mutation-1',
  hlc: { physicalMs: 1_000, logical: 0, nodeId: 'node-peer' },
  origin: { surfaceId: 'workbench', deviceId: 'device-peer' },
  workspaceId: WORKSPACE,
  orgId,
  mutatorVersion: 1,
  body: { kind: 'setField', type: RULE_ENTITY_TYPE, id: 'rule0001', path: 'name', value: 'Renamed' },
});

const oneFrame = (sent: unknown) => ({ type: SYNC_MUTATION_TYPE, workspaceId: WORKSPACE, envelope: sent });
const batchFrame = (sent: readonly unknown[]) => ({
  type: SYNC_MUTATION_BATCH_TYPE,
  workspaceId: WORKSPACE,
  batch: { batchId: 'batch-1', mutations: sent },
});

const without = (field: keyof MutationEnvelope): Record<string, unknown> => {
  const { [field]: _dropped, ...rest } = envelope();
  return rest;
};

/** Each made at the case, once the server's Org is known: only the one field named is wrong. */
const MALFORMED: ReadonlyArray<readonly [what: string, sent: () => unknown]> = [
  ['names no workspace', () => without('workspaceId')],
  ['names an empty workspace', () => ({ ...envelope(), workspaceId: '' })],
  ['names a workspace that is no string', () => ({ ...envelope(), workspaceId: 7 })],
  ['has no id', () => without('mutationId')],
  ['has no body', () => without('body')],
  ['has a body that is no record', () => ({ ...envelope(), body: 'removeFromSet' })],
  ['is no record', () => null],
];

let audits: ResolvedAuditEntry[];

/** The reply a peer is sent, or the error the frame ended on. */
async function answerTo(frame: Record<string, unknown>): Promise<unknown> {
  const routed = dispatchSyncRpc(frame, PEER);
  if (routed === null) throw new Error('the frame was not owned');
  return routed.kind === 'sync' ? routed.response : routed.promise.catch((err: Error) => err);
}

beforeEach(async () => {
  clearIdentitySnapshot();
  __resetMutationStreamBridgeForTests();
  setHostStorage(emptyHostStorage());
  // The server's own Org is the envelopes': a frame with the shape passes the Org filter and reaches the gate.
  const own = await bootstrapSyntheticIdentity({ hostInstallId: 'host-install-1', hostKind: 'daemon', now: NOW });
  installIdentitySnapshot({ record: own, wras: [] });
  orgId = own.org.id;
  audits = [];
  setAuditSink((entry) => audits.push(entry));
});

afterEach(() => {
  resetAuditSink();
  clearIdentitySnapshot();
});

describe("a peer's mutation frame", () => {
  it('goes on to the gate where it has the shape: the gate says its decision of the peer', async () => {
    expect(await answerTo(oneFrame(envelope()))).toMatchObject({ ok: false, mutationIds: ['mutation-1'] });
    expect(audits).toHaveLength(1);

    audits.length = 0;
    const second = { ...envelope(), mutationId: 'mutation-2' };
    expect(await answerTo(batchFrame([second]))).toMatchObject({ ok: false, mutationIds: ['mutation-2'] });
    expect(audits).toHaveLength(1);
  });

  it.each(MALFORMED)('is dropped where its envelope %s: answered ok, and no gate is asked', async (_what, sent) => {
    expect(await answerTo(oneFrame(sent()))).toEqual({ ok: true });
    expect(audits).toEqual([]);
  });

  it.each(MALFORMED)('is dropped whole where one envelope of its batch %s', async (_what, sent) => {
    expect(await answerTo(batchFrame([envelope(), sent()]))).toEqual({ ok: true });
    expect(audits).toEqual([]);
  });

  it('is dropped where the frame itself names no workspace or carries no batch', async () => {
    expect(await answerTo({ type: SYNC_MUTATION_TYPE, envelope: envelope() })).toEqual({ ok: true });
    expect(await answerTo({ type: SYNC_MUTATION_BATCH_TYPE, workspaceId: WORKSPACE })).toEqual({ ok: true });
    expect(
      await answerTo({ type: SYNC_MUTATION_BATCH_TYPE, workspaceId: WORKSPACE, batch: { mutations: [] } }),
    ).toEqual({ ok: true });
    expect(audits).toEqual([]);
  });
});
