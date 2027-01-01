/**
 * What a host holds open under an act lives no longer than the act:
 * the ask is the gate's, audited; a change to what a person's acts are
 * built from judges again each person and workspace something is held
 * for, and ends what is refused with the gate's own row and sentence;
 * a change between the gate's answer and the hold is judged too; with
 * nothing held nothing is read.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  listeners: [] as Array<() => void>,
  refused: new Set<string>(),
  resolveSnapshot: vi.fn(async (userId: string): Promise<{ userId: string }> => ({ userId })),
  audits: [] as Record<string, unknown>[],
}));

vi.mock('@openheaders/core/identity', () => ({
  resolveDaemonPeerIdentitySnapshot: (userId: string) => h.resolveSnapshot(userId),
  hasAct: (snapshot: { userId: string }, _act: string, ctx: { workspaceId: string }) =>
    h.refused.has(`${snapshot.userId} on ${ctx.workspaceId}`)
      ? { allow: false, reason: 'no-workspace-role-assignment' }
      : { allow: true },
  emitAuditEntry: (entry: Record<string, unknown>) => {
    h.audits.push(entry);
  },
  listenToPeerSnapshotInputs: (onChange: () => void) => {
    h.listeners.push(onChange);
    return () => {
      h.listeners.splice(h.listeners.indexOf(onChange), 1);
    };
  },
}));

import { setHostLogger } from '@openheaders/core/logger';
import { createHeldUnderAct } from '../../../src/daemon/held-under-act';
import { RUNS_A_REQUEST } from '../../../src/daemon/peer-act-gate';

const JOHN = { userId: 'john-doe' };
const JANE = { userId: 'jane-doe' };
const REFUSAL = 'permission denied: workspace.write on ws-1 (no-workspace-role-assignment)';

/** Everything a person's acts are built from may read differently now. */
function somethingChanged(): void {
  for (const listener of [...h.listeners]) listener();
}

