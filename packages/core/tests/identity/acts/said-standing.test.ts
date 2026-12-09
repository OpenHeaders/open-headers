/**
 * A workspace a back end speaks for: what it said is the whole standing
 * there — ahead of the operator's mark and of any grant — for an act and
 * for a capability, and on that workspace alone. An Org a back end is
 * bound to: what it said of its server is the whole standing on that
 * server, and on that Org's alone.
 */

import { describe, expect, it } from 'vitest';
import {
  type Capability,
  hasAct,
  hasActOnServerOf,
  hasCapability,
  type IdentitySnapshot,
  workspaceActsHeld,
} from '../../../src/identity';
import { SERVER_ACTS, type ServerAct, WORKSPACE_ACTS, type WorkspaceAct } from '../../../src/identity/acts/names';
import { WORKSPACE_ACTS_BY_ROLE } from '../../../src/identity/acts/table';
import { type Standing, snapshotOf, WORKSPACE } from './_snapshots';

const ANOTHER_WORKSPACE = '01900000-aaaa-7000-8000-000000000002';
const THERE = { workspaceId: WORKSPACE };
const ELSEWHERE = { workspaceId: ANOTHER_WORKSPACE };

const A_VIEWERS = WORKSPACE_ACTS.filter((act) => WORKSPACE_ACTS_BY_ROLE.viewer.has(act));
const AN_EDITORS = WORKSPACE_ACTS.filter((act) => WORKSPACE_ACTS_BY_ROLE.editor.has(act));

const NOT_HELD = { allow: false, reason: 'insufficient-workspace-role' };
const HELD = { allow: true };

/** The host's own person — its operator unless said otherwise — on a workspace whose back end said `acts`. */
function told(acts: readonly WorkspaceAct[], standing: Standing = { operator: true }): IdentitySnapshot {
  return { ...snapshotOf(standing), saidActsByWorkspaceId: new Map([[WORKSPACE, new Set(acts)]]) };
}

describe('an act asked where a back end speaks', () => {
  it('is refused the operator where the word does not hold it', () => {
    expect(hasAct(snapshotOf({ operator: true }), 'rule:update', THERE)).toEqual(HELD);

    expect(hasAct(told(A_VIEWERS), 'rule:update', THERE)).toEqual(NOT_HELD);
  });

  it('is held where the word holds it, and the acts held are the word', () => {
    expect(hasAct(told(A_VIEWERS), 'workspace:read', THERE)).toEqual(HELD);
    expect(workspaceActsHeld(told(A_VIEWERS), WORKSPACE)).toEqual(A_VIEWERS);
  });

  it('gains nothing from a grant beside the word', () => {
    const anOwnerRowBeside = told(A_VIEWERS, { operator: true, grant: 'owner' });

    expect(hasAct(anOwnerRowBeside, 'rule:update', THERE)).toEqual(NOT_HELD);
    expect(hasAct(anOwnerRowBeside, 'member:manage', THERE)).toEqual(NOT_HELD);
  });

  it('holds the two acts of a grant alone as said, with no grant', () => {
    expect(hasAct(snapshotOf({ operator: true }), 'member:manage', THERE).allow).toBe(false);

    expect(hasAct(told(WORKSPACE_ACTS), 'member:manage', THERE)).toEqual(HELD);
    expect(hasAct(told(WORKSPACE_ACTS), 'workspace:share', THERE)).toEqual(HELD);
  });

  it("refuses a workspace's delete on an editor's word", () => {
    expect(hasAct(told(AN_EDITORS), 'rule:update', THERE)).toEqual(HELD);
    expect(hasAct(told(AN_EDITORS), 'workspace:delete', THERE)).toEqual(NOT_HELD);
  });

  it("goes by the word whoever is asked, the operator's mark or none", () => {
    expect(hasAct(told(AN_EDITORS, { grant: 'viewer' }), 'rule:update', THERE)).toEqual(HELD);
    expect(hasAct(told(A_VIEWERS, { grant: 'editor' }), 'rule:update', THERE)).toEqual(NOT_HELD);
  });
});

