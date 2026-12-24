/**
 * A member's own host, through the real registry: the three readers of
 * the host's own record on a client — the door, the inbound bridge's
 * receive and the outbound gate — each judged by what the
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
  LIVE_VALUE_ENTITY_TYPE,
  LIVE_VALUE_ID,
  LIVE_VALUE_VALUES_PATH,
  type MutationBody,
  type MutationEnvelope,
  RULE_ENTITY_TYPE,
  VAULT_ENTITY_TYPE,
  VAULT_ID,
} from '@openheaders/core/sync';
import type { Org } from '@openheaders/core/types';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { judgePersonWrite, type WriteRefusal } from '../../src/sync/door';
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
const theWorkspacesRow = (visibility: string) =>
  write(EXTENSION_WORKSPACE_GLOBAL_SCOPE, {
    kind: 'addToSet',
    type: EXTENSION_WORKSPACE_ENTITY_TYPE,
    id: EXTENSION_WORKSPACE_ID,
    path: EXTENSION_WORKSPACES_SET_PATH,
    itemId: WORKSPACE,
    item: { id: WORKSPACE, name: 'Team', visibility },
  });
/** What a run leaves behind with no press: a write the host makes on its own. */
const aRefreshedValue = () =>
  write(WORKSPACE, {
    kind: 'addToSet',
    type: LIVE_VALUE_ENTITY_TYPE,
    id: LIVE_VALUE_ID,
    path: LIVE_VALUE_VALUES_PATH,
    itemId: 'value0001',
    item: { id: 'value0001', value: 'fresh' },
  });
const aVaultWrite = () => write(WORKSPACE, { kind: 'delete', type: VAULT_ENTITY_TYPE, id: VAULT_ID });

/** The gate's verdict on a write held home, naming the act not held on the workspace. */
const heldHome = (act: WorkspaceAct) => ({
  allow: false,
  layer: 'authz',
  reason: 'insufficient-workspace-role',
  refused: { act, workspaceId: WORKSPACE },
});

/** The door's answer to a save of the host's own person; no engine is loaded here, so nothing is held before it. */
const savedAtTheDoor = (...writes: MutationEnvelope[]): WriteRefusal | null =>
  judgePersonWrite(writes, 'person', { setMember: () => undefined });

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

  it('has a save refused at the door, with the act named', () => {
    const refusal = savedAtTheDoor(aRuleWrite());

    expect(refusal?.detail).toBe(`permission denied: rule:update on ${WORKSPACE} (insufficient-workspace-role)`);
    expect(audits).toHaveLength(1);
    expect(audits[0]).toMatchObject({
      capability: 'workspace.write',
      act: 'rule:update',
      workspaceId: WORKSPACE,
      decision: { allow: false, reason: 'insufficient-workspace-role' },
    });
  });

  it('keeps a write outside the table, their own layout', () => {
    expect(savedAtTheDoor(aLayoutWrite())).toBeNull();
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

  it("has a write held home at the outbound gate, their own and the host's alike, with no audit row", () => {
    expect(evaluateOutboundEnvelope(aRuleWrite())).toEqual(heldHome('rule:update'));
    expect(evaluateOutboundEnvelope(aRefreshedValue())).toEqual(heldHome('workflow:run'));
    expect(audits).toEqual([]);
  });

  it('has a landed row of the workspace list held home as a change, where a creation would leave', () => {
    expect(evaluateOutboundEnvelope(theWorkspacesRow('internal'))).toEqual(heldHome('workspace:update'));
  });

  it('has a write outside the table, the vault, leave toward a same-device back end', () => {
    expect(evaluateOutboundEnvelope(aVaultWrite())).toEqual({ allow: true });
  });
});

describe('an editor on their own host', () => {
  beforeEach(() => theServerSays(EDITS));

  it("has a save pass the door and leave the host, the door's audit row the only one", () => {
    expect(savedAtTheDoor(aRuleWrite())).toBeNull();
    expect(evaluateOutboundEnvelope(aRuleWrite())).toEqual({ allow: true });
    expect(audits).toHaveLength(1);
  });

  it("has the Delete of the team's workspace refused at the door", () => {
    const refusal = savedAtTheDoor(theWorkspacesDelete());

    expect(refusal?.detail).toBe(`permission denied: workspace:delete on ${WORKSPACE} (insufficient-workspace-role)`);
    expect(audits.at(-1)).toMatchObject({ act: 'workspace:delete', workspaceId: WORKSPACE });
  });

  it('has that Delete held home at the outbound gate, judged on the workspace its row names', () => {
    expect(evaluateOutboundEnvelope(theWorkspacesDelete())).toEqual(heldHome('workspace:delete'));
  });

  it('has a landed row of the workspace list leave as a change, its visibility asked of nobody', () => {
    expect(evaluateOutboundEnvelope(theWorkspacesRow('internal'))).toEqual({ allow: true });
  });
});

describe('a member whose server said one act that writes', () => {
  it('has a refreshed value leave on the act a run asks, with no plain edit held', async () => {
    await theServerSays([...READS, 'workflow:run']);

    expect(evaluateOutboundEnvelope(aRefreshedValue())).toEqual({ allow: true });
    expect(evaluateOutboundEnvelope(aRuleWrite())).toEqual(heldHome('rule:update'));
  });

  it("has a rule's write held home with the plain edit held and the rule's own act not", async () => {
    await theServerSays([...READS, 'workspace:update']);

    expect(evaluateOutboundEnvelope(aRuleWrite())).toEqual(heldHome('rule:update'));
  });
});

describe('a host whose server never told', () => {
  it('passes all three as before any server told acts', async () => {
    expect(savedAtTheDoor(aRuleWrite())).toBeNull();
    expect(savedAtTheDoor(theWorkspacesDelete())).toBeNull();
    expect(evaluateOutboundEnvelope(aRuleWrite())).toEqual({ allow: true });
    expect(evaluateOutboundEnvelope(theWorkspacesDelete())).toEqual({ allow: true });

    audits.length = 0;
    await receiveFromTheServer();
    expect(audits[0]?.decision).toEqual({ allow: true });
  });
});
