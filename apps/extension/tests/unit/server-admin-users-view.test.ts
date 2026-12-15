/**
 * Which of the directory's records the Users table lists, and in what
 * order: newest admission first, narrowed by the search and by the kind
 * shown; the Last seen column's own order puts the never seen first,
 * then the stalest.
 */

import { initialsOf, isSelf, sentenceCase } from '@openheaders/ui/workbench/components/server-admin/users/user-facts';
import {
  compareLastSeen,
  isUsersShown,
  listUsers,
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
    expect(ids(listUsers(EVERYONE, '', 'everyone'))).toEqual(['svc-deploy', 'u-richard', 'u-jane', 'u-john']);
    expect(ids(EVERYONE)).toEqual(['u-john', 'u-jane', 'u-richard', 'svc-deploy']);
  });

  it('narrows by the kind shown: people are the active human records', () => {
    expect(ids(listUsers(EVERYONE, '', 'people'))).toEqual(['u-jane', 'u-john']);
    expect(ids(listUsers(EVERYONE, '', 'services'))).toEqual(['svc-deploy']);
    expect(ids(listUsers(EVERYONE, '', 'deactivated'))).toEqual(['u-richard']);
  });

  it('searches the name and the email, whatever the case and the spaces around', () => {
    expect(ids(listUsers(EVERYONE, '  DOE ', 'everyone'))).toEqual(['u-jane', 'u-john']);
    expect(ids(listUsers(EVERYONE, 'richard.roe@', 'everyone'))).toEqual(['u-richard']);
    expect(ids(listUsers(EVERYONE, 'deploy', 'people'))).toEqual([]);
  });

  it('reads an unknown kind from a newer server as a person, never as a service account', () => {
    const future = makeDirectoryUser({ userId: 'u-future', kind: 'automation' });
    expect(ids(listUsers([future], '', 'people'))).toEqual(['u-future']);
    expect(ids(listUsers([future], '', 'services'))).toEqual([]);
  });

  it('knows its own kinds', () => {
    expect(isUsersShown('deactivated')).toBe(true);
    expect(isUsersShown('admins')).toBe(false);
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