describe('a capability asked where a back end speaks', () => {
  it.each<[Capability, WorkspaceAct]>([
    ['workspace.read', 'workspace:read'],
    ['workspace.write', 'workspace:update'],
    ['workspace.observe', 'workspace:update'],
  ])('%s reads as %s', (capability, act) => {
    const withoutIt = WORKSPACE_ACTS.filter((held) => held !== act);

    expect(hasCapability(told([act]), capability, THERE)).toEqual(HELD);
    expect(hasCapability(told(withoutIt), capability, THERE)).toEqual(NOT_HELD);
  });

  it('reads, and neither writes nor observes, on a word that reads', () => {
    expect(hasCapability(told(A_VIEWERS), 'workspace.read', THERE)).toEqual(HELD);
    expect(hasCapability(told(A_VIEWERS), 'workspace.write', THERE)).toEqual(NOT_HELD);
    expect(hasCapability(told(A_VIEWERS), 'workspace.observe', THERE)).toEqual(NOT_HELD);
  });

  it('is refused the read too on an entry that holds nothing', () => {
    expect(hasCapability(told([]), 'workspace.read', THERE)).toEqual(NOT_HELD);
  });
});

describe('what the word does not reach', () => {
  it('leaves a workspace with no entry as it stood', () => {
    expect(hasAct(told(A_VIEWERS), 'rule:update', ELSEWHERE)).toEqual(HELD);
    expect(hasCapability(told(A_VIEWERS), 'workspace.write', ELSEWHERE)).toEqual(HELD);
    expect(hasAct(told(A_VIEWERS, { grant: 'viewer' }), 'workspace:read', ELSEWHERE).reason).toBe(
      'no-workspace-role-assignment',
    );
  });

  it("leaves the server's acts and the capabilities that name no workspace as they stood", () => {
    expect(hasAct(told([]), 'workspace:create')).toEqual(HELD);
    expect(hasAct(told([]), 'user:read')).toEqual(HELD);
    expect(hasCapability(told([]), 'daemon.operator')).toEqual(HELD);
    expect(hasCapability(told([]), 'workspace.list')).toEqual(HELD);
    expect(hasAct(told([...WORKSPACE_ACTS], { grant: 'viewer' }), 'user:read').allow).toBe(false);
  });
});

const THE_TEAMS_ORG = '01900000-aaaa-7000-8000-0000000000f1';
const AN_ORG_OF_THE_HOSTS_OWN = '01900000-aaaa-7000-8000-0000000000f2';

/** The host's own person — its operator unless said otherwise — where the team's server said `acts` of itself. */
function toldOfItsServer(acts: readonly ServerAct[], standing: Standing = { operator: true }): IdentitySnapshot {
  return {
    ...snapshotOf(standing),
    saidActsByWorkspaceId: new Map(),
    saidServerActsByOrgId: new Map([[THE_TEAMS_ORG, new Set(acts)]]),
  };
}

describe("one of a server's acts asked of the server that speaks for an Org", () => {
  it('is refused the operator where the word does not hold it', () => {
    expect(hasActOnServerOf(snapshotOf({ operator: true }), 'workspace:create', THE_TEAMS_ORG)).toEqual(HELD);

    expect(hasActOnServerOf(toldOfItsServer([]), 'workspace:create', THE_TEAMS_ORG)).toEqual({
      allow: false,
      reason: 'workspace-create-not-granted',
    });
    expect(hasActOnServerOf(toldOfItsServer(['workspace:create']), 'user:read', THE_TEAMS_ORG)).toEqual({
      allow: false,
      reason: 'not-daemon-admin',
    });
  });

  it("is held where the word holds it, the operator's mark or none", () => {
    expect(hasActOnServerOf(toldOfItsServer(['workspace:create']), 'workspace:create', THE_TEAMS_ORG)).toEqual(HELD);
    expect(
      hasActOnServerOf(toldOfItsServer(['workspace:create'], { grant: 'viewer' }), 'workspace:create', THE_TEAMS_ORG),
    ).toEqual(HELD);
  });

  it('leaves an Org with no entry to the host: as the question that names no Org answers', () => {
    const anOperator = toldOfItsServer([]);
    const aMember = toldOfItsServer([...SERVER_ACTS], { grant: 'viewer' });

    expect(hasActOnServerOf(anOperator, 'workspace:create', AN_ORG_OF_THE_HOSTS_OWN)).toEqual(HELD);
    expect(hasActOnServerOf(aMember, 'workspace:create', AN_ORG_OF_THE_HOSTS_OWN)).toEqual(
      hasAct(aMember, 'workspace:create'),
    );
    expect(hasAct(aMember, 'workspace:create').allow).toBe(false);
  });

  it('leaves the question that names no Org as it stood', () => {
    expect(hasAct(toldOfItsServer([]), 'workspace:create')).toEqual(HELD);
    expect(hasAct(toldOfItsServer([]), 'user:read')).toEqual(HELD);
  });

  it('holds nothing for nobody', () => {
    expect(hasActOnServerOf(null, 'workspace:create', THE_TEAMS_ORG)).toEqual({
      allow: false,
      reason: 'no-current-user',
    });
  });
});
