/**
 * The resolver asked by act. Two things are pinned: who holds what, by
 * what they stand on; and that an act answers exactly as the capability
 * a gate asks today — the decision and its reason — so a gate that moves
 * to its act decides nothing new.
 */

import { describe, expect, it } from 'vitest';
import {
  type Capability,
  DAEMON_ADMIN_FUNCTIONAL_ROLE,
  hasAct,
  hasCapability,
  SERVER_ACTS,
  type ServerAct,
  WORKSPACE_ACTS,
  WORKSPACE_CREATE_FUNCTIONAL_ROLE,
  type WorkspaceAct,
} from '../../../src/identity';
import { WORKSPACE_ACTS_BY_ROLE } from '../../../src/identity/acts/table';
import { type Standing, snapshotOf, WORKSPACE } from './_snapshots';

const ON_WORKSPACE = { workspaceId: WORKSPACE };

const A_READERS: readonly WorkspaceAct[] = [...WORKSPACE_ACTS_BY_ROLE.viewer];
const AN_EDITORS_OWN: readonly WorkspaceAct[] = [...WORKSPACE_ACTS_BY_ROLE.editor].filter(
  (act) => !WORKSPACE_ACTS_BY_ROLE.viewer.has(act),
);
const AN_OWNERS_OWN: readonly WorkspaceAct[] = [...WORKSPACE_ACTS_BY_ROLE.owner].filter(
  (act) => !WORKSPACE_ACTS_BY_ROLE.editor.has(act),
);
const BY_GRANT_ALONE: readonly WorkspaceAct[] = ['member:manage', 'workspace:share'];
const ADMINISTRATION: readonly ServerAct[] = SERVER_ACTS.filter((act) => act !== 'workspace:create');

function heldOnWorkspace(standing: Standing): WorkspaceAct[] {
  const snapshot = snapshotOf(standing);
  return WORKSPACE_ACTS.filter((act) => hasAct(snapshot, act, ON_WORKSPACE).allow);
}

function heldOnServer(standing: Standing): ServerAct[] {
  const snapshot = snapshotOf(standing);
  return SERVER_ACTS.filter((act) => hasAct(snapshot, act).allow);
}

describe("hasAct — a workspace's acts", () => {
  it('denies everyone when no person is resolved', () => {
    expect(hasAct(null, 'workspace:read', ON_WORKSPACE)).toEqual({ allow: false, reason: 'no-current-user' });
    expect(hasAct(null, 'audit:read')).toEqual({ allow: false, reason: 'no-current-user' });
  });

  it('needs the workspace named', () => {
    expect(hasAct(snapshotOf({ operator: true }), 'rule:update')).toEqual({
      allow: false,
      reason: 'workspace-id-required',
    });
  });

  it.each(['viewer', 'editor', 'owner'] as const)("a %s's grant holds the tier's bundle and nothing more", (tier) => {
    expect(heldOnWorkspace({ grant: tier })).toEqual(
      WORKSPACE_ACTS.filter((act) => WORKSPACE_ACTS_BY_ROLE[tier].has(act)),
    );
  });

  it('a grant below an act says the role is not enough', () => {
    expect(hasAct(snapshotOf({ grant: 'viewer' }), 'rule:update', ON_WORKSPACE)).toEqual({
      allow: false,
      reason: 'insufficient-workspace-role',
    });
    expect(hasAct(snapshotOf({ grant: 'editor' }), 'member:manage', ON_WORKSPACE)).toEqual({
      allow: false,
      reason: 'insufficient-workspace-role',
    });
  });

  it('a grant of a role this build does not know reads and nothing more', () => {
    expect(heldOnWorkspace({ grant: 'tester' })).toEqual(WORKSPACE_ACTS.filter((act) => A_READERS.includes(act)));
  });

  it('a member reads an internal workspace with no grant, and holds nothing else', () => {
    expect(heldOnWorkspace({ internal: true })).toEqual(WORKSPACE_ACTS.filter((act) => A_READERS.includes(act)));
    expect(hasAct(snapshotOf({ internal: true }), 'rule:update', ON_WORKSPACE)).toEqual({
      allow: false,
      reason: 'no-workspace-role-assignment',
    });
  });

  it('a guest and a service account read no internal workspace', () => {
    expect(heldOnWorkspace({ internal: true, primaryRole: 'guest' })).toEqual([]);
    expect(heldOnWorkspace({ internal: true, principalKind: 'service' })).toEqual([]);
  });

  it('nobody holds anything on a workspace they hold no grant on — an admin of the server included', () => {
    expect(heldOnWorkspace({})).toEqual([]);
    expect(heldOnWorkspace({ functionalRoles: [DAEMON_ADMIN_FUNCTIONAL_ROLE] })).toEqual([]);
    expect(heldOnWorkspace({ primaryRole: 'admin' })).toEqual([]);
  });

  it('the operator holds every act but the two a grant alone confers', () => {
    expect(heldOnWorkspace({ operator: true })).toEqual(WORKSPACE_ACTS.filter((act) => !BY_GRANT_ALONE.includes(act)));
    for (const act of BY_GRANT_ALONE) {
      expect(hasAct(snapshotOf({ operator: true }), act, ON_WORKSPACE)).toEqual({
        allow: false,
        reason: 'no-workspace-role-assignment',
      });
    }
  });

  it('the operator holds those two through a grant of its own, like anyone', () => {
    expect(heldOnWorkspace({ operator: true, grant: 'owner' })).toEqual([...WORKSPACE_ACTS]);
    expect(hasAct(snapshotOf({ operator: true, grant: 'editor' }), 'member:manage', ON_WORKSPACE)).toEqual({
      allow: false,
      reason: 'insufficient-workspace-role',
    });
  });
});

