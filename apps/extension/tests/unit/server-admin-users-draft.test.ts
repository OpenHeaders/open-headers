/**
 * The Users page's draft: what the reader wants changed, held until
 * Save. It keeps only what differs from the directory, so a change put
 * back by hand is no change; it reads back as the lines and switches
 * the page draws; a directory read again settles it; and a Save is the
 * calls it derives, what is taken away before what is given.
 */

import {
  draftChanges,
  draftedFlag,
  draftedGrants,
  draftFlag,
  draftRole,
  EMPTY_DRAFT,
  isDraftDirty,
  isUserDrafted,
  pruneDraft,
  undraftRole,
} from '@openheaders/ui/workbench/components/server-admin/users/users-draft';
import { describe, expect, it } from 'vitest';
import { makeDirectoryUser } from '../helpers/directory-user';

const JANE = makeDirectoryUser({
  userId: 'u-jane',
  displayName: 'Jane Doe',
  grants: [
    { workspaceId: 'w-alpha', role: 'editor' },
    { workspaceId: 'w-beta', role: 'viewer', origin: 'idp' },
  ],
});
const JOHN = makeDirectoryUser({ userId: 'u-john', isDaemonAdmin: true });

describe('the Users draft — what is wanted', () => {
  it('holds a changed role, a removed workspace and an added one, and says the user is drafted', () => {
    let draft = draftRole(EMPTY_DRAFT, JANE, 'w-alpha', 'owner');
    draft = draftRole(draft, JANE, 'w-beta', null);
    draft = draftRole(draft, JANE, 'w-gamma', 'viewer');
    expect(draft).toEqual({ 'u-jane': { roles: { 'w-alpha': 'owner', 'w-beta': null, 'w-gamma': 'viewer' } } });
    expect(isDraftDirty(draft)).toBe(true);
    expect(isUserDrafted(draft, 'u-jane')).toBe(true);
    expect(isUserDrafted(draft, 'u-john')).toBe(false);
  });

  it('a change put back by hand is no change: nothing is left unsaved', () => {
    let draft = draftRole(EMPTY_DRAFT, JANE, 'w-alpha', 'owner');
    draft = draftRole(draft, JANE, 'w-alpha', 'editor');
    expect(draft).toEqual(EMPTY_DRAFT);
    draft = draftFlag(draft, JOHN, 'admin', false);
    draft = draftFlag(draft, JOHN, 'admin', true);
    expect(isDraftDirty(draft)).toBe(false);
    // Taking someone off a workspace they are not on, or switching a role to what it is, wants nothing.
    expect(draftRole(EMPTY_DRAFT, JANE, 'w-gamma', null)).toEqual(EMPTY_DRAFT);
    expect(draftFlag(EMPTY_DRAFT, JOHN, 'createWorkspaces', false)).toEqual(EMPTY_DRAFT);
  });

  it('takes back what is wanted on one workspace and keeps the rest', () => {
    let draft = draftRole(EMPTY_DRAFT, JANE, 'w-alpha', null);
    draft = draftFlag(draft, JANE, 'createWorkspaces', true);
    draft = undraftRole(draft, JANE, 'w-alpha');
    expect(draft).toEqual({ 'u-jane': { roles: {}, createWorkspaces: true } });
    expect(undraftRole(EMPTY_DRAFT, JANE, 'w-alpha')).toBe(EMPTY_DRAFT);
  });

  it('never changes the draft it was handed', () => {
    const before = draftRole(EMPTY_DRAFT, JANE, 'w-alpha', 'owner');
    const kept = JSON.stringify(before);
    draftRole(before, JANE, 'w-beta', null);
    draftFlag(before, JANE, 'admin', true);
    expect(JSON.stringify(before)).toBe(kept);
    expect(EMPTY_DRAFT).toEqual({});
  });
});

