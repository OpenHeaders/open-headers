/**
 * A workspace a back end speaks for: what it said is the whole standing
 * there — ahead of the operator's mark and of any grant — for an act and
 * for a capability, and on that workspace alone.
 */

import { describe, expect, it } from 'vitest';
import {
  type Capability,
  hasAct,
  hasCapability,
  type IdentitySnapshot,
  workspaceActsHeld,
} from '../../../src/identity';
import { WORKSPACE_ACTS, type WorkspaceAct } from '../../../src/identity/acts/names';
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
