/**
 * What a page asks of the server that speaks for a workspace: each call
 * leaves on the wire of the backend the workspace's Org is bound to, as
 * the server's frame, carrying its named fields and nothing else of the
 * surface's message; the server's answer comes back as it is, a refusal
 * included. An answer that says the path a public copy is read at gains
 * the address, on the server's own as this host reaches it. A workspace
 * with no server, a wire that fails and an answer that is no answer each
 * read `ok: false` with no words.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

const bindings = new Map<string, string>();
const workspaces = new Map<string, { id: string; orgId: string; name: string }>();
const backends = new Map<string, { id: string; url: string }>();
const wsRequest = vi.fn(
  async (_message: { type: string }, _options: Record<string, unknown>): Promise<unknown> => null,
);

vi.mock('@openheaders/core/identity', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@openheaders/core/identity')>()),
  getOrgBackendBindings: () => bindings,
}));
vi.mock('@openheaders/core/backends', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@openheaders/core/backends')>()),
  getBackend: (id: string) => backends.get(id) ?? null,
}));
vi.mock('@openheaders/oracle/workspace/extension-workspace-store', () => ({
  getWorkspace: (id: string) => workspaces.get(id),
}));
vi.mock('../../../src/sync/client/wire-request', () => ({
  wsRequest: (message: { type: string }, options: Record<string, unknown>) => wsRequest(message, options),
}));

import {
  answerWorkspaceServerRpc,
  askWorkspaceServer,
  isWorkspaceServerRpc,
  WORKSPACE_SERVER_RPC_TYPES,
} from '../../../src/sync/client/workspace-server-wire';

const TEAM_BACKEND = 'backend-team';
const OTHER_BACKEND = 'backend-other';
const TEAM_ORG = 'org-team';
const OTHER_ORG = 'org-other';
const TEAM_WORKSPACE = 'ws-payments';
const OTHER_WORKSPACE = 'ws-billing';
const OWN_WORKSPACE = 'ws-personal';
const ON_THE_TEAM_WIRE = { backendId: TEAM_BACKEND, timeoutMs: 10_000 };
const SHARED = { ok: true, enabled: true, publishedAt: '2026-12-22T10:00:00.000Z', path: '/public/ws-payments' };

beforeEach(() => {
  bindings.clear();
  workspaces.clear();
  backends.clear();
  wsRequest.mockReset();
  wsRequest.mockResolvedValue(null);
  bindings.set(TEAM_ORG, TEAM_BACKEND);
  bindings.set(OTHER_ORG, OTHER_BACKEND);
  backends.set(TEAM_BACKEND, { id: TEAM_BACKEND, url: 'ws://team.openheaders.io:8140' });
  backends.set(OTHER_BACKEND, { id: OTHER_BACKEND, url: 'wss://other.openheaders.io' });
  workspaces.set(TEAM_WORKSPACE, { id: TEAM_WORKSPACE, orgId: TEAM_ORG, name: 'Payments' });
  workspaces.set(OTHER_WORKSPACE, { id: OTHER_WORKSPACE, orgId: OTHER_ORG, name: 'Billing' });
  workspaces.set(OWN_WORKSPACE, { id: OWN_WORKSPACE, orgId: 'org-home', name: 'Personal' });
});

describe('a call leaves as the server’s frame, on the wire of the workspace’s own server', () => {
  it('the members list names the workspace alone', async () => {
    const said = { ok: true, callerRole: 'viewer', members: [{ userId: 'u-john', displayName: 'John Doe' }] };
    wsRequest.mockResolvedValueOnce(said);

    const answer = await askWorkspaceServer('oh.workspaceMembers.list', {
      type: 'oh.workspaceMembers.list',
      workspaceId: TEAM_WORKSPACE,
      userId: 'u-stray',
      backendId: OTHER_BACKEND,
    });

    expect(answer).toBe(said);
    expect(wsRequest).toHaveBeenCalledExactlyOnceWith(
      { type: 'listWorkspaceMembers', workspaceId: TEAM_WORKSPACE },
      ON_THE_TEAM_WIRE,
    );
  });

  it('a grant carries the person and the role', async () => {
    wsRequest.mockResolvedValueOnce({ ok: true, updated: false });

    const answer = await askWorkspaceServer('oh.workspaceMembers.grant', {
      workspaceId: TEAM_WORKSPACE,
      userId: 'u-jane',
      role: 'editor',
      origin: 'idp',
    });

    expect(answer).toEqual({ ok: true, updated: false });
    expect(wsRequest).toHaveBeenCalledExactlyOnceWith(
      { type: 'grantWorkspaceMember', workspaceId: TEAM_WORKSPACE, userId: 'u-jane', role: 'editor' },
      ON_THE_TEAM_WIRE,
    );
  });

  it('a removal carries the person', async () => {
    wsRequest.mockResolvedValueOnce({ ok: true });

    await askWorkspaceServer('oh.workspaceMembers.revoke', {
      workspaceId: TEAM_WORKSPACE,
      userId: 'u-jane',
      role: 'viewer',
    });

    expect(wsRequest).toHaveBeenCalledExactlyOnceWith(
      { type: 'revokeWorkspaceMember', workspaceId: TEAM_WORKSPACE, userId: 'u-jane' },
      ON_THE_TEAM_WIRE,
    );
  });

  it('each of the public link’s four names the workspace alone, as its own frame', async () => {
    wsRequest.mockResolvedValue({ ok: true });

    await askWorkspaceServer('oh.workspacePublicShare.status', { workspaceId: TEAM_WORKSPACE, userId: 'u-stray' });
    await askWorkspaceServer('oh.workspacePublicShare.preview', { workspaceId: TEAM_WORKSPACE });
    await askWorkspaceServer('oh.workspacePublicShare.publish', { workspaceId: TEAM_WORKSPACE });
    await askWorkspaceServer('oh.workspacePublicShare.unpublish', { workspaceId: TEAM_WORKSPACE });

    expect(wsRequest.mock.calls).toEqual([
      [{ type: 'getWorkspacePublicShare', workspaceId: TEAM_WORKSPACE }, ON_THE_TEAM_WIRE],
      [{ type: 'previewWorkspacePublicShare', workspaceId: TEAM_WORKSPACE }, ON_THE_TEAM_WIRE],
      [{ type: 'publishWorkspacePublicShare', workspaceId: TEAM_WORKSPACE }, ON_THE_TEAM_WIRE],
      [{ type: 'unpublishWorkspacePublicShare', workspaceId: TEAM_WORKSPACE }, ON_THE_TEAM_WIRE],
    ]);
  });

  it('each workspace is asked of its own server, never another’s', async () => {
    await askWorkspaceServer('oh.workspaceMembers.list', { workspaceId: OTHER_WORKSPACE });

    expect(wsRequest).toHaveBeenCalledExactlyOnceWith(
      { type: 'listWorkspaceMembers', workspaceId: OTHER_WORKSPACE },
      { backendId: OTHER_BACKEND, timeoutMs: 10_000 },
    );
  });

  it('the server’s refusal comes back in its own words', async () => {
    const refusal = { ok: false, reason: 'not-owner', error: 'only a workspace owner can manage its members' };
    wsRequest.mockResolvedValueOnce(refusal);

    const answer = await askWorkspaceServer('oh.workspaceMembers.revoke', {
      workspaceId: TEAM_WORKSPACE,
      userId: 'u-jane',
    });

    expect(answer).toBe(refusal);
  });
});

describe('an answer that says a path gains the address it is read at', () => {
  it('on the server’s own address as this host reaches it', async () => {
    wsRequest.mockResolvedValueOnce(SHARED);

    expect(await askWorkspaceServer('oh.workspacePublicShare.status', { workspaceId: TEAM_WORKSPACE })).toEqual({
      ...SHARED,
      address: 'http://team.openheaders.io:8140/public/ws-payments',
    });
  });

  it('a server reached over a secure wire is read over a secure page', async () => {
    wsRequest.mockResolvedValueOnce({ ok: true, publishedAt: SHARED.publishedAt, path: '/public/ws-billing' });

    expect(await askWorkspaceServer('oh.workspacePublicShare.publish', { workspaceId: OTHER_WORKSPACE })).toEqual({
      ok: true,
      publishedAt: SHARED.publishedAt,
      path: '/public/ws-billing',
      address: 'https://other.openheaders.io/public/ws-billing',
    });
  });

  it('an answer with no path stands as it is', async () => {
    const none = { ok: true, enabled: true, publishedAt: null };
    wsRequest.mockResolvedValueOnce(none);

    expect(await askWorkspaceServer('oh.workspacePublicShare.status', { workspaceId: TEAM_WORKSPACE })).toBe(none);
  });

  it('a record that is gone, or dials no address a page is read at, leaves the answer as it is', async () => {
    backends.delete(TEAM_BACKEND);
    wsRequest.mockResolvedValueOnce(SHARED);
    expect(await askWorkspaceServer('oh.workspacePublicShare.status', { workspaceId: TEAM_WORKSPACE })).toBe(SHARED);

    backends.set(TEAM_BACKEND, { id: TEAM_BACKEND, url: 'not an address' });
    wsRequest.mockResolvedValueOnce(SHARED);
    expect(await askWorkspaceServer('oh.workspacePublicShare.status', { workspaceId: TEAM_WORKSPACE })).toBe(SHARED);
  });
});

describe('no answer reads ok: false with no words', () => {
  const NO_ANSWER = { ok: false };

  it('a workspace of the device’s own has no server: nothing leaves', async () => {
    expect(await askWorkspaceServer('oh.workspaceMembers.list', { workspaceId: OWN_WORKSPACE })).toEqual(NO_ANSWER);
    expect(await askWorkspaceServer('oh.workspacePublicShare.status', { workspaceId: OWN_WORKSPACE })).toEqual(
      NO_ANSWER,
    );
    expect(wsRequest).not.toHaveBeenCalled();
  });

  it('a workspace this host does not hold, or none named: nothing leaves', async () => {
    expect(await askWorkspaceServer('oh.workspaceMembers.list', { workspaceId: 'ws-unknown' })).toEqual(NO_ANSWER);
    expect(await askWorkspaceServer('oh.workspaceMembers.list', {})).toEqual(NO_ANSWER);
    expect(await askWorkspaceServer('oh.workspaceMembers.list', { workspaceId: 7 })).toEqual(NO_ANSWER);
    expect(wsRequest).not.toHaveBeenCalled();
  });

  it('a wire that is down, silent or answers an error', async () => {
    for (const failure of ['not-connected', 'timeout', 'peer-rpc: no plane owns it']) {
      wsRequest.mockRejectedValueOnce(new Error(failure));
      expect(await askWorkspaceServer('oh.workspaceMembers.list', { workspaceId: TEAM_WORKSPACE })).toEqual(NO_ANSWER);
    }
  });

  it('an answer that says neither yes nor no', async () => {
    for (const answer of [null, undefined, 'ok', { members: [] }, { ok: 'true' }]) {
      wsRequest.mockResolvedValueOnce(answer);
      expect(await askWorkspaceServer('oh.workspaceMembers.list', { workspaceId: TEAM_WORKSPACE })).toEqual(NO_ANSWER);
    }
  });
});

describe('the answerer a host hands its bridge calls', () => {
  it('owns its seven channels and no other', () => {
    expect(WORKSPACE_SERVER_RPC_TYPES).toEqual([
      'oh.workspaceMembers.list',
      'oh.workspaceMembers.grant',
      'oh.workspaceMembers.revoke',
      'oh.workspacePublicShare.status',
      'oh.workspacePublicShare.preview',
      'oh.workspacePublicShare.publish',
      'oh.workspacePublicShare.unpublish',
    ]);
    expect(WORKSPACE_SERVER_RPC_TYPES.every(isWorkspaceServerRpc)).toBe(true);
    for (const other of ['listWorkspaceMembers', 'oh.workspaceMembers', 'oh.serverSignIn.start', '', 7, null]) {
      expect(isWorkspaceServerRpc(other)).toBe(false);
      expect(answerWorkspaceServerRpc(other, { workspaceId: TEAM_WORKSPACE })).toBeUndefined();
    }
    expect(wsRequest).not.toHaveBeenCalled();
  });

  it('answers one of its own as the call does', async () => {
    wsRequest.mockResolvedValueOnce({ ok: true, members: [] });

    const answer = await answerWorkspaceServerRpc('oh.workspaceMembers.list', { workspaceId: TEAM_WORKSPACE });

    expect(answer).toEqual({ ok: true, members: [] });
    expect(wsRequest).toHaveBeenCalledExactlyOnceWith(
      { type: 'listWorkspaceMembers', workspaceId: TEAM_WORKSPACE },
      ON_THE_TEAM_WIRE,
    );
  });
});