describe('the Users draft — as the page draws it', () => {
  it("reads a user's lines in the directory's order, each with what the draft did, then the added", () => {
    let draft = draftRole(EMPTY_DRAFT, JANE, 'w-gamma', 'viewer');
    draft = draftRole(draft, JANE, 'w-beta', null);
    expect(draftedGrants(draft, JANE)).toEqual([
      { workspaceId: 'w-alpha', role: 'editor', state: 'kept' },
      { workspaceId: 'w-beta', role: 'viewer', origin: 'idp', state: 'removed' },
      { workspaceId: 'w-gamma', role: 'viewer', state: 'added' },
    ]);
  });

  it('a role the reader chose is theirs: the line no longer says where it first came from', () => {
    const draft = draftRole(EMPTY_DRAFT, JANE, 'w-beta', 'editor');
    expect(draftedGrants(draft, JANE)[1]).toEqual({ workspaceId: 'w-beta', role: 'editor', state: 'changed' });
  });

  it('reads an undrafted user as the directory has them', () => {
    expect(draftedGrants(EMPTY_DRAFT, JANE).map((grant) => grant.state)).toEqual(['kept', 'kept']);
    expect(draftedFlag(EMPTY_DRAFT, JOHN, 'admin')).toEqual({ allowed: true, changed: false });
  });

  it('reads a switch as wanted, and says it changed', () => {
    const draft = draftFlag(EMPTY_DRAFT, JOHN, 'admin', false);
    expect(draftedFlag(draft, JOHN, 'admin')).toEqual({ allowed: false, changed: true });
    expect(draftedFlag(draft, JOHN, 'createWorkspaces')).toEqual({ allowed: false, changed: false });
  });
});

describe('the Users draft — against a directory read again', () => {
  it('drops what has landed and keeps what has not', () => {
    let draft = draftRole(EMPTY_DRAFT, JANE, 'w-alpha', 'owner');
    draft = draftRole(draft, JANE, 'w-beta', null);
    const landed = { ...JANE, grants: [{ workspaceId: 'w-alpha', role: 'owner' }, JANE.grants[1]] };
    expect(pruneDraft(draft, [landed])).toEqual({ 'u-jane': { roles: { 'w-beta': null } } });
    const allLanded = { ...JANE, grants: [{ workspaceId: 'w-alpha', role: 'owner' }] };
    expect(pruneDraft(draft, [allLanded])).toEqual(EMPTY_DRAFT);
  });

  it('wants nothing of a user who is gone or deactivated', () => {
    const draft = draftFlag(draftRole(EMPTY_DRAFT, JANE, 'w-alpha', 'owner'), JOHN, 'admin', false);
    expect(pruneDraft(draft, [JANE])).toEqual({ 'u-jane': { roles: { 'w-alpha': 'owner' } } });
    expect(pruneDraft(draft, [{ ...JANE, deactivatedAt: 5 }, JOHN])).toEqual({ 'u-john': { roles: {}, admin: false } });
  });

  it('hands the same draft back when nothing fell out', () => {
    const draft = draftRole(EMPTY_DRAFT, JANE, 'w-alpha', 'owner');
    expect(pruneDraft(draft, [JANE, JOHN])).toBe(draft);
    expect(pruneDraft(EMPTY_DRAFT, [JANE])).toBe(EMPTY_DRAFT);
  });
});

describe('the Users draft — the calls a Save makes', () => {
  it('takes away before it gives, a user at a time, and tells an added workspace from a changed role', () => {
    let draft = draftRole(EMPTY_DRAFT, JANE, 'w-gamma', 'viewer');
    draft = draftRole(draft, JANE, 'w-alpha', 'owner');
    draft = draftRole(draft, JANE, 'w-beta', null);
    draft = draftFlag(draft, JANE, 'createWorkspaces', true);
    draft = draftFlag(draft, JOHN, 'admin', false);
    expect(draftChanges(draft, [JOHN, JANE])).toEqual([
      { kind: 'admin', userId: 'u-john', allowed: false },
      { kind: 'revoke', userId: 'u-jane', workspaceId: 'w-beta' },
      { kind: 'grant', userId: 'u-jane', workspaceId: 'w-gamma', role: 'viewer', added: true },
      { kind: 'grant', userId: 'u-jane', workspaceId: 'w-alpha', role: 'owner', added: false },
      { kind: 'createWorkspaces', userId: 'u-jane', allowed: true },
    ]);
  });

  it('makes no call for a deactivated user, or where the directory already says what is wanted', () => {
    const draft = draftRole(EMPTY_DRAFT, JANE, 'w-alpha', 'owner');
    expect(draftChanges(draft, [{ ...JANE, deactivatedAt: 5 }])).toEqual([]);
    expect(draftChanges(draft, [{ ...JANE, grants: [{ workspaceId: 'w-alpha', role: 'owner' }] }])).toEqual([]);
    expect(draftChanges(EMPTY_DRAFT, [JANE, JOHN])).toEqual([]);
  });
});
