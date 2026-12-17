/**
 * Which of the directory's records the Users table lists, and in what
 * order: newest admission first, narrowed by the search and by what its
 * columns filter by; the Last seen column's own order puts the never
 * seen first, then the stalest, and Workspace access the owners first.
 */

import { getTranslator } from '@openheaders/i18n';
import { offeredValues } from '@openheaders/ui/workbench/components/server-admin/list-filter';
import { initialsOf, isSelf, sentenceCase } from '@openheaders/ui/workbench/components/server-admin/users/user-facts';
import { userFilters } from '@openheaders/ui/workbench/components/server-admin/users/user-filters';
import { draftRole, EMPTY_DRAFT } from '@openheaders/ui/workbench/components/server-admin/users/users-draft';
import {
  compareAccess,
  compareLastSeen,
  listUsers,
  searchUsers,
} from '@openheaders/ui/workbench/components/server-admin/users/users-view';
import { describe, expect, it } from 'vitest';
import { makeDirectoryUser } from '../helpers/directory-user';

const JOHN = makeDirectoryUser({ userId: 'u-john', displayName: 'John Doe', createdAt: 100, lastSeenAt: 900 });
const JANE = makeDirectoryUser({
  userId: 'u-jane',
  displayName: 'Jane Doe',
  email: 'jane.doe@openheaders.io',
  createdAt: 200,
  lastSeenAt: 500,
});
const RICHARD = makeDirectoryUser({
  userId: 'u-richard',
  displayName: 'Richard Roe',
  email: 'richard.roe@openheaders.io',
  createdAt: 300,
  deactivatedAt: 400,
});
const DEPLOY = makeDirectoryUser({
  userId: 'svc-deploy',
  displayName: 'CI deploy',
  email: null,
  kind: 'service',
  createdAt: 350,
});
const EVERYONE = [JOHN, JANE, RICHARD, DEPLOY];

function ids(users: ReadonlyArray<{ userId: string }>): string[] {
  return users.map((user) => user.userId);
}

describe('the Users table — who is listed', () => {
  it('lists everyone, the newest admission first, and leaves the directory as it was handed', () => {
    expect(ids(listUsers(EVERYONE))).toEqual(['svc-deploy', 'u-richard', 'u-jane', 'u-john']);
    expect(ids(EVERYONE)).toEqual(['u-john', 'u-jane', 'u-richard', 'svc-deploy']);
  });

  it('searches the name and the email, whatever the case and the spaces around', () => {
    expect(ids(searchUsers(EVERYONE, '  DOE '))).toEqual(['u-john', 'u-jane']);
    expect(ids(searchUsers(EVERYONE, 'richard.roe@'))).toEqual(['u-richard']);
    expect(searchUsers(EVERYONE, '  ')).toBe(EVERYONE);
  });
});

describe('the Users table — what its columns filter by', () => {
  const t = getTranslator('en');
  const held = (users: typeof EVERYONE, column: string, value: string, draft = EMPTY_DRAFT): string[] => {
    const filter = userFilters(users, draft, 1_000, t)[column];
    return ids(users.filter((user) => filter.has(user, value)));
  };

  it('tells the kinds apart: people are the active human records', () => {
    expect(held(EVERYONE, 'user', 'people')).toEqual(['u-john', 'u-jane']);
    expect(held(EVERYONE, 'user', 'services')).toEqual(['svc-deploy']);
    expect(held(EVERYONE, 'user', 'deactivated')).toEqual(['u-richard']);
  });

  it('reads an unknown kind from a newer server as a person, never as a service account', () => {
    const future = makeDirectoryUser({ userId: 'u-future', kind: 'automation' });
    expect(held([future], 'user', 'people')).toEqual(['u-future']);
    expect(held([future], 'user', 'services')).toEqual([]);
  });

  const OWNER = makeDirectoryUser({
    userId: 'u-owner',
    grants: [
      { workspaceId: 'w-a', role: 'viewer' },
      { workspaceId: 'w-b', role: 'owner' },
    ],
  });
  const EDITOR = makeDirectoryUser({ userId: 'u-editor', grants: [{ workspaceId: 'w-a', role: 'editor' }] });
  const NEWER = makeDirectoryUser({ userId: 'u-newer', grants: [{ workspaceId: 'w-a', role: 'auditor' }] });
  const NONE = makeDirectoryUser({ userId: 'u-none' });
  const GRANTED = [NONE, NEWER, EDITOR, OWNER];

  it('offers the roles users have, a newer server’s in its own word, and no access where one has none', () => {
    const filters = userFilters(GRANTED, EMPTY_DRAFT, 1_000, t);
    expect(
      offeredValues(GRANTED, GRANTED, filters, {}, 'access').map(({ label, count }) => `${label} ${count}`),
    ).toEqual(['Owner 1', 'Editor 1', 'Viewer 1', 'auditor 1', 'No access 1']);
  });

  it('reads the roles as the draft leaves them, in the filter and in the order alike', () => {
    const order = (draft = EMPTY_DRAFT) => ids([...GRANTED].sort((a, b) => compareAccess(a, b, draft)));
    expect(order()).toEqual(['u-owner', 'u-editor', 'u-newer', 'u-none']);
    const draft = draftRole(EMPTY_DRAFT, OWNER, 'w-b', null);
    expect(held(GRANTED, 'access', 'owner', draft)).toEqual([]);
    expect(held(GRANTED, 'access', 'viewer', draft)).toEqual(['u-owner']);
    expect(order(draft)).toEqual(['u-editor', 'u-owner', 'u-newer', 'u-none']);
  });
});

describe('the Users table — the Last seen order', () => {
  it('puts the never seen first, then the stalest', () => {
    expect(ids([...EVERYONE].sort(compareLastSeen)).slice(2)).toEqual(['u-jane', 'u-john']);
    expect(compareLastSeen(RICHARD, JANE)).toBe(-1);
    expect(compareLastSeen(JOHN, JANE)).toBe(1);
  });

  it('holds two never-seen records level', () => {
    expect(compareLastSeen(RICHARD, DEPLOY)).toBe(0);
    expect(compareLastSeen(JOHN, { ...JOHN })).toBe(0);
  });
});

describe("the reader's own record", () => {
  it('is the active record that holds the email the server says they signed in with, whatever its case', () => {
    expect(isSelf(JANE, 'Jane.Doe@OpenHeaders.io')).toBe(true);
    expect(isSelf(JOHN, 'jane.doe@openheaders.io')).toBe(false);
  });

  it('is no record where the server names no one, and never a deactivated or an email-less one', () => {
    expect(isSelf(JANE, null)).toBe(false);
    expect(isSelf(RICHARD, 'richard.roe@openheaders.io')).toBe(false);
    expect(isSelf(DEPLOY, '')).toBe(false);
  });
});

describe('the words a row is drawn with', () => {
  it("takes the first letters of a name's first two words", () => {
    expect(initialsOf('John Doe')).toBe('JD');
    expect(initialsOf('  richard   roe  junior ')).toBe('RR');
    expect(initialsOf('deploy')).toBe('D');
    expect(initialsOf('')).toBe('');
  });

  it('sets a mid-line phrase at the start of a line', () => {
    expect(sentenceCase('never signed in', 'en')).toBe('Never signed in');
    expect(sentenceCase('サインイン履歴なし', 'ja')).toBe('サインイン履歴なし');
    expect(sentenceCase('', 'en')).toBe('');
  });
});
