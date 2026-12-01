/**
 * The gate of the sync + awareness dispatcher, by who is judged: the
 * host's own person is not asked for the host's own activity feed and
 * has a batch judged by what its writes ask; a peer a hub serves is
 * asked every rule as written.
 */

import {
  type IdentitySnapshot,
  type ResolvedAuditEntry,
  resetAuditSink,
  setAuditSink,
} from '@openheaders/core/identity';
import {
  EXTENSION_WORKSPACE_ACTIVE_ID_PATH,
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  EXTENSION_WORKSPACE_ID,
  EXTENSION_WORKSPACES_SET_PATH,
  LAYOUT_STATE_ENTITY_TYPE,
  type MutationBody,
  type MutationEnvelope,
  RULE_ENTITY_TYPE,
} from '@openheaders/core/sync';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { gateSyncDispatch, PermissionDeniedError, type SyncGateSubject } from '../../src/rpc/sync-gate';
import { SYNC_GATE_RULES } from '../../src/rpc/sync-gate-rules';

const WORKSPACE = '01900000-aaaa-7000-8000-000000000001';
const USER_ID = '01900000-aaaa-7000-8000-000000000aaa';
const ORG_ID = '01900000-aaaa-7000-8000-000000000bbb';
const PRINCIPAL_ID = '01900000-aaaa-7000-8000-000000000ccc';

function snapshotOf(standing: { operator?: boolean; grant?: 'owner' | 'editor' | 'viewer' }): IdentitySnapshot {
  return {
    user: { id: USER_ID, displayName: 'John Doe', homeOrgId: ORG_ID, isStandalone: false },
    principal: { id: PRINCIPAL_ID, userId: USER_ID, orgId: ORG_ID },
    membership: {
      id: '01900000-aaaa-7000-8000-000000000ddd',
      userId: USER_ID,
      orgId: ORG_ID,
      primaryRole: 'member',
      functionalRoles: [],
    },
    ...(standing.operator
      ? { localAdmin: { id: '01900000-aaaa-7000-8000-000000000eee', userId: USER_ID, isLocal: true } }
      : {}),
    wraByWorkspaceId: new Map(
      standing.grant !== undefined
        ? [
            [
              WORKSPACE,
              {
                id: '01900000-bbbb-7000-8000-000000000001',
                principalId: PRINCIPAL_ID,
                workspaceId: WORKSPACE,
                role: standing.grant,
              },
            ],
          ]
        : [],
    ),
    orgs: new Map([[ORG_ID, { id: ORG_ID, name: 'openheaders.io', hostKind: 'daemon', isPrivate: false }]]),
  };
}

const OPERATOR = snapshotOf({ operator: true });
const OWNER = snapshotOf({ grant: 'owner' });
const EDITOR = snapshotOf({ grant: 'editor' });
const VIEWER = snapshotOf({ grant: 'viewer' });

const asTheHostsOwnPerson = (snapshot: IdentitySnapshot | null): SyncGateSubject => ({
  snapshot,
  actorUserId: USER_ID,
  peer: false,
});
const asAPeer = (snapshot: IdentitySnapshot | null): SyncGateSubject => ({
  snapshot,
  actorUserId: USER_ID,
  peer: true,
});

let nextMutation = 0;
function write(scope: string, body: MutationBody): MutationEnvelope {
  return {
    mutationId: `mutation-${nextMutation++}`,
    hlc: { physicalMs: 1_000, logical: 0, nodeId: 'node-page' },
    origin: { surfaceId: 'workbench', deviceId: 'device-page' },
    workspaceId: scope,
    orgId: ORG_ID,
    mutatorVersion: 1,
    body,
  };
}

const batchOf = (...mutations: MutationEnvelope[]) => ({
  type: 'oh.sync.apply',
  batch: { batchId: 'batch-1', mutations },
});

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
const theActivePointer = () =>
  write(EXTENSION_WORKSPACE_GLOBAL_SCOPE, {
    kind: 'setField',
    type: EXTENSION_WORKSPACE_ENTITY_TYPE,
    id: EXTENSION_WORKSPACE_ID,
    path: EXTENSION_WORKSPACE_ACTIVE_ID_PATH,
    value: WORKSPACE,
  });

const THE_HOSTS_OWN_FEED = ['oh.sync.markActivityRead', 'oh.sync.muteActivityEntity', 'oh.sync.unmuteActivityEntity'];

let audits: ResolvedAuditEntry[];

beforeEach(() => {
  audits = [];
  setAuditSink((entry) => audits.push(entry));
});

