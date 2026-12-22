/**
 * The service worker's `oh.workspaceMembers.*` and
 * `oh.workspacePublicShare.*` channels — each one of the seven is
 * answered with what the workspace's own server said, and the worker
 * owns no other.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

const asked = vi.hoisted(() => ({
  askWorkspaceServer: vi.fn<(type: string, message: Record<string, unknown>) => Promise<unknown>>(),
}));

vi.mock('@openheaders/oracle/sync/client/workspace-server-wire', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@openheaders/oracle/sync/client/workspace-server-wire')>()),
  askWorkspaceServer: asked.askWorkspaceServer,
}));

import { workspaceServerHandlers } from '@/background/modules/message-handler/handlers/workspace-server';
import type { HandlerArgs } from '@/background/modules/message-handler/types';

async function invoke(type: string, message: Record<string, unknown>): Promise<unknown> {
  const respond = vi.fn();
  const kept = workspaceServerHandlers[type]({
    message: { type, ...message },
    sender: {} as chrome.runtime.MessageSender,
    respond,
    ctx: {},
  } as unknown as HandlerArgs);
  expect(kept).toBe(true);
  await vi.waitFor(() => expect(respond).toHaveBeenCalled());
  return respond.mock.calls[0][0];
}

beforeEach(() => {
  asked.askWorkspaceServer.mockReset();
});

describe('the worker’s channels to a workspace’s own server', () => {
  it('are the seven, and no other', () => {
    expect(Object.keys(workspaceServerHandlers)).toEqual([
      'oh.workspaceMembers.list',
      'oh.workspaceMembers.grant',
      'oh.workspaceMembers.revoke',
      'oh.workspacePublicShare.status',
      'oh.workspacePublicShare.preview',
      'oh.workspacePublicShare.publish',
      'oh.workspacePublicShare.unpublish',
    ]);
  });

  it('each answers with what the workspace’s server said, asked as its own call', async () => {
    for (const type of Object.keys(workspaceServerHandlers)) {
      const said = { ok: true, of: type };
      asked.askWorkspaceServer.mockResolvedValueOnce(said);

      expect(await invoke(type, { workspaceId: 'ws-payments', userId: 'u-jane' })).toBe(said);
      expect(asked.askWorkspaceServer).toHaveBeenLastCalledWith(type, {
        type,
        workspaceId: 'ws-payments',
        userId: 'u-jane',
      });
    }
  });

  it('a server’s refusal goes back as it is', async () => {
    const refusal = { ok: false, reason: 'not-owner', error: 'only a workspace owner can manage its members' };
    asked.askWorkspaceServer.mockResolvedValueOnce(refusal);

    expect(await invoke('oh.workspaceMembers.grant', { workspaceId: 'ws-payments' })).toBe(refusal);
  });
});
