import { describe, expect, it } from 'vitest';
import { DAEMON_ADMIN_FUNCTIONAL_ROLE, SERVER_ACTS, WORKSPACE_CREATE_FUNCTIONAL_ROLE } from '../../../src/identity';
import {
  isHeldByGrantAlone,
  serverActsOfDirectoryRole,
  serverActsOfFunctionalRole,
  WORKSPACE_ACTS_BY_ROLE,
  WORKSPACE_ACTS_OF_A_READER,
  WORKSPACE_ROLES,
  workspaceActsOfRole,
  workspaceRoleOfActs,
} from '../../../src/identity/acts/table';
import { heldBy, type Tier } from './_first-list';

const TIERS: readonly Tier[] = ['viewer', 'editor', 'owner'];

describe("who holds a workspace's acts on day one", () => {
  it.each(TIERS)("a %s holds what the plan's first list gives the tier", (tier) => {
    expect([...WORKSPACE_ACTS_BY_ROLE[tier]].sort()).toEqual(heldBy(tier).sort());
  });

  it('gives a higher tier everything the lower one holds', () => {
    for (const act of WORKSPACE_ACTS_BY_ROLE.viewer) expect(WORKSPACE_ACTS_BY_ROLE.editor.has(act)).toBe(true);
    for (const act of WORKSPACE_ACTS_BY_ROLE.editor) expect(WORKSPACE_ACTS_BY_ROLE.owner.has(act)).toBe(true);
  });

  it('reads a role by its name as stored, and a name it does not know as a reader', () => {
    for (const tier of TIERS) expect(workspaceActsOfRole(tier)).toBe(WORKSPACE_ACTS_BY_ROLE[tier]);
    expect(workspaceActsOfRole('tester')).toBe(WORKSPACE_ACTS_OF_A_READER);
    expect(WORKSPACE_ACTS_OF_A_READER).toBe(WORKSPACE_ACTS_BY_ROLE.viewer);
  });

  it("holds two of the owner's acts by a grant alone", () => {
    const byGrantAlone = [...WORKSPACE_ACTS_BY_ROLE.owner].filter(isHeldByGrantAlone);
    expect(byGrantAlone.sort()).toEqual(['member:manage', 'workspace:share']);
    for (const act of byGrantAlone) expect(WORKSPACE_ACTS_BY_ROLE.editor.has(act)).toBe(false);
  });
});

describe('which role a standing known by its acts is', () => {
  it.each(TIERS)("names a %s by the tier's own bundle", (tier) => {
    expect(workspaceRoleOfActs((act) => WORKSPACE_ACTS_BY_ROLE[tier].has(act))).toBe(tier);
  });

  it('lists the roles from the one that holds least', () => {
    expect(WORKSPACE_ROLES).toEqual(TIERS);
  });

  it('names none where the standing is no bundle', () => {
    expect(workspaceRoleOfActs(() => false)).toBeNull();
    expect(workspaceRoleOfActs((act) => !isHeldByGrantAlone(act))).toBeNull();
    expect(workspaceRoleOfActs((act) => WORKSPACE_ACTS_BY_ROLE.viewer.has(act) || act === 'rule:create')).toBeNull();
    expect(workspaceRoleOfActs((act) => WORKSPACE_ACTS_BY_ROLE.editor.has(act) && act !== 'git:sync')).toBeNull();
  });
});

describe("who holds the server's acts on day one", () => {
  it('the admin role holds every one but the creation of a workspace', () => {
    expect([...serverActsOfFunctionalRole(DAEMON_ADMIN_FUNCTIONAL_ROLE)].sort()).toEqual(
      SERVER_ACTS.filter((act) => act !== 'workspace:create').sort(),
    );
  });

  it('the create role, a directory owner and a directory admin hold the creation of a workspace alone', () => {
    expect([...serverActsOfFunctionalRole(WORKSPACE_CREATE_FUNCTIONAL_ROLE)]).toEqual(['workspace:create']);
    expect([...serverActsOfDirectoryRole('owner')]).toEqual(['workspace:create']);
    expect([...serverActsOfDirectoryRole('admin')]).toEqual(['workspace:create']);
  });

  it('a member, a guest and a role it does not know hold none', () => {
    expect(serverActsOfDirectoryRole('member').size).toBe(0);
    expect(serverActsOfDirectoryRole('guest').size).toBe(0);
    expect(serverActsOfDirectoryRole('partner').size).toBe(0);
    expect(serverActsOfFunctionalRole('billing-admin').size).toBe(0);
  });
});
