/**
 * The served tab's public-link calls: an answer of the serving server
 * that says the path a copy is read at gains the address — that path on
 * the address this tab was served from — and an answer with no path
 * stands as it is.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  callWireRpc: vi.fn<(message: { type: string; workspaceId: string }) => Promise<unknown>>(),
}));

vi.mock('@/host/public-view', () => ({ isPublicView: () => false }));
vi.mock('@/host/wire-rpc', () => ({ callWireRpc: h.callWireRpc, registerWireRpcChannels: () => undefined }));

/** The address the tab was served from. */
const TAB = 'http://team.openheaders.io:8140';

async function publicShare() {
  await import('@/host/install-capabilities');
  const { getCapability } = await import('@openheaders/core/capabilities');
  const api = getCapability('workspacePublicShare')?.();
  if (api === undefined) throw new Error('the tab registered no public-link calls');
  return api;
}

beforeEach(() => {
  vi.resetModules();
  vi.stubGlobal('__WORKFLOW_SESSION_AUTHORING__', false);
  vi.stubGlobal('window', { location: { origin: TAB } });
  h.callWireRpc.mockReset();
});

afterEach(() => vi.unstubAllGlobals());

describe('the served tab’s public link', () => {
  it('a status that says a path gains the address on the tab’s own', async () => {
    const said = { ok: true, enabled: true, publishedAt: '2026-12-22T14:05:00.000Z', path: '/public/ws-payments' };
    h.callWireRpc.mockResolvedValueOnce(said);

    expect(await (await publicShare()).status('ws-payments')).toEqual({
      ...said,
      address: `${TAB}/public/ws-payments`,
    });
    expect(h.callWireRpc).toHaveBeenCalledExactlyOnceWith({
      type: 'getWorkspacePublicShare',
      workspaceId: 'ws-payments',
    });
  });

  it('a share’s answer gains it too', async () => {
    h.callWireRpc.mockResolvedValueOnce({
      ok: true,
      publishedAt: '2026-12-22T14:05:00.000Z',
      path: '/public/ws-payments',
    });

    expect((await (await publicShare()).publish('ws-payments')).address).toBe(`${TAB}/public/ws-payments`);
  });

  it('an answer with no path stands as it is: nothing shared, a refusal, no answer', async () => {
    const api = await publicShare();
    const nothingShared = { ok: true, enabled: true, publishedAt: null };
    const refusal = { ok: false, reason: 'not-owner', error: 'only a workspace owner can manage public sharing' };
    h.callWireRpc.mockResolvedValueOnce(nothingShared).mockResolvedValueOnce(refusal).mockResolvedValueOnce(null);

    expect(await api.status('ws-payments')).toBe(nothingShared);
    expect(await api.status('ws-payments')).toBe(refusal);
    expect(await api.status('ws-payments')).toEqual({ ok: false });
  });
});