describe("hasAct — the server's acts", () => {
  it('the operator holds every one', () => {
    expect(heldOnServer({ operator: true })).toEqual([...SERVER_ACTS]);
  });

  it('the admin role holds every one but the creation of a workspace', () => {
    expect(heldOnServer({ functionalRoles: [DAEMON_ADMIN_FUNCTIONAL_ROLE] })).toEqual(ADMINISTRATION);
  });

  it('the create role, a directory owner and a directory admin create workspaces and administer nothing', () => {
    expect(heldOnServer({ functionalRoles: [WORKSPACE_CREATE_FUNCTIONAL_ROLE] })).toEqual(['workspace:create']);
    expect(heldOnServer({ primaryRole: 'owner' })).toEqual(['workspace:create']);
    expect(heldOnServer({ primaryRole: 'admin' })).toEqual(['workspace:create']);
  });

  it("a member, a guest and a workspace's owner hold none, each refusal by its own reason", () => {
    expect(heldOnServer({})).toEqual([]);
    expect(heldOnServer({ primaryRole: 'guest' })).toEqual([]);
    expect(heldOnServer({ grant: 'owner' })).toEqual([]);
    expect(hasAct(snapshotOf({}), 'workspace:create')).toEqual({
      allow: false,
      reason: 'workspace-create-not-granted',
    });
    expect(hasAct(snapshotOf({}), 'user:create')).toEqual({ allow: false, reason: 'not-daemon-admin' });
  });
});

describe('hasAct answers as the capability a gate asks today', () => {
  const STANDINGS: ReadonlyArray<readonly [who: string, standing: Standing | null]> = [
    ['nobody', null],
    ['the operator', { operator: true }],
    ['the operator with a grant of its own', { operator: true, grant: 'owner' }],
    ['an owner', { grant: 'owner' }],
    ['an editor', { grant: 'editor' }],
    ['a viewer', { grant: 'viewer' }],
    ['a grant of an unknown role', { grant: 'tester' }],
    ['a member with no grant', {}],
    ['a member reading an internal workspace', { internal: true }],
    ['a guest on an internal workspace', { internal: true, primaryRole: 'guest' }],
    ['a service account on an internal workspace', { internal: true, principalKind: 'service' }],
    ['an admin of the server', { functionalRoles: [DAEMON_ADMIN_FUNCTIONAL_ROLE] }],
    ['a holder of the create role', { functionalRoles: [WORKSPACE_CREATE_FUNCTIONAL_ROLE] }],
    ['a directory admin', { primaryRole: 'admin' }],
  ];

  const AS_TODAY: ReadonlyArray<readonly [capability: Capability, acts: readonly (WorkspaceAct | ServerAct)[]]> = [
    ['workspace.read', A_READERS],
    ['workspace.write', AN_EDITORS_OWN],
    ['workspace.create', ['workspace:create']],
    ['daemon.admin', ADMINISTRATION],
  ];

  it.each(STANDINGS)('for %s', (_who, standing) => {
    const snapshot = standing === null ? null : snapshotOf(standing);
    for (const [capability, acts] of AS_TODAY) {
      const today = hasCapability(snapshot, capability, ON_WORKSPACE);
      for (const act of acts) expect(hasAct(snapshot, act, ON_WORKSPACE), act).toEqual(today);
    }
  });

  it("an owner's own acts are held by an owner's grant — and by the operator's flag, the two by a grant alone apart", () => {
    expect(AN_OWNERS_OWN.every((act) => hasAct(snapshotOf({ grant: 'owner' }), act, ON_WORKSPACE).allow)).toBe(true);
    expect(AN_OWNERS_OWN.filter((act) => hasAct(snapshotOf({ operator: true }), act, ON_WORKSPACE).allow)).toEqual(
      AN_OWNERS_OWN.filter((act) => !BY_GRANT_ALONE.includes(act)),
    );
  });
});
