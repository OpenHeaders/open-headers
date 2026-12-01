/**
 * A member's own host, through the real registry: the three readers of
 * the host's own record on a client — the dispatcher's gate, the inbound
 * bridge's receive and the outbound gate — each judged by what the
 * workspace's server said, with the operator's mark still on the host.
 */

import { applyBackendActsMessage } from '@openheaders/core/backends';
import {
  clearIdentitySnapshot,
  ensureSyntheticIdentity,
  getIdentitySnapshot,
  isOperator,
  KNOWN_ACTS,
  type ResolvedAuditEntry,
  recordJoinedOrg,
  refreshIdentitySnapshotFromHostStorage,
  resetAuditSink,
  setAuditSink,
  setWorkspaceOrgsProvider,
  type WorkspaceAct,
  wholeActsMessage,
} from '@openheaders/core/identity';
import { hostStorage, OH, setHostStorage } from '@openheaders/core/storage';
import {
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  EXTENSION_WORKSPACE_ID,
  EXTENSION_WORKSPACES_SET_PATH,
  LAYOUT_STATE_ENTITY_TYPE,
  type MutationBody,
  type MutationEnvelope,
  RULE_ENTITY_TYPE,
} from '@openheaders/core/sync';
import type { Org } from '@openheaders/core/types';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { gateSyncDispatch, PermissionDeniedError, type SyncGateSubject } from '../../src/rpc/sync-gate';
import { __resetMutationStreamBridgeForTests, applyInboundMutationBatch } from '../../src/sync/mutation-stream-bridge';
import { __resetOutboundGateForTests, evaluateOutboundEnvelope } from '../../src/sync/outbound-gate';
import { createHostStorageFake } from './client/_host-storage-fake';

const NOW = '2026-12-02T00:00:00.000Z';

const TEAM_ORG: Org = {
  id: '01900000-0000-7000-8000-0000000000bb',
  name: 'openheaders.io',
  hostKind: 'daemon',
  isPrivate: false,
};
const TEAM_SERVER = '01900000-0000-7000-8000-00000000aaaa';
const WORKSPACE = '01900000-aaaa-7000-8000-000000000001';

const READS: readonly WorkspaceAct[] = ['workspace:read', 'activity:read'];
const EDITS: readonly WorkspaceAct[] = [...READS, 'workspace:update', 'rule:update'];

let audits: ResolvedAuditEntry[];

beforeEach(async () => {
  clearIdentitySnapshot();
  __resetMutationStreamBridgeForTests();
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
  setWorkspaceOrgsProvider(() => new Map([[WORKSPACE, TEAM_ORG.id]]));
  await refreshIdentitySnapshotFromHostStorage();
  audits = [];
  setAuditSink((entry) => audits.push(entry));
});

afterEach(() => {
  resetAuditSink();
  clearIdentitySnapshot();
});

/** The team's server tells this host what its person holds on the workspace; the mirror is refreshed. */
async function theServerSays(acts: readonly WorkspaceAct[]): Promise<void> {
  await applyBackendActsMessage(
    TEAM_SERVER,
    wholeActsMessage({ known: KNOWN_ACTS, server: [], lists: [acts], workspaces: { [WORKSPACE]: 0 } }),
  );
  await refreshIdentitySnapshotFromHostStorage();
}

function theHostsOwnPerson(): SyncGateSubject {
  const snapshot = getIdentitySnapshot();
  return { snapshot, actorUserId: snapshot?.user.id ?? 'unknown', peer: false };
}

let nextMutation = 0;
function write(scope: string, body: MutationBody): MutationEnvelope {
  return {
    mutationId: `mutation-${nextMutation++}`,
    hlc: { physicalMs: 1_000, logical: 0, nodeId: 'node-page' },
    origin: { surfaceId: 'workbench', deviceId: 'device-page' },
    workspaceId: scope,
    orgId: TEAM_ORG.id,
    mutatorVersion: 1,
    body,
  };
}

const aRuleWrite = () =>
  write(WORKSPACE, { kind: 'setField', type: RULE_ENTITY_TYPE, id: 'rule0001', path: 'name', value: 'Renamed' });
const aLayoutWrite = () =>
  write(WORKSPACE, { kind: 'setField', type: LAYOUT_STATE_ENTITY_TYPE, id: 'layout', path: 'sidebar', value: 240 });
