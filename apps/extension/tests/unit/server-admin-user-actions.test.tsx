/**
 * The writes of the Users page. An admission, made at once, tells its
 * two walls apart from any other refusal. A draft sent is a call a
 * change, in order: a refused or a lost one stops nothing after it, a
 * workspace added is counted as a share sent, and a changed role on a
 * workspace the user is already on is counted as nothing.
 */

import type { DirectoryRole } from '@openheaders/ui/workbench/components/server-admin/users/directory-roles';
import { saveUsersDraft } from '@openheaders/ui/workbench/components/server-admin/users/save-users-draft';
import {
  type UserActions,
  useUserActions,
} from '@openheaders/ui/workbench/components/server-admin/users/use-user-actions';
import type { DraftChange } from '@openheaders/ui/workbench/components/server-admin/users/users-draft';
import { cleanup, renderHook } from '@testing-library/react';
import { App as AntApp } from 'antd';
import type React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeDirectoryUser } from '../helpers/directory-user';

interface TrackedEvent {
  name: string;
}

const { mockCall, mockTrack } = vi.hoisted(() => ({
  mockCall: vi.fn(),
  mockTrack: vi.fn<(event: TrackedEvent) => void>(),
}));

vi.mock('@openheaders/core/bridge', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@openheaders/core/bridge')>();
  return {
    ...actual,
    hostBridge: { call: mockCall, subscribe: vi.fn(() => () => {}), broadcast: vi.fn(), presence: vi.fn() },
  };
});

vi.mock('@openheaders/ui/shared/product-telemetry', () => ({
  trackProductTelemetryEvent: mockTrack,
  noteUpgradeCtaShown: vi.fn(),
}));

const ALPHA = 'w-alpha';
const USERS = [
  makeDirectoryUser({ userId: 'u-john', grants: [{ workspaceId: ALPHA, role: 'owner' }] }),
  makeDirectoryUser({ userId: 'u-jane', displayName: 'Jane Doe', grants: [{ workspaceId: ALPHA, role: 'viewer' }] }),
];

const refresh = vi.fn(() => Promise.resolve());

function mountActions(): UserActions {
  const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => <AntApp>{children}</AntApp>;
  return renderHook(() => useUserActions(USERS, refresh), { wrapper }).result.current;
}

function tracked(name: string): TrackedEvent[] {
  return mockTrack.mock.calls.map(([event]) => event).filter((event) => event.name === name);
}

beforeEach(() => {
  mockCall.mockReset();
  mockTrack.mockReset();
  refresh.mockClear();
});

afterEach(() => {
  cleanup();
});

