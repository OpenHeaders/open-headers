/**
 * The inbound bridge's gate, by who is judged: a client taking a batch
 * its back end sent asks whether its own person reads the workspace; a
 * hub judging a peer asks whether the peer may write it. Both are
 * audited under the name the gate has always had, and the own person's
 * no is answered whole, with the scope the batch was sent for.
 */

import {
  bootstrapSyntheticIdentity,
  clearIdentitySnapshot,
  type IdentitySnapshot,
  installIdentitySnapshot,
  type ResolvedAuditEntry,
  resetAuditSink,
  setAuditSink,
  type WorkspaceAct,
} from '@openheaders/core/identity';
import { type MutationBatch, RULE_ENTITY_TYPE } from '@openheaders/core/sync';
import type { SyntheticIdentityRecord } from '@openheaders/core/types';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { __resetMutationStreamBridgeForTests, applyInboundMutationBatch } from '../../src/sync/mutation-stream-bridge';

const WORKSPACE = '01900000-aaaa-7000-8000-000000000001';
const PEER_USER_ID = '01900000-aaaa-7000-8000-000000000aaa';
const PEER_PRINCIPAL_ID = '01900000-aaaa-7000-8000-000000000ccc';
const NOW = '2026-12-01T00:00:00.000Z';

let ownRecord: SyntheticIdentityRecord;
let ownUserId: string;
let ownOrgId: string;
let audits: ResolvedAuditEntry[];

beforeEach(async () => {
  clearIdentitySnapshot();
  __resetMutationStreamBridgeForTests();
  ownRecord = await bootstrapSyntheticIdentity({ hostInstallId: 'host-install-1', hostKind: 'browser', now: NOW });
  installIdentitySnapshot({ record: ownRecord, wras: [] });
  ownUserId = ownRecord.user.id;
  ownOrgId = ownRecord.org.id;
  audits = [];
  setAuditSink((entry) => audits.push(entry));
});

afterEach(() => {
  resetAuditSink();
  clearIdentitySnapshot();
});

function aBatchFromTheBackEnd(): MutationBatch {
  return {
    batchId: 'batch-1',
    mutations: [
      {
        mutationId: 'mutation-1',
        hlc: { physicalMs: 1_000, logical: 0, nodeId: 'node-server' },
        origin: { surfaceId: 'server', deviceId: 'device-server' },
        workspaceId: WORKSPACE,
        orgId: ownOrgId,
        mutatorVersion: 1,
        body: { kind: 'setField', type: RULE_ENTITY_TYPE, id: 'rule0001', path: 'name', value: 'Renamed' },
      },
    ],
  };
}

function aPeerWith(role: 'editor' | 'viewer'): IdentitySnapshot {
  return {
    user: { id: PEER_USER_ID, displayName: 'John Doe', homeOrgId: ownOrgId, isStandalone: false },
    principal: { id: PEER_PRINCIPAL_ID, userId: PEER_USER_ID, orgId: ownOrgId },
    membership: {
      id: '01900000-aaaa-7000-8000-000000000ddd',
      userId: PEER_USER_ID,
      orgId: ownOrgId,
      primaryRole: 'member',
      functionalRoles: [],
    },
    wraByWorkspaceId: new Map([
      [
        WORKSPACE,
        { id: '01900000-bbbb-7000-8000-000000000001', principalId: PEER_PRINCIPAL_ID, workspaceId: WORKSPACE, role },
      ],
    ]),
    orgs: new Map([[ownOrgId, { id: ownOrgId, name: 'openheaders.io', hostKind: 'daemon', isPrivate: false }]]),
  };
}

/** The gate runs ahead of the apply; no engine is loaded here, so what the apply then does is not this suite's. */
async function receive(batch: MutationBatch, actor?: Parameters<typeof applyInboundMutationBatch>[1]): Promise<void> {
  await applyInboundMutationBatch(batch, actor).catch(() => undefined);
}

describe("the inbound bridge's gate", () => {
  it("asks a client's own person whether they read the workspace, audited as the gate always was", async () => {
    await receive(aBatchFromTheBackEnd());

    expect(audits).toHaveLength(1);
    expect(audits[0]).toMatchObject({
      actorUserId: ownUserId,
      capability: 'workspace.write',
      act: 'workspace:read',
      workspaceId: WORKSPACE,
      decision: { allow: true },
    });
  });

  it('answers a batch its own person may not read with the refusal whole and the scope the batch was sent for', async () => {
    installIdentitySnapshot({
      record: ownRecord,
      wras: [],
      saidActsByWorkspaceId: new Map([[WORKSPACE, new Set<WorkspaceAct>()]]),
    });

    const answer = await applyInboundMutationBatch(aBatchFromTheBackEnd());

    expect(answer).toEqual({
      refused: {
        capability: 'workspace.write',
        act: 'workspace:read',
        workspaceId: WORKSPACE,
        reason: 'insufficient-workspace-role',
      },
      scopeId: WORKSPACE,
      mutationIds: ['mutation-1'],
    });
  });

  it('asks a peer a hub judges whether they may write it, and names the act a refused one did not hold', async () => {
    await receive(aBatchFromTheBackEnd(), { snapshot: aPeerWith('viewer'), userId: PEER_USER_ID });

    expect(audits).toHaveLength(1);
    expect(audits[0]).toMatchObject({
      actorUserId: PEER_USER_ID,
      capability: 'workspace.write',
      act: 'rule:update',
      workspaceId: WORKSPACE,
      decision: { allow: false, reason: 'insufficient-workspace-role' },
    });
  });

  it("admits a peer's write through an editor's grant, its one row naming no act", async () => {
    await receive(aBatchFromTheBackEnd(), { snapshot: aPeerWith('editor'), userId: PEER_USER_ID });

    expect(audits).toHaveLength(1);
    expect(audits[0]?.decision).toEqual({ allow: true });
    expect(audits[0]?.act).toBeUndefined();
  });
});
