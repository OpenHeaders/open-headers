/**
 * A peer's frame judged by act: the peer's identity resolved for the
 * frame, the resolver asked the act on the frame's workspace, the
 * decision audited under the gate's capability with the act beside it,
 * and a refusal thrown in that capability's name.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  decision: { allow: true } as { allow: boolean; reason?: string },
  resolveSnapshot: vi.fn(async (_userId: string) => ({ kind: 'fake-snapshot' })),
  hasAct: vi.fn((_snapshot: unknown, _act: string, _ctx?: unknown) => h.decision),
  audits: [] as Record<string, unknown>[],
}));

vi.mock('@openheaders/core/identity', () => ({
  resolveDaemonPeerIdentitySnapshot: (userId: string) => h.resolveSnapshot(userId),
  hasAct: (snapshot: unknown, act: string, ctx?: unknown) => h.hasAct(snapshot, act, ctx),
  emitAuditEntry: (entry: Record<string, unknown>) => {
    h.audits.push(entry);
  },
}));

import { assertPeerAct, type PeerActGate } from '../../../src/daemon/peer-act-gate';

const PEER = { userId: 'user-1' };
const RUNS: PeerActGate = { act: 'request:run', capability: 'workspace.write' };

beforeEach(() => {
  vi.clearAllMocks();
  h.decision = { allow: true };
  h.audits = [];
});

describe('assertPeerAct', () => {
  it("asks the act of the peer's fresh snapshot on the frame's workspace", async () => {
    await expect(assertPeerAct(PEER, RUNS, 'ws-tab')).resolves.toBeUndefined();
    expect(h.resolveSnapshot).toHaveBeenCalledWith('user-1');
    expect(h.hasAct).toHaveBeenCalledWith({ kind: 'fake-snapshot' }, 'request:run', { workspaceId: 'ws-tab' });
  });

  it('audits the decision under the capability, the act judged beside it', async () => {
    await assertPeerAct(PEER, RUNS, 'ws-tab');
    expect(h.audits).toEqual([
      {
        actorUserId: 'user-1',
        capability: 'workspace.write',
        act: 'request:run',
        workspaceId: 'ws-tab',
        decision: { allow: true },
      },
    ]);
  });

  it("refuses in the capability's name with the resolver's reason, the refusal audited", async () => {
    h.decision = { allow: false, reason: 'insufficient-workspace-role' };
    await expect(assertPeerAct(PEER, RUNS, 'ws-x')).rejects.toThrow(
      'permission denied: workspace.write on ws-x (insufficient-workspace-role)',
    );
    expect(h.audits).toEqual([
      {
        actorUserId: 'user-1',
        capability: 'workspace.write',
        act: 'request:run',
        workspaceId: 'ws-x',
        decision: { allow: false, reason: 'insufficient-workspace-role' },
      },
    ]);
  });

  it('a refusal that carries no reason says so plainly', async () => {
    h.decision = { allow: false };
    await expect(assertPeerAct(PEER, RUNS, 'ws-x')).rejects.toThrow(
      'permission denied: workspace.write on ws-x (denied)',
    );
  });
});