/** Let a queued judging run to its end. */
function judged(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

beforeEach(() => {
  vi.clearAllMocks();
  setHostLogger({ error() {}, warn() {}, info() {}, debug() {} });
  h.listeners = [];
  h.refused = new Set();
  h.audits = [];
  h.resolveSnapshot.mockImplementation(async (userId: string) => ({ userId }));
});

describe('createHeldUnderAct — the ask', () => {
  it("is the gate's: audited, and a refusal throws its sentence", async () => {
    const held = createHeldUnderAct();
    await held.ask(JOHN, RUNS_A_REQUEST, 'ws-1');
    expect(h.audits).toEqual([
      {
        actorUserId: 'john-doe',
        capability: 'workspace.write',
        act: 'request:run',
        workspaceId: 'ws-1',
        decision: { allow: true },
      },
    ]);
    h.refused.add('john-doe on ws-1');
    await expect(held.ask(JOHN, RUNS_A_REQUEST, 'ws-1')).rejects.toThrow(REFUSAL);
    expect(h.audits).toHaveLength(2);
  });

  it('listens from its first ask, once, and stops at its dispose', async () => {
    const held = createHeldUnderAct();
    expect(h.listeners).toHaveLength(0);
    await held.ask(JOHN, RUNS_A_REQUEST, 'ws-1');
    await held.ask(JANE, RUNS_A_REQUEST, 'ws-2');
    expect(h.listeners).toHaveLength(1);
    held.dispose();
    expect(h.listeners).toHaveLength(0);
  });
});

describe('createHeldUnderAct — a change', () => {
  it('reads nothing while nothing is held', async () => {
    const held = createHeldUnderAct();
    const granted = await held.ask(JOHN, RUNS_A_REQUEST, 'ws-1');
    const release = granted.hold(() => {});
    release();
    h.resolveSnapshot.mockClear();
    somethingChanged();
    await judged();
    expect(h.resolveSnapshot).not.toHaveBeenCalled();
  });

  it("ends everything held under an act taken back, with the gate's sentence and one row", async () => {
    const held = createHeldUnderAct();
    const ended: string[] = [];
    (await held.ask(JOHN, RUNS_A_REQUEST, 'ws-1')).hold((refusal) => ended.push(`socket: ${refusal}`));
    (await held.ask(JOHN, RUNS_A_REQUEST, 'ws-1')).hold((refusal) => ended.push(`send: ${refusal}`));
    h.audits = [];
    h.refused.add('john-doe on ws-1');
    somethingChanged();
    await judged();
    expect(ended).toEqual([`socket: ${REFUSAL}`, `send: ${REFUSAL}`]);
    expect(h.audits).toEqual([
      {
        actorUserId: 'john-doe',
        capability: 'workspace.write',
        act: 'request:run',
        workspaceId: 'ws-1',
        decision: { allow: false, reason: 'no-workspace-role-assignment' },
      },
    ]);
    // What was ended is held no longer: the next change ends nothing twice.
    somethingChanged();
    await judged();
    expect(ended).toHaveLength(2);
    expect(h.audits).toHaveLength(1);
  });

  it("leaves another person's, and the same person's on another workspace", async () => {
    const held = createHeldUnderAct();
    const ended: string[] = [];
    (await held.ask(JOHN, RUNS_A_REQUEST, 'ws-1')).hold(() => ended.push('john on ws-1'));
    (await held.ask(JOHN, RUNS_A_REQUEST, 'ws-2')).hold(() => ended.push('john on ws-2'));
    (await held.ask(JANE, RUNS_A_REQUEST, 'ws-1')).hold(() => ended.push('jane on ws-1'));
    h.refused.add('john-doe on ws-1');
    somethingChanged();
    await judged();
    expect(ended).toEqual(['john on ws-1']);
  });

  it('that leaves the act ends nothing and writes no row', async () => {
    const held = createHeldUnderAct();
    const end = vi.fn();
    (await held.ask(JOHN, RUNS_A_REQUEST, 'ws-1')).hold(end);
    h.audits = [];
    somethingChanged();
    await judged();
    expect(end).not.toHaveBeenCalled();
    expect(h.audits).toEqual([]);
  });

  it('does not end what ended by itself', async () => {
    const held = createHeldUnderAct();
    const end = vi.fn();
    const stays = vi.fn();
    const release = (await held.ask(JOHN, RUNS_A_REQUEST, 'ws-1')).hold(end);
    (await held.ask(JOHN, RUNS_A_REQUEST, 'ws-1')).hold(stays);
    release();
    h.refused.add('john-doe on ws-1');
    somethingChanged();
    await judged();
    expect(end).not.toHaveBeenCalled();
    expect(stays).toHaveBeenCalledTimes(1);
  });

  it('asks once a person and workspace, however many notices and however much is held', async () => {
    const held = createHeldUnderAct();
    (await held.ask(JOHN, RUNS_A_REQUEST, 'ws-1')).hold(() => {});
    (await held.ask(JOHN, RUNS_A_REQUEST, 'ws-1')).hold(() => {});
    (await held.ask(JANE, RUNS_A_REQUEST, 'ws-1')).hold(() => {});
    h.resolveSnapshot.mockClear();
    somethingChanged();
    somethingChanged();
    somethingChanged();
    await judged();
    expect(h.resolveSnapshot.mock.calls.map(([userId]) => userId)).toEqual(['john-doe', 'jane-doe']);
  });

  it("that lands between the gate's answer and the hold is judged too", async () => {
    const held = createHeldUnderAct();
    await held.ask(JANE, RUNS_A_REQUEST, 'ws-2');
    // The gate reads John as allowed; his role is taken back before the hold.
    h.resolveSnapshot.mockImplementationOnce(async (userId: string) => {
      setTimeout(() => {
        h.refused.add('john-doe on ws-1');
        somethingChanged();
      }, 0);
      return { userId };
    });
    const granted = await held.ask(JOHN, RUNS_A_REQUEST, 'ws-1');
    await judged();
    const end = vi.fn();
    granted.hold(end);
    await judged();
    expect(end).toHaveBeenCalledWith(REFUSAL);
  });

  it('whose judging fails keeps what is open and asks again at the next change', async () => {
    const held = createHeldUnderAct();
    const end = vi.fn();
    (await held.ask(JOHN, RUNS_A_REQUEST, 'ws-1')).hold(end);
    h.refused.add('john-doe on ws-1');
    h.resolveSnapshot.mockRejectedValueOnce(new Error('storage is closed'));
    somethingChanged();
    await judged();
    expect(end).not.toHaveBeenCalled();
    somethingChanged();
    await judged();
    expect(end).toHaveBeenCalledWith(REFUSAL);
  });

  it('after the dispose ends nothing', async () => {
    const held = createHeldUnderAct();
    const end = vi.fn();
    (await held.ask(JOHN, RUNS_A_REQUEST, 'ws-1')).hold(end);
    const listener = h.listeners[0];
    held.dispose();
    h.refused.add('john-doe on ws-1');
    listener();
    await judged();
    expect(end).not.toHaveBeenCalled();
  });
});
