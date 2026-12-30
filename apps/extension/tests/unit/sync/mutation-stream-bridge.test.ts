/**
 * Phase C C9 — host-neutral inbound mutation-stream bridge.
 *
 * Exercises the shared `applyInboundMutationEnvelope` /
 * `applyInboundMutationBatch` + seen-set used by every host (extension
 * SW, desktop main, daemon). Same shape as the extension's receiver
 * test but invoked at the oracle-package layer.
 */

import {
  DAEMON_ADMIN_FUNCTIONAL_ROLE,
  type IdentitySnapshot,
  type ResolvedAuditEntry,
  resetAuditSink,
  setAuditSink,
  WORKSPACE_CREATE_FUNCTIONAL_ROLE,
} from '@openheaders/core/identity';
import { hostStorage, OH } from '@openheaders/core/storage';
import {
  ACTIVE_WORKSPACE_ENTITY_TYPE,
  ACTIVE_WORKSPACE_ID,
  ACTIVE_WORKSPACE_PATH,
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  EXTENSION_WORKSPACE_ID,
  EXTENSION_WORKSPACES_SET_PATH,
  LAYOUT_STATE_ENTITY_TYPE,
  LAYOUT_STATE_ID,
  type MutationEnvelope,
  type MutatorContext,
  RULE_ENTITY_TYPE,
  setPerson,
} from '@openheaders/core/sync';
import { seedRule } from '@openheaders/core/sync-builders/projections/rule-projection';
import type { Rule } from '@openheaders/core/types';
import { generateUid } from '@openheaders/core/utils';
import {
  __resetMutationStreamBridgeForTests,
  __seenMutationStreamCountForTests,
  applyInboundMutationBatch,
  applyInboundMutationEnvelope,
  hasRecentlyApplied,
  setOracleHostHooks,
} from '@openheaders/oracle/sync';
import {
  __initGlobalSyncServiceForTests,
  disposeGlobal,
  getGlobalOracle,
} from '@openheaders/oracle/sync/global-service';
import { InMemoryMutationLog } from '@openheaders/oracle/sync/mutation-log';
import { InMemoryPendingIntents } from '@openheaders/oracle/sync/pending-intents';
import {
  __initSyncServiceForTests,
  applySyncRequest,
  dispose as disposeSyncService,
  getOracleForCurrentWorkspace,
  getOrCreateWorkspaceService,
  releaseWorkspaceService,
  snapshotPeoplePostStates,
} from '@openheaders/oracle/sync/service';
import {
  bootstrap as bootstrapWorkspaces,
  bridgeExtensionWorkspaceSyncEngine,
  getWorkspace,
  __resetForTests as resetWorkspaceStore,
} from '@openheaders/oracle/workspace/extension-workspace-store';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { installBackingStorage, installHostStorage, seedStorageMany } from '../../helpers/chrome-storage-backing';
import { clearTestIdentitySnapshot, installTestIdentitySnapshot } from '../../helpers/identity-snapshot';

const wsId = 'ws-bridge';
// The inbound bridge's receiver-side org filter (the unified-oracle model
// §6.1 / §6.3) drops envelopes whose `orgId` is outside the host's
// authorized Org set. Pin the test snapshot's home-org to the same
// `orgId` the ctx factory stamps so the in-trust-zone envelopes apply.
const TEST_ORG_ID = 'org-test';

const ctx = (ms: number, nodeId = 'peer'): MutatorContext => ({
  workspaceId: wsId,
  orgId: TEST_ORG_ID,
  hlc: { physicalMs: ms, logical: 0, nodeId },
  surfaceId: 's',
  deviceId: 'peer-device',
});

const PEER_USER_ID = '01900000-0000-7000-8000-0000000000fe';
const PEER_PRINCIPAL_ID = '01900000-0000-7000-8000-0000000000fd';

/**
 * Directory-user snapshot the daemon's per-frame resolution would hand
 * the bridge: the peer principal's grants only, no localAdmin, the
 * daemon's own Org as the sole org.
 */
