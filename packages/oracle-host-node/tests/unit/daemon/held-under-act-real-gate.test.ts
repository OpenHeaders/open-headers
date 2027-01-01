/**
 * A role taken back, through the real gate: on the role gate matrix's
 * rig — real storage, the real resolver, the grants' own writer — an
 * editor's open socket ends when they are made a viewer, its end saying
 * the gate's refusal and its row written; a grant that leaves the act
 * leaves the socket open.
 *
 * Runs under Electron's Node ABI via this package's test script, like
 * the other real-server suites.
 */

import type { DelegatedSocketEvent, DelegatedSocketOpenResult } from '@openheaders/core/protocol';
import type { WsTransport } from '@openheaders/oracle/live/ws-exec/transport';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDelegatedSocketsRpc } from '../../../src/daemon/delegated-sockets-rpc';
import { setWsPeerServer } from '../../../src/daemon/ws-peer-slot';
import type { OracleWsServer } from '../../../src/host-runtime/ws-server';
import { type Rig, withRig } from '../role-gate-matrix/rig';
import { grantThePersonARole } from '../said-acts-end-to-end/team-server';

interface OpenSocket {
  readonly opened: DelegatedSocketOpenResult;
  readonly events: DelegatedSocketEvent[];
  aborted(): boolean;
}

/** The rig's person opens a WebSocket here; the far end is a seam that ends when aborted. */
async function opensASocket(rig: Rig): Promise<OpenSocket> {
  const events: DelegatedSocketEvent[] = [];
  setWsPeerServer({
    broadcastFrame: (frame: Record<string, unknown>) => {
      events.push(frame.payload as DelegatedSocketEvent);
    },
    listConnectedPeers: () => [],
    subscribePeerChange: () => () => {},
  } as unknown as OracleWsServer);
  let signal: AbortSignal | undefined;
  const wsTransport: WsTransport = {
    connect: (_request, callbacks, abort) => {
      signal = abort;
      abort?.addEventListener('abort', () => callbacks.onEnd());
      return { send: () => {}, close: () => {} };
    },
  };
  const opened = (await createDelegatedSocketsRpc({ wsTransport }).dispatch(
    {
      type: 'delegateWsOpen',
      socketId: 'sock-1',
      workspaceId: rig.workspaceId,
      request: { url: 'wss://echo.openheaders.io/ws', headers: [], subprotocols: [] },
    },
    rig.peer,
  )) as DelegatedSocketOpenResult;
  return { opened, events, aborted: () => signal?.aborted === true };
}

afterEach(() => {
  setWsPeerServer(null);
});

describe('a socket held under request:run, through the real gate', () => {
  it("ends an editor's open socket when they are made a viewer, with the gate's sentence and row", () =>
    withRig('editor', async (rig) => {
      const socket = await opensASocket(rig);
      expect(socket.opened.success).toBe(true);

      const rows = await rig.judged(async () => {
        await grantThePersonARole(rig, 'viewer');
        await vi.waitFor(() => expect(socket.aborted()).toBe(true));
      });

      expect(socket.events).toEqual([
        {
          socketId: 'sock-1',
          seq: 0,
          kind: 'end',
          error: { message: `permission denied: workspace.write on ${rig.workspaceId} (insufficient-workspace-role)` },
        },
      ]);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ act: 'request:run', workspaceId: rig.workspaceId, decision: { allow: false } });
    }));

  it('leaves the socket open when the grant that changed leaves the act', () =>
    withRig('editor', async (rig) => {
      const socket = await opensASocket(rig);
      expect(socket.opened.success).toBe(true);

      const rows = await rig.judged(async () => {
        await grantThePersonARole(rig, 'owner');
        await new Promise((resolve) => setTimeout(resolve, 20));
      });

      expect(socket.aborted()).toBe(false);
      expect(socket.events).toEqual([]);
      expect(rows).toEqual([]);
    }));
});