afterEach(() => {
  resetAuditSink();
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

describe('the table', () => {
  it("says how the host's own person is judged on four channels, and on no other", () => {
    const told = [...SYNC_GATE_RULES].flatMap(([channel, rule]) =>
      rule.ownPerson === undefined ? [] : [`${channel} ${rule.ownPerson}`],
    );

    expect(told.sort()).toEqual([
      'oh.sync.apply by-its-writes',
      'oh.sync.markActivityRead not-asked',
      'oh.sync.muteActivityEntity not-asked',
      'oh.sync.unmuteActivityEntity not-asked',
    ]);
  });
});

describe("the host's own person", () => {
  it.each(THE_HOSTS_OWN_FEED)("is not asked on %s — the feed is the host's own", (type) => {
    for (const snapshot of [VIEWER, null]) {
      expect(() => gateSyncDispatch({ type, workspaceId: WORKSPACE }, asTheHostsOwnPerson(snapshot))).not.toThrow();
    }
    expect(audits).toEqual([]);
  });

  it('is asked every other rule as written', () => {
    const refusal = refusalOf(() =>
      gateSyncDispatch({ type: 'oh.sync.revertActivity', workspaceId: WORKSPACE }, asTheHostsOwnPerson(VIEWER)),
    );

    expect(refusal.message).toBe(`permission denied: workspace.write on ${WORKSPACE} (insufficient-workspace-role)`);
    expect(audits).toMatchObject([{ capability: 'workspace.write', act: 'activity:revert', workspaceId: WORKSPACE }]);
  });

  it('has a batch refused for the act a write asks, named with the workspace it was judged on', () => {
    const refusal = refusalOf(() => gateSyncDispatch(batchOf(aRuleWrite()), asTheHostsOwnPerson(VIEWER)));

    expect(refusal.message).toBe(`permission denied: rule:update on ${WORKSPACE} (insufficient-workspace-role)`);
    expect(audits).toHaveLength(1);
    expect(audits[0]).toMatchObject({
      capability: 'workspace.write',
      act: 'rule:update',
      workspaceId: WORKSPACE,
      decision: { allow: false, reason: 'insufficient-workspace-role' },
    });
  });

  it('has a batch outside the table allowed whatever they hold, in one row that names no act', () => {
    expect(() => gateSyncDispatch(batchOf(aLayoutWrite()), asTheHostsOwnPerson(VIEWER))).not.toThrow();

    expect(audits).toHaveLength(1);
    expect(audits[0]).toMatchObject({
      capability: 'workspace.write',
      workspaceId: WORKSPACE,
      decision: { allow: true },
    });
    expect(audits[0]?.act).toBeUndefined();
  });

  it("has a workspace's delete judged on that workspace, not on the list it is written to", () => {
    expect(() => gateSyncDispatch(batchOf(theWorkspacesDelete()), asTheHostsOwnPerson(OWNER))).not.toThrow();

    const refusal = refusalOf(() => gateSyncDispatch(batchOf(theWorkspacesDelete()), asTheHostsOwnPerson(EDITOR)));
    expect(refusal.message).toBe(`permission denied: workspace:delete on ${WORKSPACE} (insufficient-workspace-role)`);
    expect(audits.at(-1)).toMatchObject({ act: 'workspace:delete', workspaceId: WORKSPACE });
  });

  it("has a write that is the operator's alone asked of the operator", () => {
    expect(() => gateSyncDispatch(batchOf(theActivePointer()), asTheHostsOwnPerson(OPERATOR))).not.toThrow();

    const refusal = refusalOf(() => gateSyncDispatch(batchOf(theActivePointer()), asTheHostsOwnPerson(OWNER)));
    expect(refusal.message).toBe(
      `permission denied: workspace.write on ${EXTENSION_WORKSPACE_GLOBAL_SCOPE} (not-daemon-operator)`,
    );
    expect(audits.at(-1)?.act).toBeUndefined();
  });

  it('has an allowed batch audited in one row under its capability, on the workspace of its first write', () => {
    gateSyncDispatch(batchOf(aRuleWrite(), aLayoutWrite()), asTheHostsOwnPerson(EDITOR));

    expect(audits).toHaveLength(1);
    expect(audits[0]).toMatchObject({
      capability: 'workspace.write',
      workspaceId: WORKSPACE,
      decision: { allow: true },
    });
    expect(audits[0]?.act).toBeUndefined();
  });

  it('is refused as nobody when no identity is resolved, a batch outside the table included', () => {
    const refusal = refusalOf(() => gateSyncDispatch(batchOf(aLayoutWrite()), asTheHostsOwnPerson(null)));

    expect(refusal.message).toBe(`permission denied: workspace.write on ${WORKSPACE} (no-current-user)`);
    expect(audits).toHaveLength(1);
    expect(audits[0]?.act).toBeUndefined();
  });

  it('has a batch of no write pass unjudged', () => {
    expect(() => gateSyncDispatch(batchOf(), asTheHostsOwnPerson(null))).not.toThrow();
    expect(audits).toEqual([]);
  });
});

describe('a peer a hub serves', () => {
  it.each(THE_HOSTS_OWN_FEED)("is asked %s as written — the feed it would write is the hub's", (type) => {
    expect(() => gateSyncDispatch({ type, workspaceId: WORKSPACE }, asAPeer(EDITOR))).not.toThrow();

    const refusal = refusalOf(() => gateSyncDispatch({ type, workspaceId: WORKSPACE }, asAPeer(VIEWER)));
    expect(refusal.message).toBe(`permission denied: workspace.write on ${WORKSPACE} (insufficient-workspace-role)`);
    expect(audits).toHaveLength(2);
    expect(audits[1]).toMatchObject({ capability: 'workspace.write', act: 'activity:mark', workspaceId: WORKSPACE });
  });

  it('has a batch judged as a write to the workspace of its first write, whatever its writes are', () => {
    expect(() => gateSyncDispatch(batchOf(aRuleWrite()), asAPeer(EDITOR))).not.toThrow();
    expect(audits.at(-1)?.act).toBeUndefined();

    const layout = refusalOf(() => gateSyncDispatch(batchOf(aLayoutWrite()), asAPeer(VIEWER)));
    expect(layout.message).toBe(`permission denied: workspace.write on ${WORKSPACE} (insufficient-workspace-role)`);

    const deletion = refusalOf(() => gateSyncDispatch(batchOf(theWorkspacesDelete()), asAPeer(OWNER)));
    expect(deletion.message).toBe(
      `permission denied: workspace.write on ${EXTENSION_WORKSPACE_GLOBAL_SCOPE} (no-workspace-role-assignment)`,
    );
    expect(audits.at(-1)?.act).toBeUndefined();
  });
});
