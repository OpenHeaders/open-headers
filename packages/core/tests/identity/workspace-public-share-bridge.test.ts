/**
 * The `workspacePublicShare` capability made over the host bridge: each
 * of its four calls is one bridge call naming the workspace, whose
 * answer is handed back as it is — the address the host process added
 * included.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type HostBridge, setHostBridge } from '../../src/bridge/host-bridge';
import { createBridgedWorkspacePublicShare } from '../../src/identity/workspace-public-share-bridge';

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

describe('createBridgedWorkspacePublicShare', () => {
  it('the status is one bridge call naming the workspace, its address handed back as the host said it', async () => {
    const said = {
      ok: true,
      enabled: true,
      publishedAt: '2026-12-22T10:00:00.000Z',
      path: '/public/ws-payments',
      address: 'http://team.openheaders.io:8140/public/ws-payments',
    };
    call.mockResolvedValueOnce(said);

    expect(await createBridgedWorkspacePublicShare().status('ws-payments')).toBe(said);
    expect(call).toHaveBeenCalledExactlyOnceWith('oh.workspacePublicShare.status', { workspaceId: 'ws-payments' });
  });

  it('the preview, the share and the stop are each their own call', async () => {
    const api = createBridgedWorkspacePublicShare();
    call.mockResolvedValue({ ok: true });

    await api.preview('ws-payments');
    await api.publish('ws-payments');
    await api.unpublish('ws-payments');

    expect(call.mock.calls).toEqual([
      ['oh.workspacePublicShare.preview', { workspaceId: 'ws-payments' }],
      ['oh.workspacePublicShare.publish', { workspaceId: 'ws-payments' }],
      ['oh.workspacePublicShare.unpublish', { workspaceId: 'ws-payments' }],
    ]);
  });

  it('a refusal comes back as it is', async () => {
    const refusal = { ok: false, reason: 'not-owner', error: 'only a workspace owner can manage public sharing' };
    call.mockResolvedValueOnce(refusal);

    expect(await createBridgedWorkspacePublicShare().publish('ws-payments')).toBe(refusal);
  });
});
