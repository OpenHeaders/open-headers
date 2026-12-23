/**
 * The Members page's draft — what an owner wants of the shown
 * workspace's members, held until Save.
 *
 * Pins:
 *   - the draft keeps only what differs from the server's list: a role
 *     put back by hand, and an added person taken away, leave no entry;
 *   - the list as the draft leaves it: the server's lines in their
 *     order, each kept, changed or removed, then the people added;
 *   - someone the draft adds is no longer offered to be added;
 *   - a list read again settles the draft: what landed or was done
 *     elsewhere falls out, and so does what is wanted of a line the page
 *     does not change or of someone who can no longer be added;
 *   - a Save takes away before it gives.
 */

import type { WorkspaceMemberCandidate, WorkspaceMemberRow } from '@openheaders/core/capabilities';
import {
  addableCandidates,
  draftedMembers,
  isMembersDraftDirty,
  membersDraftChanges,
  NO_MEMBERS_DRAFT,
  pruneMembersDraft,
  unwantMember,
  wantMemberRole,
} from '@openheaders/ui/workbench/components/server-admin/members/members-draft';
import { describe, expect, it } from 'vitest';

const JOHN: WorkspaceMemberRow = {
  userId: 'u-john',
  displayName: 'John Doe',
  email: 'john.doe@openheaders.io',
  kind: 'user',
  role: 'owner',
};
const JANE: WorkspaceMemberRow = {
  userId: 'u-jane',
  displayName: 'Jane Doe',
  email: 'jane.doe@openheaders.io',
  kind: 'user',
  role: 'editor',
};
const JIM: WorkspaceMemberRow = {
  userId: 'u-jim',
  displayName: 'Jim Doe',
  email: 'jim.doe@openheaders.io',
  kind: 'user',
  role: 'viewer',
};
const JOAN: WorkspaceMemberCandidate = {
  userId: 'u-joan',
  displayName: 'Joan Doe',
  email: 'joan.doe@openheaders.io',
  kind: 'user',
};
const MEMBERS = [JOHN, JANE, JIM];
const CANDIDATES = [JOAN];

describe('the Members page’s draft', () => {
  it('keeps only what differs from the list: a role put back by hand is no change', () => {
    const changed = wantMemberRole(NO_MEMBERS_DRAFT, MEMBERS, 'u-jane', 'viewer');
    expect(changed).toEqual({ 'u-jane': 'viewer' });
    expect(isMembersDraftDirty(changed)).toBe(true);

    const back = wantMemberRole(changed, MEMBERS, 'u-jane', 'editor');
    expect(back).toEqual({});
    expect(isMembersDraftDirty(back)).toBe(false);
  });

  it('holds a removal as the person wanted off the workspace, and takes it back', () => {
    const removed = wantMemberRole(NO_MEMBERS_DRAFT, MEMBERS, 'u-jim', null);
    expect(removed).toEqual({ 'u-jim': null });
    expect(unwantMember(removed, 'u-jim')).toEqual({});
    // Nothing wanted of someone: the same draft comes back.
    expect(unwantMember(removed, 'u-jane')).toBe(removed);
  });

  it('holds an added person, and an added person taken away leaves no entry', () => {
    const added = wantMemberRole(NO_MEMBERS_DRAFT, MEMBERS, 'u-joan', 'editor');
    expect(added).toEqual({ 'u-joan': 'editor' });
    expect(wantMemberRole(added, MEMBERS, 'u-joan', null)).toEqual({});
  });

  it('says the list as the draft leaves it: the server’s lines in their order, then the people added', () => {
    const draft = { 'u-jane': 'viewer', 'u-jim': null, 'u-joan': 'editor' } as const;
    expect(draftedMembers(draft, MEMBERS, CANDIDATES)).toEqual([
      { member: JOHN, state: 'kept' },
      { member: { ...JANE, role: 'viewer' }, state: 'changed' },
      // A removed line keeps the role it holds.
      { member: JIM, state: 'removed' },
      { member: { ...JOAN, role: 'editor' }, state: 'added' },
    ]);
    expect(draftedMembers(NO_MEMBERS_DRAFT, MEMBERS, CANDIDATES).map((line) => line.state)).toEqual([
      'kept',
      'kept',
      'kept',
    ]);
  });

  it('offers to add only who the draft does not add already', () => {
    expect(addableCandidates(NO_MEMBERS_DRAFT, CANDIDATES)).toEqual([JOAN]);
    expect(addableCandidates({ 'u-joan': 'viewer' }, CANDIDATES)).toEqual([]);
  });

  it('settles against a list read again: what landed or was done elsewhere is no longer wanted', () => {
    const draft = { 'u-jane': 'viewer', 'u-jim': null, 'u-joan': 'editor' } as const;
    // Nothing landed: the same draft comes back.
    expect(pruneMembersDraft(draft, MEMBERS, CANDIDATES)).toBe(draft);

    const landed: WorkspaceMemberRow[] = [JOHN, { ...JANE, role: 'viewer' }, { ...JOAN, role: 'editor' }];
    expect(pruneMembersDraft(draft, landed, [])).toEqual({});
  });

  it('wants nothing of a line the page does not change, or of someone who can no longer be added', () => {
    const draft = { 'u-jane': 'viewer', 'u-joan': 'editor' } as const;
    const madeOwner: WorkspaceMemberRow[] = [JOHN, { ...JANE, role: 'owner' }, JIM];
    expect(pruneMembersDraft(draft, madeOwner, CANDIDATES)).toEqual({ 'u-joan': 'editor' });
    const managed: WorkspaceMemberRow[] = [JOHN, { ...JANE, origin: 'idp' }, JIM];
    expect(pruneMembersDraft(draft, managed, CANDIDATES)).toEqual({ 'u-joan': 'editor' });
    expect(pruneMembersDraft(draft, MEMBERS, [])).toEqual({ 'u-jane': 'viewer' });
  });

  it('takes away before it gives, and sends nothing for what the list already says', () => {
    const draft = { 'u-jane': 'viewer', 'u-jim': null, 'u-joan': 'editor' } as const;
    expect(membersDraftChanges(draft, MEMBERS)).toEqual([
      { kind: 'revoke', userId: 'u-jim' },
      { kind: 'grant', userId: 'u-jane', role: 'viewer' },
      { kind: 'grant', userId: 'u-joan', role: 'editor' },
    ]);
    expect(membersDraftChanges({ 'u-jane': 'editor', 'u-gone': null }, MEMBERS)).toEqual([]);
  });
});
