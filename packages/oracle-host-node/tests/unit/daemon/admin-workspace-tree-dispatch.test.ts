/**
 * `oh.daemon.workspaceTree.dispatch` — the admin plane's road to the git
 * verbs: the op and its payload travel on as sent, and who calls travels
 * beside them, because a folder of the host is the operator's alone to
 * choose freely. The host's own surfaces name no caller and are the
 * operator; a peer is the operator only where the peer plane says so.
 */

import { describe, expect, it, vi } from 'vitest';
import type { AdminChannelDeps } from '../../../src/daemon/admin-channels';
import { buildAdminChannels } from './_admin-channels-rig';

const CHANNEL = 'oh.daemon.workspaceTree.dispatch';
const BIND = {
  type: CHANNEL,
  op: 'oh.workspaceTree.bind',
  payload: { workspaceId: 'ws-payments', rootDir: '/srv/openheaders/workspaces/payments' },
};

function rig() {
  const dispatch = vi.fn<AdminChannelDeps['workspaceTreeDispatch']>(async () => ({ ok: true }));
  const handler = buildAdminChannels({ workspaceTreeDispatch: dispatch }).get(CHANNEL);
  if (handler === undefined) throw new Error(`no handler for ${CHANNEL}`);
  return { dispatch, handler };
}

describe('oh.daemon.workspaceTree.dispatch — who asks travels with the verb', () => {
  it('the host’s own surface, which names no caller, asks as the operator', async () => {
    const { dispatch, handler } = rig();
    expect(await handler(BIND)).toEqual({ ok: true });
    expect(dispatch).toHaveBeenCalledWith(BIND.op, BIND.payload, { operator: true });
  });

  it('a peer that is the host’s operator asks as the operator', async () => {
    const { dispatch, handler } = rig();
    await handler(BIND, { userId: 'usr-operator', operator: true });
    expect(dispatch).toHaveBeenCalledWith(BIND.op, BIND.payload, { operator: true });
  });

  it('an admin who is not the operator asks as no operator', async () => {
    const { dispatch, handler } = rig();
    await handler(BIND, { userId: 'usr-john-doe', operator: false });
    expect(dispatch).toHaveBeenCalledWith(BIND.op, BIND.payload, { operator: false });
  });

  it('an op that is no git verb is refused before the dispatch is asked', async () => {
    const { dispatch, handler } = rig();
    expect(await handler({ type: CHANNEL, op: 'oh.daemon.tokens.mint', payload: {} })).toEqual({
      ok: false,
      error: 'unknown workspace-tree op',
    });
    expect(dispatch).not.toHaveBeenCalled();
  });
});