const theWorkspacesDelete = () =>
  write(EXTENSION_WORKSPACE_GLOBAL_SCOPE, {
    kind: 'removeFromSet',
    type: EXTENSION_WORKSPACE_ENTITY_TYPE,
    id: EXTENSION_WORKSPACE_ID,
    path: EXTENSION_WORKSPACES_SET_PATH,
    itemId: WORKSPACE,
  });

const aSaveOf = (...mutations: MutationEnvelope[]) => ({
  type: 'oh.sync.apply',
  batch: { batchId: 'batch-1', mutations },
});

function refusalOf(run: () => void): PermissionDeniedError {
  try {
    run();
  } catch (err) {
    if (err instanceof PermissionDeniedError) return err;
    throw err;
  }
  throw new Error('the gate refused nothing');
}

/** The gate runs ahead of the apply; no engine is loaded here, so what the apply then does is not this suite's. */
async function receiveFromTheServer(): Promise<void> {
  await applyInboundMutationBatch({ batchId: 'batch-in', mutations: [aRuleWrite()] }).catch(() => undefined);
}

describe('a read-only member on their own host', () => {
  beforeEach(() => theServerSays(READS));

  it("is still the host's operator", () => {
    const snapshot = getIdentitySnapshot();
    expect(snapshot !== null && isOperator(snapshot)).toBe(true);
  });

  it('has a save refused at the gate, with the act named', () => {
    const refusal = refusalOf(() => gateSyncDispatch(aSaveOf(aRuleWrite()), theHostsOwnPerson()));

    expect(refusal.message).toBe(`permission denied: rule:update on ${WORKSPACE} (insufficient-workspace-role)`);
    expect(audits).toHaveLength(1);
    expect(audits[0]).toMatchObject({
      capability: 'workspace.write',
      act: 'rule:update',
      workspaceId: WORKSPACE,
      decision: { allow: false, reason: 'insufficient-workspace-role' },
    });
  });

  it('keeps a write outside the table, their own layout', () => {
    expect(() => gateSyncDispatch(aSaveOf(aLayoutWrite()), theHostsOwnPerson())).not.toThrow();
  });

  it("takes the batch the workspace's server sends", async () => {
    await receiveFromTheServer();

    expect(audits).toHaveLength(1);
    expect(audits[0]).toMatchObject({
      capability: 'workspace.write',
      act: 'workspace:read',
      workspaceId: WORKSPACE,
      decision: { allow: true },
    });
  });

  it('has a write of theirs held home at the outbound gate', () => {
    expect(evaluateOutboundEnvelope(aRuleWrite())).toEqual({
      allow: false,
      layer: 'authz',
      reason: 'insufficient-workspace-role',
    });
  });
});

describe('an editor on their own host', () => {
  beforeEach(() => theServerSays(EDITS));

  it('has a save pass the gate and leave the host', () => {
    expect(() => gateSyncDispatch(aSaveOf(aRuleWrite()), theHostsOwnPerson())).not.toThrow();
    expect(evaluateOutboundEnvelope(aRuleWrite())).toEqual({ allow: true });
  });

  it("has the Delete of the team's workspace refused at the gate", () => {
    const refusal = refusalOf(() => gateSyncDispatch(aSaveOf(theWorkspacesDelete()), theHostsOwnPerson()));

    expect(refusal.message).toBe(`permission denied: workspace:delete on ${WORKSPACE} (insufficient-workspace-role)`);
    expect(audits.at(-1)).toMatchObject({ act: 'workspace:delete', workspaceId: WORKSPACE });
  });
});

describe('a host whose server never told', () => {
  it('passes all three as before any server told acts', async () => {
    expect(() => gateSyncDispatch(aSaveOf(aRuleWrite()), theHostsOwnPerson())).not.toThrow();
    expect(() => gateSyncDispatch(aSaveOf(theWorkspacesDelete()), theHostsOwnPerson())).not.toThrow();
    expect(evaluateOutboundEnvelope(aRuleWrite())).toEqual({ allow: true });

    audits.length = 0;
    await receiveFromTheServer();
    expect(audits[0]?.decision).toEqual({ allow: true });
  });
});