function makePeerSnapshot(
  role: 'owner' | 'editor' | 'viewer' | null,
  opts: { functionalRoles?: string[]; localAdmin?: boolean } = {},
): IdentitySnapshot {
  const wraByWorkspaceId = new Map(
    role === null
      ? []
      : [
          [
            wsId,
            { id: '01900000-0000-7000-8000-0000000000fc', principalId: PEER_PRINCIPAL_ID, workspaceId: wsId, role },
          ],
        ],
  );
  return {
    user: { id: PEER_USER_ID, displayName: 'Peer', homeOrgId: TEST_ORG_ID, isStandalone: false },
    principal: { id: PEER_PRINCIPAL_ID, userId: PEER_USER_ID, orgId: TEST_ORG_ID },
    membership: {
      id: '01900000-0000-7000-8000-0000000000fb',
      userId: PEER_USER_ID,
      orgId: TEST_ORG_ID,
      primaryRole: 'member',
      functionalRoles: opts.functionalRoles ?? [],
    },
    ...(opts.localAdmin
      ? { localAdmin: { id: '01900000-0000-7000-8000-0000000000fa', userId: PEER_USER_ID, isLocal: true } }
      : {}),
    wraByWorkspaceId,
    orgs: new Map([[TEST_ORG_ID, { id: TEST_ORG_ID, name: 'Test Org', hostKind: 'daemon', isPrivate: false }]]),
  };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

async function logRows(log: InMemoryMutationLog): Promise<number> {
  let rows = 0;
  for await (const _ of log.readSince(null)) rows += 1;
  return rows;
}

const makeRule = (uid: string): Rule =>
  ({
    schemaVersion: 5,
    uid,
    path: `rules/x/${uid}`,
    type: 'header',
    name: 'r',
    enabled: true,
    conditions: [{ uid: 'cnd00001', kind: 'url-pattern', urlPattern: 'https://openheaders.io/*' }],
    action: {
      requestHeaders: [{ uid: 'hmd00001', headerName: 'X-A', operation: 'set', value: '1' }],
      responseHeaders: [],
    },
  }) as unknown as Rule;

beforeEach(() => {
  installTestIdentitySnapshot(TEST_ORG_ID);
  __initSyncServiceForTests(wsId);
  __resetMutationStreamBridgeForTests();
});

afterEach(() => {
  __resetMutationStreamBridgeForTests();
  disposeSyncService();
  clearTestIdentitySnapshot();
});

describe('applyInboundMutationEnvelope', () => {
  it('applies a peer envelope and records it in the seen set', async () => {
    const r = makeRule(generateUid());
    const envelope = seedRule(r, ctx(1_000)).mutations[0]!;

    expect(await applyInboundMutationEnvelope(envelope)).toEqual({ refused: null });
    expect(hasRecentlyApplied(envelope.mutationId)).toBe(true);
  });

  it('short-circuits a re-delivered envelope (idempotent)', async () => {
    const r = makeRule(generateUid());
    const envelope = seedRule(r, ctx(2_000)).mutations[0]!;

    await applyInboundMutationEnvelope(envelope);
    const after = __seenMutationStreamCountForTests();
    expect(await applyInboundMutationEnvelope(envelope)).toEqual({ refused: null });
    expect(__seenMutationStreamCountForTests()).toBe(after);
  });
});

describe('applyInboundMutationBatch', () => {
  it('applies every envelope and materializes the rule end-to-end', async () => {
    const r = makeRule(generateUid());
    const batch = seedRule(r, ctx(3_000));

    await applyInboundMutationBatch(batch);
    for (const env of batch.mutations) expect(hasRecentlyApplied(env.mutationId)).toBe(true);

    const oracle = getOracleForCurrentWorkspace();
    expect(oracle?.materializeOne(RULE_ENTITY_TYPE, r.uid)).toBeDefined();
  });

  it('short-circuits when every envelope is already known', async () => {
    const r = makeRule(generateUid());
    const batch = seedRule(r, ctx(4_000));

    await applyInboundMutationBatch(batch);
    const before = __seenMutationStreamCountForTests();
    await applyInboundMutationBatch(batch);
    expect(__seenMutationStreamCountForTests()).toBe(before);
  });

  it('a redelivered batch after a restart commits nothing: the log knows the ids, the seen set does not', async () => {
    const log = new InMemoryMutationLog();
    const intents = new InMemoryPendingIntents();
    const boot = async () => {
      __initSyncServiceForTests(wsId, { log, intents });
      const svc = getOrCreateWorkspaceService(wsId);
      await svc.hydrated;
      releaseWorkspaceService(wsId);
      await flush();
    };
    await boot();
    const r = makeRule(generateUid());
    const batch = seedRule(r, ctx(4_500));
    await applyInboundMutationBatch(batch);
    await flush();
    expect(await logRows(log)).toBe(batch.mutations.length);

    __resetMutationStreamBridgeForTests();
    await boot();
    expect(hasRecentlyApplied(batch.mutations[0]!.mutationId)).toBe(false);
    // The fresh service replayed the log: the rule is back without a seed.
    expect(getOracleForCurrentWorkspace()?.materializeOne(RULE_ENTITY_TYPE, r.uid)).not.toBeNull();
    const rows = await logRows(log);
    expect(rows).toBe(batch.mutations.length);
    const pending = await intents.list();
    const broadcasts: string[] = [];
    setOracleHostHooks({ broadcastSyncEvent: (event) => broadcasts.push(event.envelope.mutationId) });
    try {
      await applyInboundMutationBatch(batch);
      await flush();
    } finally {
      setOracleHostHooks({});
    }

    expect(broadcasts).toEqual([]);
    expect(await logRows(log)).toBe(rows);
    expect(await intents.list()).toEqual(pending);
  });

  it('marks the batch as an echo DURING the apply broadcast (catch-up stream is not re-forwarded)', async () => {
    // The oracle publishes each broadcast synchronously inside the
    // apply — the exact moment every host's outbound forwarder consults
    // hasRecentlyApplied. The in-flight bracket must make the inbound
    // batch read as an echo right there, or the catch-up stream bounces
    // back to the backend once per envelope.
    const echoAtBroadcast: boolean[] = [];
    const originsAtBroadcast: Array<string | undefined> = [];
    setOracleHostHooks({
      broadcastSyncEvent: (event) => {
        echoAtBroadcast.push(hasRecentlyApplied(event.envelope.mutationId));
        originsAtBroadcast.push(event.applyOrigin);
      },
    });
    try {
      const r = makeRule(generateUid());
      const batch = seedRule(r, ctx(6_000));
      await applyInboundMutationBatch(batch);

      expect(echoAtBroadcast).toHaveLength(batch.mutations.length);
      expect(echoAtBroadcast.every(Boolean)).toBe(true);
      // Forwarders route by provenance: every event of a peer-sourced
      // apply must carry the inbound origin.
      expect(originsAtBroadcast.every((origin) => origin === 'inbound')).toBe(true);
      // Post-apply the ids live in the seen set proper.
      for (const env of batch.mutations) expect(hasRecentlyApplied(env.mutationId)).toBe(true);
    } finally {
      setOracleHostHooks({});
    }
  });

  it('leaves no echo marker behind when the apply throws (redelivery can retry)', async () => {
    // A mixed-workspace batch makes applySyncRequest throw after the
    // in-flight bracket opened — the finally must clear it so a later
    // redelivery of the same ids is not misread as an echo.
    const r = makeRule(generateUid());
    const batch = seedRule(r, ctx(7_000));
    const mixed = {
      batchId: batch.batchId,
      mutations: batch.mutations.map((env, i) => (i === 0 ? env : { ...env, workspaceId: 'ws-other' })),
    };

    await expect(applyInboundMutationBatch(mixed)).rejects.toThrow();
    for (const env of mixed.mutations) expect(hasRecentlyApplied(env.mutationId)).toBe(false);
    expect(__seenMutationStreamCountForTests()).toBe(0);
  });

  it('drops a host-local (layout) envelope at ingest — a peer cannot overwrite this host layout', async () => {
    // Mirror of the outbound gate's host-local floor: even if a peer
    // (old build, hostile) puts a layout-state envelope on the wire,
    // ingest refuses it before apply.
    const layoutEnvelope = {
      ...seedRule(makeRule(generateUid()), ctx(8_000)).mutations[0]!,
      mutationId: 'm-layout-inbound',
      body: {
        kind: 'setField' as const,
        type: LAYOUT_STATE_ENTITY_TYPE,
        id: LAYOUT_STATE_ID,
        path: 'layout',
        value: { panes: [] },
      },
    };

    expect(await applyInboundMutationEnvelope(layoutEnvelope)).toEqual({ refused: null });
    expect(hasRecentlyApplied(layoutEnvelope.mutationId)).toBe(false);
    const oracle = getOracleForCurrentWorkspace();
    expect(oracle?.materializeOne(LAYOUT_STATE_ENTITY_TYPE, LAYOUT_STATE_ID)).toBeFalsy();
  });

  it('drops a peer host active-workspace pointer at ingest — a peer never moves this host', async () => {
    // The pointer is host-local like the layout: a hub or peer that
    // put one on the wire (old build, hostile) cannot switch this
    // host's workspace through it.
    const pointerEnvelope: MutationEnvelope = {
      ...seedRule(makeRule(generateUid()), ctx(8_100)).mutations[0]!,
      mutationId: 'm-pointer-inbound',
      workspaceId: EXTENSION_WORKSPACE_GLOBAL_SCOPE,
      body: {
        kind: 'setField',
        type: ACTIVE_WORKSPACE_ENTITY_TYPE,
        id: ACTIVE_WORKSPACE_ID,
        path: ACTIVE_WORKSPACE_PATH,
        value: 'ws-from-peer',
      },
    };

    await applyInboundMutationEnvelope(pointerEnvelope);
    expect(hasRecentlyApplied(pointerEnvelope.mutationId)).toBe(false);
    expect(__seenMutationStreamCountForTests()).toBe(0);
  });

  describe('a record the server writes by itself (the people record)', () => {
    const john = { id: '01900000-0000-7000-8000-0000000000e1', name: 'John Doe', kind: 'user' };
    const aRow = (ms: number) => setPerson(ctx(ms), { person: john }).batch;

    it("drops a peer's write of it at ingest, with no refusal to tell — an editor's and the operator's alike", async () => {
      const editors = await applyInboundMutationBatch(aRow(8_200), {
        snapshot: makePeerSnapshot('editor'),
        userId: PEER_USER_ID,
      });
      const operators = await applyInboundMutationBatch(aRow(8_300), {
        snapshot: makePeerSnapshot(null, { localAdmin: true }),
        userId: PEER_USER_ID,
      });

      expect([editors, operators]).toEqual([{ refused: null }, { refused: null }]);
      expect(snapshotPeoplePostStates(wsId)).toEqual([]);
      expect(__seenMutationStreamCountForTests()).toBe(0);
    });

    it('drops it alone from a batch that carries other writes, and applies those', async () => {
      const r = makeRule(generateUid());
      const rule = seedRule(r, ctx(8_400));
      const mixed = { batchId: rule.batchId, mutations: [...rule.mutations, ...aRow(8_500).mutations] };

      await applyInboundMutationBatch(mixed, { snapshot: makePeerSnapshot('editor'), userId: PEER_USER_ID });

      expect(getOracleForCurrentWorkspace()?.materializeOne(RULE_ENTITY_TYPE, r.uid)).toBeTruthy();
      expect(snapshotPeoplePostStates(wsId)).toEqual([]);
    });

    it('takes it as sent on a client host, which is handed no actor', async () => {
      await applyInboundMutationBatch(aRow(8_600));

      expect(snapshotPeoplePostStates(wsId).map((entry) => entry.people.rows)).toEqual([[john]]);
    });
  });

  it('applies as the PEER actor when one is threaded — an editor grant admits the batch', async () => {
    const audits: ResolvedAuditEntry[] = [];
    setAuditSink((entry) => audits.push(entry));
    try {
      const r = makeRule(generateUid());
      const batch = seedRule(r, ctx(9_000));
      const answer = await applyInboundMutationBatch(batch, {
        snapshot: makePeerSnapshot('editor'),
        userId: PEER_USER_ID,
      });

      expect(answer).toEqual({ refused: null });
      const writeGate = audits.find((a) => a.capability === 'workspace.write' && a.workspaceId === wsId);
      expect(writeGate?.decision.allow).toBe(true);
      expect(writeGate?.actorUserId).toBe(PEER_USER_ID);
      for (const env of batch.mutations) expect(hasRecentlyApplied(env.mutationId)).toBe(true);
    } finally {
      resetAuditSink();
    }
  });

  it('stamps origin.userId from the actor credential at ingest — the frame claim never survives', async () => {
    // §23.6 attribution: the hub overwrites the peer's own origin
    // claim with the authenticated user, mirroring the awareness
    // stamp-at-ingest. The stamped id is what the mutation log, the
    // broadcast stream, and the workspace-tree commit path all see.
    const originsAtBroadcast: Array<string | undefined> = [];
    setOracleHostHooks({
      broadcastSyncEvent: (event) => {
        originsAtBroadcast.push(event.envelope.origin.userId);
      },
    });
    try {
      const r = makeRule(generateUid());
      const batch = seedRule(r, ctx(9_500));
      const claimed = {
        batchId: batch.batchId,
        mutations: batch.mutations.map((env) => ({
          ...env,
          origin: { ...env.origin, userId: 'spoofed-user' },
        })),
      };
      await applyInboundMutationBatch(claimed, { snapshot: makePeerSnapshot('editor'), userId: PEER_USER_ID });

      expect(originsAtBroadcast).toHaveLength(batch.mutations.length);
      expect(originsAtBroadcast.every((id) => id === PEER_USER_ID)).toBe(true);
    } finally {
      setOracleHostHooks({});
    }
  });

  it('applies a client-host batch (no actor) with the origin untouched', async () => {
    const originsAtBroadcast: Array<string | undefined> = [];
    setOracleHostHooks({
      broadcastSyncEvent: (event) => {
        originsAtBroadcast.push(event.envelope.origin.userId);
      },
    });
    try {
      const r = makeRule(generateUid());
      const batch = seedRule(r, ctx(9_700));
      await applyInboundMutationBatch(batch);

      expect(originsAtBroadcast).toHaveLength(batch.mutations.length);
      expect(originsAtBroadcast.every((id) => id === undefined)).toBe(true);
    } finally {
      setOracleHostHooks({});
    }
  });

  it('refuses + audits a viewer actor batch, answering what was asked — the daemon LocalAdmin never substitutes', async () => {
    const audits: ResolvedAuditEntry[] = [];
    setAuditSink((entry) => audits.push(entry));
    try {
      const r = makeRule(generateUid());
      const batch = seedRule(r, ctx(10_000));
      const answer = await applyInboundMutationBatch(batch, {
        snapshot: makePeerSnapshot('viewer'),
        userId: PEER_USER_ID,
      });

      expect(answer).toEqual({
        refused: {
          capability: 'workspace.write',
          act: 'rule:create',
          workspaceId: wsId,
          reason: 'insufficient-workspace-role',
        },
        scopeId: wsId,
        mutationIds: batch.mutations.map((env) => env.mutationId),
      });
      const writeGate = audits.find((a) => a.capability === 'workspace.write' && a.workspaceId === wsId);
      expect(writeGate?.decision).toEqual({ allow: false, reason: 'insufficient-workspace-role' });
      expect(writeGate?.act).toBe('rule:create');
      expect(writeGate?.actorUserId).toBe(PEER_USER_ID);
      for (const env of batch.mutations) expect(hasRecentlyApplied(env.mutationId)).toBe(false);
      const oracle = getOracleForCurrentWorkspace();
      expect(oracle?.materializeOne(RULE_ENTITY_TYPE, r.uid)).toBeFalsy();
    } finally {
      resetAuditSink();
    }
  });

  it('a null actor snapshot denies fail-closed (deactivated/wiped mid-connection)', async () => {
    const audits: ResolvedAuditEntry[] = [];
    setAuditSink((entry) => audits.push(entry));
    try {
      const r = makeRule(generateUid());
      const batch = seedRule(r, ctx(11_000));
      const answer = await applyInboundMutationBatch(batch, { snapshot: null, userId: PEER_USER_ID });

      expect(answer).toEqual({
        refused: { capability: 'workspace.write', workspaceId: wsId, reason: 'no-current-user' },
        scopeId: wsId,
        mutationIds: batch.mutations.map((env) => env.mutationId),
      });
      const writeGate = audits.find((a) => a.capability === 'workspace.write');
      expect(writeGate?.decision).toEqual({ allow: false, reason: 'no-current-user' });
      for (const env of batch.mutations) expect(hasRecentlyApplied(env.mutationId)).toBe(false);
    } finally {
      resetAuditSink();
    }
  });

  describe('global-scope subject gate (peer actor)', () => {
    // A workspace row for wsId must exist in the store: a slot write on
    // a KNOWN workspace is a `workspace.write` on that id, while an
    // unknown itemId is a CREATE gated on `workspace.create`. The global
    // sync service backs the create tests' real applies.
    beforeEach(async () => {
      installBackingStorage();
      await installHostStorage();
      seedStorageMany({
        'oh.workspaces': [
          {
            schemaVersion: 5,
            id: wsId,
            kind: 'personal',
            name: wsId,
            sortIndex: 0,
            createdAt: '2026-07-14T00:00:00.000Z',
            updatedAt: '2026-07-14T00:00:00.000Z',
            // Stored rows validate orgId as UUIDv7; the envelopes' short
            // TEST_ORG_ID never reaches this schema.
            orgId: '01900000-0000-7000-8000-0000000000aa',
          },
        ],
        'oh.runtimeActive.active': wsId,
      });
      await bootstrapWorkspaces({ seedOnEmpty: true });
      __initGlobalSyncServiceForTests({ log: new InMemoryMutationLog() });
      await bridgeExtensionWorkspaceSyncEngine();
    });

    afterEach(() => {
      disposeGlobal();
      resetWorkspaceStore();
    });

    const globalEnvelope = (ms: number, body: MutationEnvelope['body']): MutationEnvelope => ({
      mutationId: `m-global-${ms}`,
      hlc: { physicalMs: ms, logical: 0, nodeId: 'peer' },
      origin: { surfaceId: 's', deviceId: 'peer-device' },
      workspaceId: EXTENSION_WORKSPACE_GLOBAL_SCOPE,
      orgId: TEST_ORG_ID,
      mutatorVersion: 1,
      body,
    });

    const slotReplace = (ms: number): MutationEnvelope =>
      globalEnvelope(ms, {
        kind: 'addToSet',
        type: EXTENSION_WORKSPACE_ENTITY_TYPE,
        id: EXTENSION_WORKSPACE_ID,
        path: EXTENSION_WORKSPACES_SET_PATH,
        itemId: wsId,
        item: { id: wsId, name: 'renamed' },
      });

    const activeFlip = (ms: number): MutationEnvelope =>
      globalEnvelope(ms, {
        kind: 'setField',
        type: EXTENSION_WORKSPACE_ENTITY_TYPE,
        id: EXTENSION_WORKSPACE_ID,
        path: 'activeId',
        value: wsId,
      });

    it('routes a bundled list-row remove + host pointer flip to the global oracle as one batch', async () => {
      // A delete of the active workspace carries two global-scope
      // entity types; the router accepts the pair, the oracle's lock
      // chain covers both ids, and the pointer singleton materializes
      // from the bare setField (observable without a create).
      const remove = globalEnvelope(15_000, {
        kind: 'removeFromSet',
        type: EXTENSION_WORKSPACE_ENTITY_TYPE,
        id: EXTENSION_WORKSPACE_ID,
        path: EXTENSION_WORKSPACES_SET_PATH,
        itemId: 'ws-gone',
      });
      const flip = globalEnvelope(15_001, {
        kind: 'setField',
        type: ACTIVE_WORKSPACE_ENTITY_TYPE,
        id: ACTIVE_WORKSPACE_ID,
        path: ACTIVE_WORKSPACE_PATH,
        value: wsId,
      });
      const response = await applySyncRequest(
        {
          type: 'oh.sync.apply',
          batch: { batchId: 'b-global-bundle', mutations: [remove, flip] },
        },
        'person',
      );
      expect(response.ok).toBe(true);
      const pointer = getGlobalOracle()?.materializeOne(ACTIVE_WORKSPACE_ENTITY_TYPE, ACTIVE_WORKSPACE_ID);
      expect(pointer?.data).toMatchObject({ [ACTIVE_WORKSPACE_PATH]: wsId });
    });

    it('an editor of the slotted workspace may replace its slot (rename rides the grant)', async () => {
      const audits: ResolvedAuditEntry[] = [];
      setAuditSink((entry) => audits.push(entry));
      try {
        const batch = { batchId: 'b-global-1', mutations: [slotReplace(12_000)] };
        await applyInboundMutationBatch(batch, {
          snapshot: makePeerSnapshot('editor'),
          userId: PEER_USER_ID,
        }).catch(() => undefined); // no __global__ oracle in this rig; the gate decision is the pin
        const gate = audits.find((a) => a.capability === 'workspace.write' && a.workspaceId === wsId);
        expect(gate?.decision.allow).toBe(true);
        expect(gate?.actorUserId).toBe(PEER_USER_ID);
      } finally {
        resetAuditSink();
      }
    });

    it('a viewer cannot replace the slot', async () => {
      const audits: ResolvedAuditEntry[] = [];
      setAuditSink((entry) => audits.push(entry));
      try {
        const batch = { batchId: 'b-global-2', mutations: [slotReplace(13_000)] };
        const answer = await applyInboundMutationBatch(batch, {
          snapshot: makePeerSnapshot('viewer'),
          userId: PEER_USER_ID,
        });
        expect(answer).toEqual({
          // The refusal names the workspace renamed; its write lives in the list's scope.
          refused: {
            capability: 'workspace.write',
            act: 'workspace:update',
            workspaceId: wsId,
            reason: 'insufficient-workspace-role',
          },
          scopeId: EXTENSION_WORKSPACE_GLOBAL_SCOPE,
          mutationIds: [batch.mutations[0]!.mutationId],
        });
        const gate = audits.find((a) => a.capability === 'workspace.write' && a.workspaceId === wsId);
        expect(gate?.decision).toEqual({ allow: false, reason: 'insufficient-workspace-role' });
        expect(gate?.act).toBe('workspace:update');
        expect(hasRecentlyApplied(batch.mutations[0]!.mutationId)).toBe(false);
      } finally {
        resetAuditSink();
      }
    });

    it('subject-less global bodies (activeId flip) stay operator-only', async () => {
      const audits: ResolvedAuditEntry[] = [];
      setAuditSink((entry) => audits.push(entry));
      try {
        const batch = { batchId: 'b-global-3', mutations: [activeFlip(14_000)] };
        const answer = await applyInboundMutationBatch(batch, {
          snapshot: makePeerSnapshot('editor'),
          userId: PEER_USER_ID,
        });
        // The write names no workspace, and neither does the refusal.
        expect(answer).toEqual({
          refused: { capability: 'daemon.operator', reason: 'not-daemon-operator' },
          scopeId: EXTENSION_WORKSPACE_GLOBAL_SCOPE,
          mutationIds: [batch.mutations[0]!.mutationId],
        });
        // `daemon.operator`, not `daemon.admin` — the latter became a
        // grantable role and must not carry this (the front-door plan §4.4 / O6).
        const gate = audits.find((a) => a.capability === 'daemon.operator');
        expect(gate?.decision).toEqual({ allow: false, reason: 'not-daemon-operator' });
        expect(hasRecentlyApplied(batch.mutations[0]!.mutationId)).toBe(false);
      } finally {
        resetAuditSink();
      }
    });

    it('a daemon.admin role-holder is still refused the activeId flip', async () => {
      const audits: ResolvedAuditEntry[] = [];
      setAuditSink((entry) => audits.push(entry));
      try {
        const batch = { batchId: 'b-global-3b', mutations: [activeFlip(14_500)] };
        await applyInboundMutationBatch(batch, {
          snapshot: makePeerSnapshot('editor', { functionalRoles: [DAEMON_ADMIN_FUNCTIONAL_ROLE] }),
          userId: PEER_USER_ID,
        });
        const gate = audits.find((a) => a.capability === 'daemon.operator');
        expect(gate?.decision).toEqual({ allow: false, reason: 'not-daemon-operator' });
        expect(hasRecentlyApplied(batch.mutations[0]!.mutationId)).toBe(false);
      } finally {
        resetAuditSink();
      }
    });

    it('one denied body refuses the whole batch (all-or-nothing)', async () => {
      const audits: ResolvedAuditEntry[] = [];
      setAuditSink((entry) => audits.push(entry));
      try {
        const batch = { batchId: 'b-global-4', mutations: [slotReplace(15_000), activeFlip(16_000)] };
        const answer = await applyInboundMutationBatch(batch, {
          snapshot: makePeerSnapshot('editor'),
          userId: PEER_USER_ID,
        });
        // The refusal is the denied body's; the ids are the whole batch's.
        expect(answer).toEqual({
          refused: { capability: 'daemon.operator', reason: 'not-daemon-operator' },
          scopeId: EXTENSION_WORKSPACE_GLOBAL_SCOPE,
          mutationIds: batch.mutations.map((env) => env.mutationId),
        });
        for (const env of batch.mutations) expect(hasRecentlyApplied(env.mutationId)).toBe(false);
      } finally {
        resetAuditSink();
      }
    });

    const rowRemoval = (ms: number, itemId: string): MutationEnvelope =>
      globalEnvelope(ms, {
        kind: 'removeFromSet',
        type: EXTENSION_WORKSPACE_ENTITY_TYPE,
        id: EXTENSION_WORKSPACE_ID,
        path: EXTENSION_WORKSPACES_SET_PATH,
        itemId,
      });

    // Later than the rig's own boot writes, so an allowed removal wins its row.
    const afterBoot = () => Date.now() + 60_000;

    it("an editor's removal of the workspace's row is refused — the delete is the owner's alone", async () => {
      const audits: ResolvedAuditEntry[] = [];
      setAuditSink((entry) => audits.push(entry));
      try {
        const batch = { batchId: 'b-global-del-1', mutations: [rowRemoval(afterBoot(), wsId)] };
        const answer = await applyInboundMutationBatch(batch, {
          snapshot: makePeerSnapshot('editor'),
          userId: PEER_USER_ID,
        });
        expect(answer).toEqual({
          refused: {
            capability: 'workspace.write',
            act: 'workspace:delete',
            workspaceId: wsId,
            reason: 'insufficient-workspace-role',
          },
          scopeId: EXTENSION_WORKSPACE_GLOBAL_SCOPE,
          mutationIds: [batch.mutations[0]!.mutationId],
        });
        expect(audits.filter((a) => a.workspaceId === wsId)).toEqual([
          expect.objectContaining({
            actorUserId: PEER_USER_ID,
            capability: 'workspace.write',
            act: 'workspace:delete',
            decision: { allow: false, reason: 'insufficient-workspace-role' },
          }),
        ]);
        expect(hasRecentlyApplied(batch.mutations[0]!.mutationId)).toBe(false);
        expect(getWorkspace(wsId)).not.toBeNull();
      } finally {
        resetAuditSink();
      }
    });

    it("an owner's removal applies, judged on the one row that names the act", async () => {
      const audits: ResolvedAuditEntry[] = [];
      setAuditSink((entry) => audits.push(entry));
      try {
        const batch = { batchId: 'b-global-del-2', mutations: [rowRemoval(afterBoot(), wsId)] };
        const answer = await applyInboundMutationBatch(batch, {
          snapshot: makePeerSnapshot('owner'),
          userId: PEER_USER_ID,
        });
        expect(answer).toEqual({ refused: null });
        expect(audits.filter((a) => a.actorUserId === PEER_USER_ID && a.workspaceId === wsId)).toEqual([
          expect.objectContaining({
            capability: 'workspace.write',
            act: 'workspace:delete',
            decision: { allow: true },
          }),
        ]);
        expect(hasRecentlyApplied(batch.mutations[0]!.mutationId)).toBe(true);
        expect(getWorkspace(wsId)).toBeNull();
      } finally {
        resetAuditSink();
      }
    });

    it("an editor's rename bundled with a removal is dropped whole", async () => {
      const audits: ResolvedAuditEntry[] = [];
      setAuditSink((entry) => audits.push(entry));
      try {
        const at = afterBoot();
        const batch = { batchId: 'b-global-del-3', mutations: [slotReplace(at), rowRemoval(at + 1, wsId)] };
        await applyInboundMutationBatch(batch, { snapshot: makePeerSnapshot('editor'), userId: PEER_USER_ID });
        expect(audits.filter((a) => a.workspaceId === wsId).map((a) => [a.act, a.decision.allow])).toEqual([
          ['workspace:update', true],
          ['workspace:delete', false],
        ]);
        for (const env of batch.mutations) expect(hasRecentlyApplied(env.mutationId)).toBe(false);
        expect(getWorkspace(wsId)?.name).toBe(wsId);
      } finally {
        resetAuditSink();
      }
    });

    const workspaceCreate = (ms: number, id: string): MutationEnvelope =>
      globalEnvelope(ms, {
        kind: 'addToSet',
        type: EXTENSION_WORKSPACE_ENTITY_TYPE,
        id: EXTENSION_WORKSPACE_ID,
        path: EXTENSION_WORKSPACES_SET_PATH,
        itemId: id,
        item: {
          id,
          kind: 'personal',
          name: id,
          createdAt: '2026-07-14T00:00:00.000Z',
          updatedAt: '2026-07-14T00:00:00.000Z',
          orgId: TEST_ORG_ID,
        },
        orderKey: 'a2',
      });

    it('minting an unknown workspace gates on workspace.create — an ungranted member is refused', async () => {
      const audits: ResolvedAuditEntry[] = [];
      setAuditSink((entry) => audits.push(entry));
      try {
        // The editor WRA on wsId is irrelevant: the created id has no
        // WRA to judge, so the create verb is the only admission path.
        const batch = { batchId: 'b-global-5', mutations: [workspaceCreate(17_000, 'ws-created-a')] };
        const answer = await applyInboundMutationBatch(batch, {
          snapshot: makePeerSnapshot('editor'),
          userId: PEER_USER_ID,
        });
        expect(answer).toEqual({
          refused: {
            capability: 'workspace.create',
            act: 'workspace:create',
            workspaceId: 'ws-created-a',
            reason: 'workspace-create-not-granted',
          },
          scopeId: EXTENSION_WORKSPACE_GLOBAL_SCOPE,
          mutationIds: [batch.mutations[0]!.mutationId],
        });
        const gate = audits.find((a) => a.capability === 'workspace.create');
        expect(gate?.decision).toEqual({ allow: false, reason: 'workspace-create-not-granted' });
        expect(gate?.act).toBe('workspace:create');
        expect(gate?.workspaceId).toBe('ws-created-a');
        expect(hasRecentlyApplied(batch.mutations[0]!.mutationId)).toBe(false);
        expect(getWorkspace('ws-created-a')).toBeNull();
      } finally {
        resetAuditSink();
      }
    });

    it('a removal of a row this host does not hold is judged as a delete of it, never as a create', async () => {
      const audits: ResolvedAuditEntry[] = [];
      setAuditSink((entry) => audits.push(entry));
      try {
        const removal = globalEnvelope(17_500, {
          kind: 'removeFromSet',
          type: EXTENSION_WORKSPACE_ENTITY_TYPE,
          id: EXTENSION_WORKSPACE_ID,
          path: EXTENSION_WORKSPACES_SET_PATH,
          itemId: 'ws-never-here',
        });
        await applyInboundMutationBatch(
          { batchId: 'b-global-5b', mutations: [removal] },
          {
            snapshot: makePeerSnapshot(null, { functionalRoles: [WORKSPACE_CREATE_FUNCTIONAL_ROLE] }),
            userId: PEER_USER_ID,
          },
        );
        expect(audits.some((a) => a.capability === 'workspace.create')).toBe(false);
        const gate = audits.find((a) => a.capability === 'workspace.write' && a.workspaceId === 'ws-never-here');
        expect(gate?.act).toBe('workspace:delete');
        expect(gate?.decision.allow).toBe(false);
        expect(hasRecentlyApplied(removal.mutationId)).toBe(false);
      } finally {
        resetAuditSink();
      }
    });

    describe('a write no engine takes', () => {
      const BOBS = 'ws-bobs';
      const asTheOperator = { snapshot: makePeerSnapshot(null, { localAdmin: true }), userId: PEER_USER_ID };
      const asAnEditorOfTheirOwn = { snapshot: makePeerSnapshot('editor'), userId: PEER_USER_ID };

      /** A workspace the peer holds nothing on, made by the operator before the case. */
      beforeEach(async () => {
        await applyInboundMutationBatch(
          { batchId: 'b-bobs', mutations: [workspaceCreate(afterBoot(), BOBS)] },
          asTheOperator,
        );
        expect(getWorkspace(BOBS)).not.toBeNull();
      });

      it("drops a removal of another workspace's row sent under the peer's own workspace — it is never judged as an edit of theirs", async () => {
        const audits: ResolvedAuditEntry[] = [];
        setAuditSink((entry) => audits.push(entry));
        try {
          const underTheirOwn: MutationEnvelope = { ...rowRemoval(afterBoot() + 1, BOBS), workspaceId: wsId };
          const answer = await applyInboundMutationBatch(
            { batchId: 'b-out-of-scope', mutations: [underTheirOwn] },
            asAnEditorOfTheirOwn,
          );
          expect(answer).toEqual({ refused: null });
          expect(audits).toEqual([]);
          expect(hasRecentlyApplied(underTheirOwn.mutationId)).toBe(false);
          expect(getWorkspace(BOBS)).not.toBeNull();
        } finally {
          resetAuditSink();
        }
      });

      it('applies the writes of a batch that are sound and drops the one that is not', async () => {
        const rule = makeRule(generateUid());
        const sound = seedRule(rule, ctx(afterBoot() + 2)).mutations;
        const underTheirOwn: MutationEnvelope = { ...rowRemoval(afterBoot() + 3, BOBS), workspaceId: wsId };
        await applyInboundMutationBatch(
          { batchId: 'b-one-unsound', mutations: [...sound, underTheirOwn] },
          asAnEditorOfTheirOwn,
        );
        for (const env of sound) expect(hasRecentlyApplied(env.mutationId)).toBe(true);
        expect(hasRecentlyApplied(underTheirOwn.mutationId)).toBe(false);
        expect(getWorkspace(BOBS)).not.toBeNull();
      });

      it("drops a row named by no workspace id — the operator's own too", async () => {
        const removal = rowRemoval(afterBoot() + 4, '..');
        const answer = await applyInboundMutationBatch(
          { batchId: 'b-no-workspace-id', mutations: [removal] },
          asTheOperator,
        );
        expect(answer).toEqual({ refused: null });
        expect(hasRecentlyApplied(removal.mutationId)).toBe(false);
      });

      it('drops a slot added under one id that says another inside', async () => {
        const sayingAnother = globalEnvelope(afterBoot() + 5, {
          kind: 'addToSet',
          type: EXTENSION_WORKSPACE_ENTITY_TYPE,
          id: EXTENSION_WORKSPACE_ID,
          path: EXTENSION_WORKSPACES_SET_PATH,
          itemId: 'ws-created-d',
          item: {
            id: BOBS,
            kind: 'personal',
            name: 'taken',
            createdAt: '2026-07-14T00:00:00.000Z',
            updatedAt: '2026-07-14T00:00:00.000Z',
            orgId: TEST_ORG_ID,
          },
          orderKey: 'a3',
        });
        await applyInboundMutationBatch(
          { batchId: 'b-slot-says-another', mutations: [sayingAnother] },
          {
            snapshot: makePeerSnapshot(null, { functionalRoles: [WORKSPACE_CREATE_FUNCTIONAL_ROLE] }),
            userId: PEER_USER_ID,
          },
        );
        expect(hasRecentlyApplied(sayingAnother.mutationId)).toBe(false);
        expect(getWorkspace('ws-created-d')).toBeNull();
        expect(getWorkspace(BOBS)?.name).toBe(BOBS);
      });

      it("applies nothing of a batch whose envelopes name two scopes, each its own: the list's write is judged as the list's and refused", async () => {
        const rule = makeRule(generateUid());
        const inTheirOwn = seedRule(rule, ctx(afterBoot() + 6)).mutations;
        const inTheList = slotReplace(afterBoot() + 7);
        const answer = await applyInboundMutationBatch(
          { batchId: 'b-two-scopes', mutations: [...inTheirOwn, inTheList] },
          asAnEditorOfTheirOwn,
        );
        expect(answer.refused).toMatchObject({ act: 'workspace:create', workspaceId: wsId });
        for (const env of [...inTheirOwn, inTheList]) expect(hasRecentlyApplied(env.mutationId)).toBe(false);
        expect(getOracleForCurrentWorkspace()?.materializeOne(RULE_ENTITY_TYPE, rule.uid)).toBeFalsy();
        expect(getWorkspace(wsId)?.name).toBe(wsId);
      });

      it('is rejected where a batch enters an engine too, whoever sends it', () => {
        const underTheirOwn: MutationEnvelope = { ...rowRemoval(afterBoot() + 8, BOBS), workspaceId: wsId };
        expect(() =>
          applySyncRequest(
            { type: 'oh.sync.apply', batch: { batchId: 'b-page-out-of-scope', mutations: [underTheirOwn] } },
            'person',
          ),
        ).toThrow('a write whose envelope names a scope its kind does not live in');
        expect(getWorkspace(BOBS)).not.toBeNull();
      });
    });

    it('the workspace.create grant admits the mint and the creator lands an owner WRA', async () => {
      const audits: ResolvedAuditEntry[] = [];
      setAuditSink((entry) => audits.push(entry));
      try {
        const batch = { batchId: 'b-global-6', mutations: [workspaceCreate(18_000, 'ws-created-b')] };
        await applyInboundMutationBatch(batch, {
          snapshot: makePeerSnapshot(null, { functionalRoles: [WORKSPACE_CREATE_FUNCTIONAL_ROLE] }),
          userId: PEER_USER_ID,
        });
        const gate = audits.find((a) => a.capability === 'workspace.create');
        expect(gate?.decision).toEqual({ allow: true });
        expect(hasRecentlyApplied(batch.mutations[0]!.mutationId)).toBe(true);
        expect(getWorkspace('ws-created-b')).not.toBeNull();
        // The correctness half: without the owner WRA the creating user
        // could not read their own workspace back past the read filter.
        const wras = (await hostStorage.get(OH.workspaceRoleAssignments)) ?? [];
        expect(wras).toContainEqual(
          expect.objectContaining({ principalId: PEER_PRINCIPAL_ID, workspaceId: 'ws-created-b', role: 'owner' }),
        );
      } finally {
        resetAuditSink();
      }
    });

    it('a LocalAdmin actor mints without a directory WRA (the operator needs none)', async () => {
      const batch = { batchId: 'b-global-7', mutations: [workspaceCreate(19_000, 'ws-created-c')] };
      await applyInboundMutationBatch(batch, {
        snapshot: makePeerSnapshot(null, { localAdmin: true }),
        userId: PEER_USER_ID,
      });
      expect(hasRecentlyApplied(batch.mutations[0]!.mutationId)).toBe(true);
      expect(getWorkspace('ws-created-c')).not.toBeNull();
      const wras = (await hostStorage.get(OH.workspaceRoleAssignments)) ?? [];
      expect(wras.some((w) => w.principalId === PEER_PRINCIPAL_ID && w.workspaceId === 'ws-created-c')).toBe(false);
    });

    describe('visibility flip gate (the access-foundation plan §8 F5 — owner-flipped, audited)', () => {
      const slotFlip = (ms: number, visibility?: string): MutationEnvelope =>
        globalEnvelope(ms, {
          kind: 'addToSet',
          type: EXTENSION_WORKSPACE_ENTITY_TYPE,
          id: EXTENSION_WORKSPACE_ID,
          path: EXTENSION_WORKSPACES_SET_PATH,
          itemId: wsId,
          item: {
            id: wsId,
            kind: 'personal',
            name: wsId,
            createdAt: '2026-07-14T00:00:00.000Z',
            updatedAt: '2026-07-14T00:00:00.000Z',
            orgId: TEST_ORG_ID,
            ...(visibility !== undefined ? { visibility } : {}),
          },
        });

      it('an editor slot write that flips visibility is refused — write is not enough', async () => {
        const audits: ResolvedAuditEntry[] = [];
        setAuditSink((entry) => audits.push(entry));
        const flipped: string[] = [];
        setOracleHostHooks({ onWorkspaceVisibilityChanged: (id) => flipped.push(id) });
        try {
          const batch = { batchId: 'b-vis-1', mutations: [slotFlip(20_000, 'internal')] };
          const answer = await applyInboundMutationBatch(batch, {
            snapshot: makePeerSnapshot('editor'),
            userId: PEER_USER_ID,
          });
          expect(answer).toEqual({
            refused: {
              capability: 'daemon.workspace-visibility',
              act: 'workspace:visibility',
              workspaceId: wsId,
              reason: 'insufficient-workspace-role',
            },
            scopeId: EXTENSION_WORKSPACE_GLOBAL_SCOPE,
            mutationIds: [batch.mutations[0]!.mutationId],
          });
          const gate = audits.find((a) => a.capability === 'daemon.workspace-visibility');
          expect(gate?.decision).toEqual({ allow: false, reason: 'insufficient-workspace-role' });
          expect(gate?.act).toBe('workspace:visibility');
          expect(gate?.workspaceId).toBe(wsId);
          expect(gate?.actorUserId).toBe(PEER_USER_ID);
          expect(audits.find((a) => a.capability === 'workspace.write')?.act).toBe('workspace:update');
          expect(hasRecentlyApplied(batch.mutations[0]!.mutationId)).toBe(false);
          expect(flipped).toEqual([]);
        } finally {
          setOracleHostHooks({});
          resetAuditSink();
        }
      });

      it('an owner flip applies, stamps the allow row, and fires the post-apply hook', async () => {
        const audits: ResolvedAuditEntry[] = [];
        setAuditSink((entry) => audits.push(entry));
        const flipped: string[] = [];
        setOracleHostHooks({ onWorkspaceVisibilityChanged: (id) => flipped.push(id) });
        try {
          const batch = { batchId: 'b-vis-2', mutations: [slotFlip(21_000, 'internal')] };
          await applyInboundMutationBatch(batch, { snapshot: makePeerSnapshot('owner'), userId: PEER_USER_ID });
          const gate = audits.find((a) => a.capability === 'daemon.workspace-visibility');
          expect(gate?.decision).toEqual({ allow: true });
          expect(gate?.workspaceId).toBe(wsId);
          expect(hasRecentlyApplied(batch.mutations[0]!.mutationId)).toBe(true);
          expect(flipped).toEqual([wsId]);
        } finally {
          setOracleHostHooks({});
          resetAuditSink();
        }
      });

      it('a LocalAdmin actor flips without a WRA row (the operator holds the boot-reconcile owner rows anyway)', async () => {
        const flipped: string[] = [];
        setOracleHostHooks({ onWorkspaceVisibilityChanged: (id) => flipped.push(id) });
        try {
          const batch = { batchId: 'b-vis-3', mutations: [slotFlip(22_000, 'internal')] };
          await applyInboundMutationBatch(batch, {
            snapshot: makePeerSnapshot(null, { localAdmin: true }),
            userId: PEER_USER_ID,
          });
          expect(hasRecentlyApplied(batch.mutations[0]!.mutationId)).toBe(true);
          expect(flipped).toEqual([wsId]);
        } finally {
          setOracleHostHooks({});
        }
      });

      it('an unknown incoming value resolves private — no flip is judged and an editor slot write rides', async () => {
        // Both sides narrow through resolveWorkspaceVisibility: a stored
        // record with no visibility and an incoming 'from-the-future'
        // both mean private, so the tolerance law keeps the rename
        // working instead of refusing the payload.
        const audits: ResolvedAuditEntry[] = [];
        setAuditSink((entry) => audits.push(entry));
        const flipped: string[] = [];
        setOracleHostHooks({ onWorkspaceVisibilityChanged: (id) => flipped.push(id) });
        try {
          const batch = { batchId: 'b-vis-4', mutations: [slotFlip(23_000, 'from-the-future')] };
          await applyInboundMutationBatch(batch, { snapshot: makePeerSnapshot('editor'), userId: PEER_USER_ID });
          expect(audits.find((a) => a.capability === 'daemon.workspace-visibility')).toBeUndefined();
          expect(hasRecentlyApplied(batch.mutations[0]!.mutationId)).toBe(true);
          expect(flipped).toEqual([]);
        } finally {
          setOracleHostHooks({});
          resetAuditSink();
        }
      });
    });
  });

  it('runs the receiver-side workspace.write gate and audits the decision', async () => {
    // Symmetric with the extension SW receiver: every inbound batch is
    // gated on workspace.write for its workspace before apply. Synthetic
    // LocalAdmin allows; the audit entry is the wiring proof.
    const audits: ResolvedAuditEntry[] = [];
    setAuditSink((entry) => audits.push(entry));
    try {
      const r = makeRule(generateUid());
      const batch = seedRule(r, ctx(5_000));
      await applyInboundMutationBatch(batch);

      const writeGate = audits.find((a) => a.capability === 'workspace.write' && a.workspaceId === wsId);
      expect(writeGate).toBeDefined();
      expect(writeGate?.decision.allow).toBe(true);
      for (const env of batch.mutations) expect(hasRecentlyApplied(env.mutationId)).toBe(true);
    } finally {
      resetAuditSink();
    }
  });
});
