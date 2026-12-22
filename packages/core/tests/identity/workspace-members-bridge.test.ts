/**
 * The `workspaceMembers` capability made over the host bridge: each of
 * its three calls is one bridge call carrying its own fields, whose
 * answer is handed back as it is.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type HostBridge, setHostBridge } from '../../src/bridge/host-bridge';
import { createBridgedWorkspaceMembers } from '../../src/identity/workspace-members-bridge';

const call = vi.fn<(type: string, payload?: unknown) => Promise<unknown>>();

beforeEach(() => {
  call.mockReset();
  const bridge: HostBridge = {
    call: call as HostBridge['call'],
    broadcast: () => undefined,
    subscribe: () => () => undefined,
    presence: () => () => undefined,
  };
  setHostBridge(bridge);
});

describe('createBridgedWorkspaceMembers', () => {
  it('the list is one bridge call naming the workspace', async () => {
    const said = { ok: true, callerRole: 'owner', members: [], candidates: [] };
    call.mockResolvedValueOnce(said);

    expect(await createBridgedWorkspaceMembers().list('ws-payments')).toBe(said);
    expect(call).toHaveBeenCalledExactlyOnceWith('oh.workspaceMembers.list', { workspaceId: 'ws-payments' });
  });

  it('a grant carries the person and the role', async () => {
    call.mockResolvedValueOnce({ ok: true });

    expect(await createBridgedWorkspaceMembers().grant('ws-payments', 'u-jane', 'viewer')).toEqual({ ok: true });
    expect(call).toHaveBeenCalledExactlyOnceWith('oh.workspaceMembers.grant', {
      workspaceId: 'ws-payments',
      userId: 'u-jane',
      role: 'viewer',
    });
  });

  it('a removal carries the person, and a refusal comes back as it is', async () => {
    const refusal = { ok: false, reason: 'owner-managed', error: 'owner grants are managed by a server admin' };
    call.mockResolvedValueOnce(refusal);

    expect(await createBridgedWorkspaceMembers().revoke('ws-payments', 'u-john')).toBe(refusal);
    expect(call).toHaveBeenCalledExactlyOnceWith('oh.workspaceMembers.revoke', {
      workspaceId: 'ws-payments',
      userId: 'u-john',
    });
  });
});
