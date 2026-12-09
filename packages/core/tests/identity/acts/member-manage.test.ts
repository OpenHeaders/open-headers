import { describe, expect, it } from 'vitest';
import { hasAct, isAssignedByMemberManage, isBeyondMemberManage, ownWorkspaceRole } from '../../../src/identity';
import { WORKSPACE_ACTS_BY_ROLE } from '../../../src/identity/acts/table';
import { snapshotOf, WORKSPACE } from './_snapshots';

describe('what member:manage reaches', () => {
  it('hands out the roles below the owner, and no other name', () => {
    expect(isAssignedByMemberManage('editor')).toBe(true);
    expect(isAssignedByMemberManage('viewer')).toBe(true);
    expect(isAssignedByMemberManage('owner')).toBe(false);
    expect(isAssignedByMemberManage('tester')).toBe(false);
    expect(isAssignedByMemberManage('')).toBe(false);
  });

  it("never changes or revokes an owner's grant — and a grant of a role it does not know is not an owner's", () => {
    expect(isBeyondMemberManage('owner')).toBe(true);
    expect(isBeyondMemberManage('editor')).toBe(false);
    expect(isBeyondMemberManage('viewer')).toBe(false);
    expect(isBeyondMemberManage('tester')).toBe(false);
  });

  it('places every tier of the table on one side or the other', () => {
    for (const tier of Object.keys(WORKSPACE_ACTS_BY_ROLE)) {
      expect(isAssignedByMemberManage(tier), tier).toBe(!isBeyondMemberManage(tier));
    }
  });
});

describe("the role of a person's own grant", () => {
  it('is the role as stored, a name this build knows or not', () => {
    for (const role of ['owner', 'editor', 'viewer', 'tester']) {
      expect(ownWorkspaceRole(snapshotOf({ grant: role }), WORKSPACE)).toBe(role);
    }
  });

  it('is none with no grant, whatever else lets the person in', () => {
    expect(ownWorkspaceRole(null, WORKSPACE)).toBeNull();
    expect(ownWorkspaceRole(snapshotOf(), WORKSPACE)).toBeNull();
    expect(ownWorkspaceRole(snapshotOf({ operator: true }), WORKSPACE)).toBeNull();
    expect(ownWorkspaceRole(snapshotOf({ internal: true }), WORKSPACE)).toBeNull();
    expect(ownWorkspaceRole(snapshotOf({ grant: 'owner' }), '01900000-aaaa-7000-8000-000000000002')).toBeNull();
  });

  it('says nothing of what they may do: an operator with no grant reads the members and does not manage them', () => {
    const operator = snapshotOf({ operator: true });
    expect(ownWorkspaceRole(operator, WORKSPACE)).toBeNull();
    expect(hasAct(operator, 'member:read', { workspaceId: WORKSPACE }).allow).toBe(true);
    expect(hasAct(operator, 'member:manage', { workspaceId: WORKSPACE }).allow).toBe(false);
  });
});