describe('the Users page writes — an admission', () => {
  const invite = {
    kind: 'user' as const,
    displayName: ' Mary Major ',
    email: ' mary@openheaders.io ',
    workspaceId: ALPHA,
  };

  it('lands: the grant rides the admission, the share is counted and the directory is read again', async () => {
    mockCall.mockResolvedValue({ ok: true, userId: 'u-mary' });
    const role: DirectoryRole = 'editor';
    expect(await mountActions().addUser({ ...invite, role })).toBe('added');
    expect(mockCall).toHaveBeenCalledWith('oh.daemon.users.create', {
      displayName: 'Mary Major',
      email: 'mary@openheaders.io',
      password: undefined,
      personalLicense: undefined,
      grants: [{ workspaceId: ALPHA, role: 'editor' }],
    });
    expect(tracked('share_sent')).toEqual([
      { name: 'share_sent', route: 'server-admin', role: 'editor', members: expect.anything() },
    ]);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('meets the seat wall: said as itself, counted as a limit hit, nothing read again', async () => {
    mockCall.mockResolvedValue({ ok: false, error: 'seat limit reached', reason: 'seat-limit-reached' });
    expect(await mountActions().addUser({ ...invite, role: 'viewer' })).toBe('seat-limit-reached');
    expect(tracked('limit_hit')).toEqual([{ name: 'limit_hit', limit: 'seats' }]);
    expect(tracked('share_sent')).toEqual([]);
    expect(refresh).not.toHaveBeenCalled();
  });

  it('meets the service-account wall, and drops what a service account never carries', async () => {
    mockCall.mockResolvedValue({ ok: false, error: 'service limit reached', reason: 'service-limit-reached' });
    const outcome = await mountActions().addUser({
      ...invite,
      kind: 'service',
      personalLicense: 'oh-license.left-behind',
      role: 'viewer',
    });
    expect(outcome).toBe('service-limit-reached');
    expect(mockCall).toHaveBeenCalledWith('oh.daemon.users.create', {
      displayName: 'Mary Major',
      email: undefined,
      password: undefined,
      personalLicense: undefined,
      kind: 'service',
      grants: [{ workspaceId: ALPHA, role: 'viewer' }],
    });
    expect(tracked('limit_hit')).toEqual([{ name: 'limit_hit', limit: 'service-accounts' }]);
  });

  it('fails any other way, a refusal or a thrown call, as plain failed', async () => {
    mockCall.mockResolvedValue({ ok: false, error: 'that email is taken' });
    expect(await mountActions().addUser({ ...invite, role: 'viewer' })).toBe('failed');
    mockCall.mockRejectedValue(new Error('the wire dropped'));
    expect(await mountActions().addUser({ ...invite, role: 'viewer' })).toBe('failed');
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe('the Users page writes — a draft sent', () => {
  const changes: DraftChange[] = [
    { kind: 'revoke', userId: 'u-jane', workspaceId: ALPHA },
    { kind: 'grant', userId: 'u-jane', workspaceId: 'w-beta', role: 'editor', added: true },
    { kind: 'grant', userId: 'u-john', workspaceId: ALPHA, role: 'viewer', added: false },
    { kind: 'admin', userId: 'u-john', allowed: false },
    { kind: 'createWorkspaces', userId: 'u-jane', allowed: true },
  ];

  it('sends each change as its own call, in order, and counts a share only for a workspace added', async () => {
    mockCall.mockResolvedValue({ ok: true, updated: true });
    expect(await saveUsersDraft(changes, USERS, 'the only administrator')).toEqual({ sent: 5, firstFailure: null });
    expect(mockCall.mock.calls).toEqual([
      ['oh.daemon.users.revokeGrant', { userId: 'u-jane', workspaceId: ALPHA }],
      ['oh.daemon.users.grant', { userId: 'u-jane', workspaceId: 'w-beta', role: 'editor' }],
      ['oh.daemon.users.grant', { userId: 'u-john', workspaceId: ALPHA, role: 'viewer' }],
      ['oh.daemon.users.setDaemonAdmin', { userId: 'u-john', allowed: false }],
      ['oh.daemon.users.setCreateWorkspaces', { userId: 'u-jane', allowed: true }],
    ]);
    expect(tracked('share_sent')).toEqual([
      { name: 'share_sent', route: 'server-admin', role: 'editor', members: expect.anything() },
    ]);
  });

  it('a refusal or a thrown call stops nothing after it, and the first is what is told back', async () => {
    mockCall.mockImplementation((channel: string) => {
      if (channel === 'oh.daemon.users.revokeGrant') return Promise.reject(new Error('the wire dropped'));
      if (channel === 'oh.daemon.users.setCreateWorkspaces') return Promise.resolve({ ok: false, error: 'not now' });
      return Promise.resolve({ ok: true, updated: true });
    });
    expect(await saveUsersDraft(changes, USERS, 'the only administrator')).toEqual({
      sent: 5,
      firstFailure: 'the wire dropped',
    });
    expect(mockCall).toHaveBeenCalledTimes(5);
  });

  it('says the lockout in its own sentence, by the refusal’s reason and not its message', async () => {
    mockCall.mockResolvedValue({ ok: false, error: 'last-daemon-admin', reason: 'last-daemon-admin' });
    const outcome = await saveUsersDraft([changes[3]], USERS, 'the only administrator');
    expect(outcome.firstFailure).toBe('the only administrator');
    // A grant that did not land is no share.
    await saveUsersDraft([changes[1]], USERS, 'the only administrator');
    expect(tracked('share_sent')).toEqual([]);
  });
});
